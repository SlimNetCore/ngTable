import {afterNextRender, computed, effect, signal, untracked} from '@angular/core';
import {isDataItem, TableItem} from './internals';
import type {NgTableComponent} from '../ng-table.component';
import type {TableColumnLayout} from './table-column-layout';
import type {TableData} from './table-data';
import type {TablePaging} from './table-paging';
import type {TableRender} from './table-render';
import type {TableViewport} from './table-viewport';

/** Ce que `TableDetail` lit de la table et des autres classes de `lib/table/`. */
export type TableDetailHost<T> = Pick<
  NgTableComponent<T>,
  'announce' | 'detailPanelChange' | 'detailPanelFollowFocus' | 'detailPanelLoading' | 'detailPanelMaximized' | 'detailPanelStorageKey' | 'detailPanelWidth' |
  'detailRowAccordion' |
  'detailRowCanExpand' | 'detailRowMode' | 'detailRowTemplate' | 'detailRowWhen' | 'detailToggle' | 'effectiveLabels' | 'expandedRowKeys' |
  'injector' | 'pageIndex' | 'pageSize' | 'tableElement'
> & {
  readonly columnLayout: Pick<TableColumnLayout<T>, 'displayedColumnIds'>;
  readonly data: Pick<TableData<T>, 'rowKey'>;
  readonly paging: Pick<TablePaging<T>, 'displayedRows' | 'onPage' | 'pagingActive' | 'paginatorLength'>;
  readonly render: Pick<TableRender<T>, 'pinnedInfo'>;
  readonly viewport: Pick<TableViewport<T>, 'scrollToIndex' | 'virtualActive'>;
};

/** Largeur minimale du panneau de détail, et place laissée à la grille quand on l'élargit (px). */
const PANEL_MIN_WIDTH = 240;
/** Largeur du panneau tant que personne ne l'a changée : celle de `--ngt-detail-panel-width` (px). */
const PANEL_DEFAULT_WIDTH = 340;
const GRID_MIN_WIDTH = 160;
/** Pas du redimensionnement au clavier (px). */
const PANEL_KEY_STEP = 24;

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

  /** Décalage de la page courante dans la liste entière : les lignes des pages précédentes. */
  private pageOffset(): number {
    return this.table.paging.pagingActive() ? this.table.pageIndex() * this.table.pageSize() : 0;
  }

  /** Rang de la ligne du panneau dans la liste entière, toutes pages comprises, à partir de 0 ; `-1` sans ligne. */
  readonly panelIndex = computed(() => {
    const row = this.panelRow();
    return row === null ? -1 : this.pageOffset() + this.table.paging.displayedRows().indexOf(row);
  });

  /** Nombre de lignes que le panneau peut parcourir : toutes les pages. */
  readonly panelTotal = computed(() =>
    this.table.paging.pagingActive() ? this.table.paging.paginatorLength() : this.table.paging.displayedRows().length,
  );

  /** « Ligne 3 / 120 » : position de la ligne montrée. */
  readonly panelPositionText = computed(() =>
    this.table.effectiveLabels().detailPanelPosition.replace('{index}', `${this.panelIndex() + 1}`).replace('{total}', `${this.panelTotal()}`),
  );

  /** La même position pour un lecteur d'écran : « Ligne 3 sur 120 », sans barre oblique à épeler. */
  readonly panelPositionSpoken = computed(() =>
    this.table.effectiveLabels().detailPanelPositionSpoken.replace('{index}', `${this.panelIndex() + 1}`).replace('{total}', `${this.panelTotal()}`),
  );

  /** Largeur minimale du panneau, pour le séparateur (`aria-valuemin`). */
  readonly panelMinWidth = PANEL_MIN_WIDTH;

  /** Largeur annoncée par le séparateur : celle retenue, sinon la largeur par défaut. */
  readonly panelWidthValue = computed(() => this.table.detailPanelWidth() ?? PANEL_DEFAULT_WIDTH);

  /**
   * Changement de page demandé par le panneau : au bout de la page, « suivant » passe à la page suivante et ouvrira
   * sa première ligne (`'first'`), « précédent » la dernière de la page précédente (`'last'`). `rows` est la liste
   * affichée au moment de la demande : tant qu'elle n'a pas changé, les lignes de la nouvelle page ne sont pas là
   * (en mode distant, le serveur n'a pas encore répondu).
   */
  private readonly pendingPage = signal<{edge: 'first' | 'last'; rows: readonly T[]; focusColumn: number | null} | null>(null);

  /** Le panneau attend quelque chose : les lignes d'une autre page, ou le détail de la ligne (`[detailPanelLoading]`). */
  readonly panelBusy = computed(() => this.pendingPage() !== null || this.table.detailPanelLoading());

  /** Ligne voisine dans la page courante, ou `null` au bout de la page. */
  private neighbourInPage(step: 1 | -1): T | null {
    const current = this.panelRow();
    const candidates = this.panelCandidates();
    const index = current === null ? -1 : candidates.indexOf(current);
    return index === -1 ? null : (candidates[index + step] ?? null);
  }

  /** Une autre page existe dans ce sens. */
  private hasPage(step: 1 | -1): boolean {
    if (!this.table.paging.pagingActive() || this.table.pageSize() <= 0) {
      return false;
    }
    const pageIndex = this.table.pageIndex();
    return step === 1 ? (pageIndex + 1) * this.table.pageSize() < this.panelTotal() : pageIndex > 0;
  }

  /** Le panneau peut avancer (`1`) ou reculer (`-1`) : une ligne voisine dans la page, ou une autre page. */
  canShowPanelNeighbour(step: 1 | -1): boolean {
    return this.panelRow() !== null && this.pendingPage() === null && (this.neighbourInPage(step) !== null || this.hasPage(step));
  }

  /**
   * Montre la ligne voisine dans le panneau, sans le refermer, et l'amène en vue dans la grille. Au bout de la page,
   * change de page (en mode distant, la table émet la requête comme pour le paginateur) puis ouvre la première ou
   * la dernière ligne de la nouvelle page quand ses lignes sont là.
   */
  showPanelNeighbour(step: 1 | -1): void {
    if (!this.canShowPanelNeighbour(step)) {
      return;
    }
    const target = this.neighbourInPage(step);
    if (target !== null) {
      this.setPanelRow(target, true);
      this.revealPanelRow();
      return;
    }
    this.requestPage(step, null);
  }

  /**
   * Le clavier est au bout de la page, dans la grille, et pousse encore (Flèche bas sur la dernière ligne, Flèche
   * haut sur la première) : panneau ouvert et suivi du clavier actif, on passe à la page voisine. Le focus arrivera
   * sur sa première ou sa dernière ligne, dans la colonne `column`, et le changement de page sera annoncé.
   * Renvoie `false` quand il n'y a rien à faire (panneau fermé, suivi coupé, pas d'autre page).
   */
  turnPageFromKeyboard(step: 1 | -1, column: number): boolean {
    if (this.panelRow() === null || !this.table.detailPanelFollowFocus() || this.pendingPage() !== null || !this.hasPage(step)) {
      return false;
    }
    this.requestPage(step, column);
    return true;
  }

  /** Demande la page voisine ; `focusColumn` : colonne où remettre le focus à l'arrivée, `null` pour ne pas y toucher. */
  private requestPage(step: 1 | -1, focusColumn: number | null): void {
    const pageIndex = this.table.pageIndex();
    this.pendingPage.set({edge: step === 1 ? 'first' : 'last', rows: this.table.paging.displayedRows(), focusColumn});
    this.table.paging.onPage({pageIndex: pageIndex + step, previousPageIndex: pageIndex, pageSize: this.table.pageSize(), length: this.panelTotal()});
  }

  /** Annonce la page où l'on vient d'arriver : « Page 2 sur 5 ». Sans elle, un lecteur d'écran ne dit que la cellule. */
  private announcePage(): void {
    const size = this.table.pageSize();
    const pages = size > 0 ? Math.max(1, Math.ceil(this.panelTotal() / size)) : 1;
    this.table.announce([
      this.table.effectiveLabels().announcePageChanged.replace('{page}', `${this.table.pageIndex() + 1}`).replace('{total}', `${pages}`),
    ]);
  }

  /** Après le rendu, pose le focus dans la grille sur la ligne que montre le panneau, dans la colonne donnée. */
  private focusPanelRowCell(column: number): void {
    afterNextRender(
      () => {
        const row = this.table.tableElement()?.nativeElement.querySelector('tr.data-row.row-expanded') as HTMLTableRowElement | null | undefined;
        const cell = row?.cells[Math.min(column, row.cells.length - 1)];
        cell?.focus();
      },
      {injector: this.table.injector},
    );
  }

  /** Amène dans la zone visible de la grille la ligne que montre le panneau. */
  private revealPanelRow(): void {
    afterNextRender(
      () => {
        const row = this.panelRow();
        if (row === null) {
          return;
        }
        if (this.table.viewport.virtualActive()) {
          const index = this.table.paging.displayedRows().indexOf(row);
          if (index !== -1) {
            this.table.viewport.scrollToIndex(index);
          }
          return;
        }
        const element = this.table.tableElement()?.nativeElement.querySelector('tr.data-row.row-expanded');
        element?.scrollIntoView?.({block: 'nearest'});
      },
      {injector: this.table.injector},
    );
  }

  /** Bascule le panneau entre sa largeur et toute la place de la grille. */
  togglePanelMaximized(): void {
    this.table.detailPanelMaximized.update((maximized) => !maximized);
  }

  /** Redimensionnement à la souris ou au doigt : le bord du panneau suit le pointeur jusqu'au relâchement. */
  onPanelResizeStart(event: PointerEvent): void {
    const handle = event.currentTarget as HTMLElement;
    const panel = handle.parentElement;
    if (!panel || event.button > 0) {
      return;
    }
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = panel.getBoundingClientRect().width;
    // Le panneau est du côté de la fin : il s'élargit quand le pointeur va vers le début (à gauche, sauf de droite à gauche).
    const direction = getComputedStyle(panel).direction === 'rtl' ? 1 : -1;
    const move = (moved: PointerEvent): void => this.setPanelWidth(panel, startWidth + (moved.clientX - startX) * direction);
    const stop = (): void => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', stop);
      handle.removeEventListener('pointercancel', stop);
    };
    handle.setPointerCapture?.(event.pointerId);
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  }

  /** Redimensionnement au clavier : les flèches élargissent ou rétrécissent, Début et Fin vont aux bornes. */
  onPanelResizeKeydown(event: KeyboardEvent): void {
    const panel = (event.currentTarget as HTMLElement).parentElement;
    if (!panel) {
      return;
    }
    const width = panel.getBoundingClientRect().width;
    const towardsStart = getComputedStyle(panel).direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    const towardsEnd = towardsStart === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    const next =
      event.key === towardsStart ? width + PANEL_KEY_STEP
      : event.key === towardsEnd ? width - PANEL_KEY_STEP
      : event.key === 'Home' ? PANEL_MIN_WIDTH
      : event.key === 'End' ? Number.MAX_SAFE_INTEGER
      : null;
    if (next === null) {
      return;
    }
    event.preventDefault();
    this.setPanelWidth(panel, next);
  }

  /** Borne et retient la largeur du panneau : au moins `PANEL_MIN_WIDTH`, et il reste `GRID_MIN_WIDTH` à la grille. */
  private setPanelWidth(panel: HTMLElement, width: number): void {
    // Le parent direct est l'hôte du sous-composant, sans boîte (`display: contents`) : la place se lit sur la zone de la table.
    const available = panel.closest('.table-viewport')?.clientWidth ?? 0;
    const max = Math.max(PANEL_MIN_WIDTH, available - GRID_MIN_WIDTH);
    this.table.detailPanelWidth.set(Math.round(Math.min(max, Math.max(PANEL_MIN_WIDTH, width))));
  }

  /** Suit la navigation du panneau : ouverture après un changement de page, et `(detailPanelChange)`. */
  followPanelNavigation(): void {
    effect(() => {
      const pending = this.pendingPage();
      const rows = this.table.paging.displayedRows();
      const candidates = this.panelCandidates();
      if (pending === null || rows === pending.rows) {
        return;
      }
      untracked(() => {
        this.pendingPage.set(null);
        const target = pending.edge === 'first' ? candidates[0] : candidates.at(-1);
        this.announcePage();
        if (target !== undefined) {
          this.setPanelRow(target, true);
          this.revealPanelRow();
          if (pending.focusColumn !== null) {
            this.focusPanelRowCell(pending.focusColumn);
          }
        }
      });
    });

    // Largeur retenue dans le stockage local, quand `[detailPanelStorageKey]` donne une clé : relue une fois par clé,
    // puis réécrite à chaque changement. Sans clé, rien n'est lu ni écrit.
    let restoredKey: string | null = null;
    effect(() => {
      const key = this.table.detailPanelStorageKey();
      const width = this.table.detailPanelWidth();
      if (!key || typeof localStorage === 'undefined') {
        return;
      }
      try {
        if (restoredKey !== key) {
          restoredKey = key;
          const stored = Number(localStorage.getItem(key));
          if (Number.isFinite(stored) && stored >= PANEL_MIN_WIDTH) {
            untracked(() => this.table.detailPanelWidth.set(stored));
          }
          return;
        }
        if (width === null) {
          localStorage.removeItem(key);
        } else {
          localStorage.setItem(key, `${width}`);
        }
      } catch {
        // Stockage refusé (navigation privée, quota) : la largeur reste celle de la session.
      }
    });

    let shown: T | null = null;
    effect(() => {
      const row = this.panelRow();
      const index = this.panelIndex();
      if (row === shown) {
        return;
      }
      shown = row;
      untracked(() => this.table.detailPanelChange.emit({row, index, total: this.panelTotal()}));
    });
  }

  /**
   * Le clavier vient d'arriver sur une autre ligne de la grille : le panneau, s'il est ouvert, montre cette ligne.
   * Sans effet quand le panneau est fermé (il ne s'ouvre pas tout seul), quand `[detailPanelFollowFocus]` est à
   * `false`, ou sur une ligne qui n'a pas de détail.
   */
  followKeyboardRow(row: T): void {
    const current = this.panelRow();
    if (current === null || current === row || !this.table.detailPanelFollowFocus() || this.pendingPage() !== null) {
      return;
    }
    if (this.panelCandidates().includes(row)) {
      this.setPanelRow(row, true);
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
