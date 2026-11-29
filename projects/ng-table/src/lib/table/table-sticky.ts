import {afterRenderEffect, computed, signal, untracked} from '@angular/core';
import type {NgTableComponent} from '../ng-table.component';
import type {TableColumnLayout} from './table-column-layout';
import type {TableViewport} from './table-viewport';

/** Ce que `TableSticky` lit de la table et des autres classes de `lib/table/`. */
export type TableStickyHost<T> = Pick<NgTableComponent<T>, 'destroyRef' | 'stickyHeader' | 'tableElement'> & {
  readonly columnLayout: Pick<
    TableColumnLayout<T>,
    'colWidthFor' | 'detailToggleColumnId' | 'displayedColumnIds' | 'hasLeftPinnedColumns' | 'headerGroupLevels' | 'pinnedSides' |
    'rowDragColumnId' | 'selectionColumnId'
  >;
  readonly viewport: Pick<TableViewport<T>, 'virtualActive'>;
};

/** Colonnes figées et en-têtes collants : côtés, décalages mesurés. */
export class TableSticky<T> {
  constructor(private readonly table: TableStickyHost<T>) {}

  /** En-têtes collants : demandé, ou défilement virtuel (l'en-tête doit rester en vue). */
  readonly headSticky = computed(() => this.table.stickyHeader() || this.table.viewport.virtualActive());

  /** Côté de chaque colonne figée, parmi les colonnes affichées (les colonnes de tête suivent les colonnes de gauche). */
  private readonly stickySides = computed(() => {
    const sides = new Map<string, 'start' | 'end'>();
    const pinned = this.table.columnLayout.pinnedSides();
    const leftEdge = this.table.columnLayout.hasLeftPinnedColumns();
    for (const id of this.table.columnLayout.displayedColumnIds()) {
      const side = pinned.get(id);
      if (side === 'left' || (leftEdge && (id === this.table.columnLayout.rowDragColumnId || id === this.table.columnLayout.detailToggleColumnId || id === this.table.columnLayout.selectionColumnId))) {
        sides.set(id, 'start');
      } else if (side === 'right') {
        sides.set(id, 'end');
      }
    }
    return sides;
  });

  /** Largeur mesurée des en-têtes des colonnes figées (un `ResizeObserver` la tient à jour). */
  private readonly stickyWidths = signal<ReadonlyMap<string, number>>(new Map());

  /** Position de chaque ligne d'en-tête collante sous la précédente (en-têtes groupés). */
  private readonly headerRowTops = signal<readonly number[]>([]);

  headerRowTop(index: number): number {
    return this.headerRowTops()[index] ?? 0;
  }

  /** Décalage de chaque colonne figée : la somme des largeurs des colonnes figées avant elle (ou après, à la fin). */
  readonly stickyCells = computed(() => {
    const cells = new Map<string, {side: 'start' | 'end'; offset: number; edge: boolean}>();
    const sides = this.stickySides();
    if (sides.size === 0) {
      return cells;
    }
    const widths = this.stickyWidths();
    const widthOf = (id: string): number => widths.get(id) ?? this.table.columnLayout.colWidthFor(id) ?? 0;
    const starts = [...sides].filter(([, side]) => side === 'start').map(([id]) => id);
    const ends = [...sides].filter(([, side]) => side === 'end').map(([id]) => id);
    let offset = 0;
    starts.forEach((id, index) => {
      cells.set(id, {side: 'start', offset, edge: index === starts.length - 1});
      offset += widthOf(id);
    });
    offset = 0;
    for (let index = ends.length - 1; index >= 0; index--) {
      cells.set(ends[index], {side: 'end', offset, edge: index === 0});
      offset += widthOf(ends[index]);
    }
    return cells;
  });

  /**
   * Largeur occupée par les colonnes figées de chaque côté. Le cadre défilant la reçoit en `scroll-padding` : un
   * en-tête ou une cellule qui prend le focus au clavier est alors amené à côté des colonnes figées, pas dessous
   * (WCAG 2.4.11, focus non masqué).
   */
  readonly stickyInset = computed(() => {
    const widths = this.stickyWidths();
    let start = 0;
    let end = 0;
    for (const [id, cell] of this.stickyCells()) {
      const width = widths.get(id) ?? this.table.columnLayout.colWidthFor(id) ?? 0;
      if (cell.side === 'start') {
        start += width;
      } else {
        end += width;
      }
    }
    return {start, end};
  });

  /**
   * L'élément qui prend le focus est-il sous une colonne figée ? On fait défiler le cadre juste ce qu'il faut pour
   * le sortir de dessous. Le navigateur ne le fait pas seul : pour lui, un élément recouvert par une colonne
   * collante est déjà « en vue ».
   */
  revealBesideSticky(event: FocusEvent): void {
    const target = event.target as HTMLElement | null;
    const {start, end} = this.stickyInset();
    if ((!start && !end) || !target?.closest) {
      return;
    }
    const wrap = target.closest<HTMLElement>('.table-wrap');
    const cell = target.closest('th, td');
    if (!wrap || !cell || cell.classList.contains('ngt-sticky-col')) {
      return;
    }
    const rtl = getComputedStyle(wrap).direction === 'rtl';
    const frame = wrap.getBoundingClientRect();
    const left = frame.left + (rtl ? end : start);
    const right = frame.right - (rtl ? start : end);
    const box = target.getBoundingClientRect();
    if (right - left < Math.min(box.width, 24)) {
      return; // les colonnes figées occupent tout le cadre : rien à gagner
    }
    if (box.left < left) {
      wrap.scrollLeft -= left - box.left;
    } else if (box.right > right) {
      wrap.scrollLeft += Math.min(box.right - right, box.left - left);
    }
  }

  private stickyObserver: ResizeObserver | null = null;

  /** Largeurs des en-têtes de colonnes figées et hauteurs des lignes d'en-tête : lues une fois la mise en page faite. */
  private measureSticky(): void {
    const table: HTMLTableElement | undefined = this.table.tableElement()?.nativeElement;
    const head = table?.tHead;
    if (!head) {
      return;
    }
    const tops: number[] = [];
    let top = 0;
    for (const row of Array.from(head.rows)) {
      tops.push(top);
      top += row.getBoundingClientRect().height;
    }
    const previousTops = this.headerRowTops();
    if (tops.length !== previousTops.length || tops.some((value, index) => Math.abs(value - previousTops[index]) > 0.5)) {
      this.headerRowTops.set(tops);
    }
    const sides = this.stickySides();
    if (sides.size === 0) {
      return;
    }
    const ids = this.table.columnLayout.displayedColumnIds();
    const cells = head.rows[head.rows.length - 1]?.cells;
    const previous = this.stickyWidths();
    const widths = new Map<string, number>();
    let changed = false;
    ids.forEach((id, index) => {
      if (!sides.has(id)) {
        return;
      }
      const width = cells?.[index]?.getBoundingClientRect().width ?? 0;
      if (width > 0) {
        widths.set(id, width);
        changed ||= Math.abs(width - (previous.get(id) ?? -1)) > 0.5;
      }
    });
    if (changed || widths.size !== previous.size) {
      this.stickyWidths.set(widths);
    }
  }

  /** Mesure les décalages des colonnes figées et des en-têtes collants après chaque rendu qui les change. */
  measureAfterRender(): void {
    // Colonnes figées et en-têtes groupés collants : leurs décalages viennent de dimensions mesurées. Un
    // `ResizeObserver` les suit (aucune lecture forcée de la mise en page) ; on le rebranche quand les en-têtes changent.
    afterRenderEffect(() => {
      const sides = this.stickySides();
      const levels = this.table.columnLayout.headerGroupLevels().length;
      this.table.columnLayout.displayedColumnIds();
      const head: HTMLTableSectionElement | null | undefined = (this.table.tableElement()?.nativeElement as HTMLTableElement | undefined)?.tHead;
      this.stickyObserver?.disconnect();
      if (!head || typeof ResizeObserver === 'undefined' || (sides.size === 0 && !(levels > 0 && this.headSticky()))) {
        return;
      }
      this.stickyObserver ??= new ResizeObserver(() => this.measureSticky());
      for (const row of Array.from(head.rows)) {
        this.stickyObserver.observe(row);
      }
      const ids = untracked(() => this.table.columnLayout.displayedColumnIds());
      const cells = head.rows[head.rows.length - 1]?.cells;
      ids.forEach((id, index) => {
        if (sides.has(id) && cells?.[index]) {
          this.stickyObserver?.observe(cells[index]);
        }
      });
    });
    this.table.destroyRef.onDestroy(() => this.stickyObserver?.disconnect());
  }
}
