import {computed, signal} from '@angular/core';
import {countActiveConditions} from '../advanced-filter';
import {buildTreeIndex, flattenNested, TreeIndex} from '../tree-data';
import {searchTerms} from '../filter-matching';
import type {NgTableComponent} from '../ng-table.component';
import type {TableData} from './table-data';
import type {TableFiltering} from './table-filtering';

/** Ce que `TableTree` lit de la table et des autres classes de `lib/table/`. */
export type TableTreeHost<T> = Pick<
  NgTableComponent<T>,
  'advancedFilter' | 'announce' | 'columns' | 'dataMode' | 'effectiveLabels' | 'rows' | 'treeChildren' | 'treeData' | 'treeDefaultExpanded'
  | 'treeParent' | 'treeToggle'
> & {
  readonly data: Pick<TableData<T>, 'rowKey' | 'sourceRows'>;
  readonly filtering: Pick<TableFiltering<T>, 'columnFilters' | 'globalSearchTerm'>;
};

/** Données arborescentes : profondeur, repli et dépli des nœuds. */
export class TableTree<T> {
  constructor(private readonly table: TableTreeHost<T>) {}

  readonly active = computed(
    () => this.table.treeData() && this.table.dataMode() === 'local' && (!!this.table.treeChildren() || !!this.table.treeParent()),
  );

  /** Lignes imbriquées mises à plat (et leurs parents), ou `null` hors mode `[treeChildren]`. */
  readonly nested = computed(() => {
    const children = this.table.treeChildren();
    return this.active() && children ? flattenNested(this.table.rows(), children, (row) => this.table.data.rowKey(row)) : null;
  });

  readonly index = computed<TreeIndex | null>(() => {
    if (!this.active()) {
      return null;
    }
    const nested = this.nested();
    const parentOf = this.table.treeParent();
    const keyOf = (row: T) => this.table.data.rowKey(row);
    return buildTreeIndex(this.table.data.sourceRows(), keyOf, nested ? (row) => nested.parents.get(keyOf(row)) : (row) => parentOf?.(row));
  });

  /** Un filtre ou une recherche est actif : l'arbre se déplie pour montrer les correspondances. */
  readonly filterActive = computed(
    () =>
      Object.values(this.table.filtering.columnFilters()).some((value) => value.trim() !== '') ||
      searchTerms(this.table.filtering.globalSearchTerm()).length > 0 ||
      countActiveConditions(this.table.advancedFilter(), this.table.columns()) > 0,
  );

  /** Nœuds dont l'état diffère de l'état par défaut (déplié ou replié par l'utilisateur). */
  private readonly toggled = signal<ReadonlySet<unknown>>(new Set());

  /** « Tout déplier » / « Tout replier » : prend le pas sur `[treeDefaultExpanded]` jusqu'au prochain changement de données. */
  private readonly all = signal<boolean | null>(null);

  readonly expansion = computed(() => {
    const toggled = this.toggled();
    const all = this.all();
    const initial = this.table.treeDefaultExpanded();
    const filtering = this.filterActive();
    return (key: unknown, depth: number): boolean => {
      const base = filtering || (all ?? (initial === true || (typeof initial === 'number' && depth < initial)));
      return toggled.has(key) ? !base : base;
    };
  });

  depth(row: T): number {
    return this.index()?.depth.get(this.table.data.rowKey(row)) ?? 0;
  }

  hasChildren(row: T): boolean {
    return (this.index()?.children.get(this.table.data.rowKey(row))?.length ?? 0) > 0;
  }

  isExpanded(row: T): boolean {
    const key = this.table.data.rowKey(row);
    return this.expansion()(key, this.index()?.depth.get(key) ?? 0);
  }

  /** `aria-expanded` d'une ligne d'arbre : seulement pour un nœud qui a des enfants. */
  ariaExpanded(row: T): boolean | null {
    return this.active() && this.hasChildren(row) ? this.isExpanded(row) : null;
  }

  onToggle(event: Event, row: T): void {
    event.stopPropagation();
    this.setExpanded(row, !this.isExpanded(row));
  }

  /** Voir `NgTableComponent.setTreeExpanded`. */
  setExpanded(row: T, expanded: boolean): void {
    if (!this.active() || !this.hasChildren(row) || this.isExpanded(row) === expanded) {
      return;
    }
    const key = this.table.data.rowKey(row);
    this.toggled.update((toggled) => {
      const next = new Set(toggled);
      if (!next.delete(key)) {
        next.add(key);
      }
      return next;
    });
    this.table.treeToggle.emit({row, expanded});
  }

  /** Voir `NgTableComponent.expandAllTree`. */
  expandAll(): void {
    this.all.set(true);
    this.toggled.set(new Set());
    this.table.announce([this.table.effectiveLabels().announceAllExpanded]);
  }

  /** Voir `NgTableComponent.collapseAllTree`. */
  collapseAll(): void {
    this.all.set(false);
    this.toggled.set(new Set());
    this.table.announce([this.table.effectiveLabels().announceAllCollapsed]);
  }
}
