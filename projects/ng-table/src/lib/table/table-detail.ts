import {computed, signal} from '@angular/core';
import {isDataItem, TableItem} from './internals';
import type {NgTableComponent} from '../ng-table.component';
import type {TableColumnLayout} from './table-column-layout';
import type {TableData} from './table-data';
import type {TablePaging} from './table-paging';
import type {TableRender} from './table-render';

/** Ce que `TableDetail` lit de la table et des autres classes de `lib/table/`. */
export type TableDetailHost<T> = Pick<
  NgTableComponent<T>,
  'announce' | 'detailRowAccordion' | 'detailRowCanExpand' | 'detailRowMode' | 'detailRowTemplate' | 'detailRowWhen' | 'detailToggle' |
  'effectiveLabels' | 'expandedRowKeys'
> & {
  readonly columnLayout: Pick<TableColumnLayout<T>, 'displayedColumnIds'>;
  readonly data: Pick<TableData<T>, 'rowKey'>;
  readonly paging: Pick<TablePaging<T>, 'displayedRows'>;
  readonly render: Pick<TableRender<T>, 'pinnedInfo'>;
};

/** Ligne détail : dépli, repli, accordéon ; affichage sous la ligne ou en panneau latéral. */
export class TableDetail<T> {
  constructor(private readonly table: TableDetailHost<T>) {}

  /** Uncontrolled expansion state (row keys currently expanded). */
  private readonly internalExpandedKeys = signal<ReadonlySet<unknown>>(new Set());

  /** Voir `NgTableComponent.toggleDetail`. */
  toggleDetail(row: T): void {
    if (!this.table.detailRowTemplate() || !this.rowCanExpand(row)) {
      return;
    }

    const key = this.table.data.rowKey(row);
    const current = new Set(this.internalExpandedKeys());
    const expanded = !current.has(key);

    if (expanded) {
      if (this.singleOpen()) {
        current.clear();
      }
      current.add(key);
    } else {
      current.delete(key);
    }

    this.internalExpandedKeys.set(current);
    this.table.detailToggle.emit({row, expanded, expandedKeys: [...current]});
  }

  /**
   * Clic sur le bouton natif. Mode non contrôlé : bascule le détail. Mode contrôlé : n'écrit aucun état et émet
   * `(detailToggle)` avec l'état demandé (et les clés qui en résultent pour `expandedRowKeys`).
   */
  onDetailToggleClick(event: Event, rowIndex: number, row: T): void {
    event.stopPropagation(); // sinon le clic remonte à la ligne, qui basculerait une seconde fois
    if (this.isUncontrolledDetailMode()) {
      this.toggleDetail(row);
      return;
    }
    const expanded = !this.isDetailExpanded(rowIndex, row);
    const external = this.table.expandedRowKeys();
    const key = this.table.data.rowKey(row);
    const others = external ? external.filter((candidate) => candidate !== key) : [];
    const expandedKeys = !external ? [] : expanded ? [...(this.singleOpen() ? [] : others), key] : others;
    this.table.detailToggle.emit({row, expanded, expandedKeys});
  }

  /** Une ligne a le bouton : elle peut se déplier (`detailRowCanExpand`) et n'est pas épinglée. */
  hasDetailToggle(row: T): boolean {
    return this.rowCanExpand(row) && !this.table.render.pinnedInfo().has(row);
  }

  /** Voir `NgTableComponent.collapseAllDetails`. */
  collapseAllDetails(): void {
    if (this.internalExpandedKeys().size === 0) {
      return;
    }
    this.internalExpandedKeys.set(new Set());
    this.table.detailToggle.emit({row: null, expanded: false, expandedKeys: []});
    this.table.announce([this.table.effectiveLabels().announceAllCollapsed]);
  }

  /** Voir `NgTableComponent.expandedDetailCount`. */
  expandedDetailCount(): number {
    return this.internalExpandedKeys().size;
  }

  private rowCanExpand(row: T): boolean {
    const guard = this.table.detailRowCanExpand();
    return guard ? guard(row) : true;
  }

  /** Voir `NgTableComponent.isRowExpanded`. */
  isRowExpanded(row: T): boolean {
    return this.isDetailExpanded(0, row);
  }

  /**
   * La ligne détail est rendue dès qu'un gabarit est fourni : c'est `isDetailExpanded()` qui la montre ou la
   * cache, pas ce prédicat.
   */
  detailRowRenderWhen = (_index: number, row: TableItem<T>): boolean =>
    !!this.table.detailRowTemplate() && !this.panelMode() && isDataItem(row) && !this.table.render.pinnedInfo().has(row);

  isDetailExpanded(index: number, row: T): boolean {
    if (!this.table.detailRowTemplate()) {
      return false;
    }

    const when = this.table.detailRowWhen();
    if (when) {
      return when(index, row);
    }

    if (!this.rowCanExpand(row)) {
      return false;
    }

    const key = this.table.data.rowKey(row);
    const externalKeys = this.table.expandedRowKeys();
    if (externalKeys) {
      return externalKeys.includes(key);
    }

    return this.internalExpandedKeys().has(key);
  }

  detailRowColspan(): number {
    return Math.max(1, this.table.columnLayout.displayedColumnIds().length || 1);
  }

  /** Le détail s'affiche dans le panneau latéral (`[detailRowMode]="'panel'"`), pas sous la ligne. */
  readonly panelMode = computed(() => this.table.detailRowMode() === 'panel' && !!this.table.detailRowTemplate());

  /** Une seule ligne ouverte à la fois : accordéon, ou panneau (il ne montre qu'une ligne). */
  private singleOpen(): boolean {
    return this.table.detailRowAccordion() || this.panelMode();
  }

  /** Lignes affichées qui peuvent montrer un détail, dans l'ordre : celles que le panneau parcourt. */
  private readonly panelCandidates = computed(() =>
    this.panelMode() ? this.table.paging.displayedRows().filter((row) => this.rowCanExpand(row) && !this.table.render.pinnedInfo().has(row)) : [],
  );

  /** Ligne montrée dans le panneau : la première ligne affichée dont le détail est ouvert, ou `null`. */
  readonly panelRow = computed<T | null>(() => {
    if (!this.panelMode()) {
      return null;
    }
    const rows = this.table.paging.displayedRows();
    const index = rows.findIndex((row, rowIndex) => this.isDetailExpanded(rowIndex, row));
    return index === -1 ? null : rows[index];
  });

  /** Ligne que le panneau montrerait en avançant (`1`) ou en reculant (`-1`), ou `null` au bout de la liste. */
  panelNeighbour(step: 1 | -1): T | null {
    const current = this.panelRow();
    const candidates = this.panelCandidates();
    const index = current === null ? -1 : candidates.indexOf(current);
    return index === -1 ? null : (candidates[index + step] ?? null);
  }

  /** Montre la ligne voisine dans le panneau, sans le refermer. */
  showPanelNeighbour(step: 1 | -1): void {
    const target = this.panelNeighbour(step);
    if (target !== null) {
      this.setPanelRow(target, true);
    }
  }

  /** Ferme le panneau : replie le détail de la ligne qu'il montre. */
  closePanel(): void {
    const current = this.panelRow();
    if (current !== null) {
      this.setPanelRow(current, false);
    }
  }

  /** Ouvre ou ferme le détail d'une ligne pour le panneau, en mode contrôlé comme non contrôlé. */
  private setPanelRow(row: T, expanded: boolean): void {
    if (this.isUncontrolledDetailMode()) {
      if (this.isRowExpanded(row) !== expanded) {
        this.toggleDetail(row);
      }
      return;
    }
    this.table.detailToggle.emit({row, expanded, expandedKeys: expanded ? [this.table.data.rowKey(row)] : []});
  }

  /** Uncontrolled mode = no external predicate nor external keys provided. */
  isUncontrolledDetailMode(): boolean {
    return !!this.table.detailRowTemplate() && !this.table.detailRowWhen() && !this.table.expandedRowKeys();
  }
}
