import {afterRenderEffect, computed, effect, signal, Signal, untracked} from '@angular/core';
import {
  compressedScrollTop,
  compressedTrueTop,
  computeCompressedLayout,
  computeVariableLayout,
  HeightIndex,
  isScrollCompressed,
  mostCommonHeight,
  variableScrollTop,
} from '../row-heights';
import {computeVirtualLayout, scrollTopForIndex, VirtualLayout, VirtualRange} from '../virtual-window';
import type {NgTableComponent} from '../ng-table.component';
import type {TableColumnLayout} from './table-column-layout';
import type {TableData} from './table-data';
import type {TableFiltering} from './table-filtering';
import type {TableGrouping} from './table-grouping';
import type {TablePaging} from './table-paging';
import type {TableRemoteBlocks} from './table-remote-blocks';
import type {TableRender} from './table-render';

/** Ce que `TableViewport` lit de la table et des autres classes de `lib/table/`. */
export type TableViewportHost<T> = Pick<
  NgTableComponent<T>,
  'destroyRef' | 'maxHeight' | 'pinnedBottomRows' | 'pinnedTopRows' | 'stickyHeader' | 'tableElement' | 'tableWrapElement' | 'virtualScroll'
> & {
  readonly columnLayout: Pick<TableColumnLayout<T>, 'columnVirtualization' | 'scrollLeft' | 'viewportWidth'>;
  readonly data: Pick<TableData<T>, 'searchCacheTimer'>;
  readonly filtering: Pick<TableFiltering<T>, 'requestFilterPositionUpdate'>;
  readonly grouping: Pick<TableGrouping<T>, 'stickyGroupExtras'>;
  readonly paging: Pick<TablePaging<T>, 'pageItems'>;
  readonly remote: Pick<TableRemoteBlocks<T>, 'blockCache' | 'blockMode' | 'blockVersion' | 'displayCount' | 'listEpoch'>;
  readonly render: Pick<TableRender<T>, 'tableRows' | 'totals'>;
};

/** Zone de défilement : position, hauteurs mesurées, fenêtre du défilement virtuel. */
export class TableViewport<T> {
  constructor(private readonly table: TableViewportHost<T>) {}

  /** Défilement virtuel effectif : demandé, ou imposé par le modèle par blocs. */
  readonly virtualActive = computed(() => this.table.virtualScroll() || this.table.remote.blockMode());

  readonly effectiveMaxHeight = computed(() => this.table.maxHeight() ?? (this.virtualActive() ? '70vh' : null));
  readonly scrollTop = signal(0);
  readonly viewportHeight = signal(0);

  /** Hauteur d'une ligne, mesurée sur la première ligne rendue (densité, thème...). */
  readonly rowHeight = signal(48);

  /** Hauteurs mesurées de l'en-tête et de la ligne de totaux : décalages des lignes épinglées. */
  readonly headerHeight = signal(56);

  readonly footerHeight = signal(48);

  /** Décalage CSS des lignes épinglées du haut : l'en-tête, s'il reste visible au défilement. */
  readonly pinHeaderOffset = computed(() => (this.table.stickyHeader() || this.virtualActive() ? this.headerHeight() : 0));

  /** Décalage CSS des lignes épinglées du bas : la ligne de totaux, si elle reste visible. */
  readonly pinFooterOffset = computed(() => (this.table.render.totals() && this.table.stickyHeader() ? this.footerHeight() : 0));

  /**
   * Tranche rendue en défilement virtuel. Ne change que lorsque ses bornes changent :
   * défiler de quelques pixels ne recrée pas la source de données de la table.
   */
  /** Tranche rendue et hauteurs des espacements (barre comprimée au-delà de `MAX_SCROLL_HEIGHT`). */
  private readonly virtualLayout: Signal<VirtualLayout | null> = computed<VirtualLayout | null>(() => {
    if (!this.virtualActive()) {
      return null;
    }
    const heights = this.rowHeights();
    if (heights) {
      this.rowHeightsVersion();
      if (isScrollCompressed(heights)) {
        return computeCompressedLayout(heights, this.trueTop(), this.scrollTop(), this.rowsViewport());
      }
      return computeVariableLayout(heights, this.scrollTop(), this.viewportHeight());
    }
    return computeVirtualLayout(this.virtualCount(), this.scrollTop(), this.viewportHeight(), this.rowHeight());
  });

  /**
   * Barre comprimée (liste plus haute que la hauteur maximale de défilement) : distance réellement parcourue dans la
   * liste, en pixels de lignes. Elle avance pixel pour pixel sous la molette, le doigt ou le clavier, et en proportion
   * quand on tire le curseur de la barre. Sans compression, elle vaut la position de la barre.
   */
  readonly trueTop = signal(0);

  /**
   * Hauteur où les lignes se voient : la zone moins l'en-tête de colonnes et la ligne de totaux, qui restent collés
   * par-dessus. C'est elle qui compte pour une barre comprimée : la dernière ligne doit s'arrêter au bas de la zone,
   * pas derrière la ligne de totaux, et la première sous l'en-tête.
   */
  private rowsViewport(): number {
    const height = this.viewportHeight();
    return height > 0 ? Math.max(1, height - this.pinHeaderOffset() - this.pinFooterOffset()) : 0;
  }

  /** Dernière position de la barre vue par `onTableWrapScroll` : la suivante se lit par différence. */
  private lastNativeTop = 0;

  /** Jusqu'à cet instant, un défilement vient d'un geste (molette, doigt, clavier) et se suit pixel pour pixel. */
  private gestureUntil = 0;

  /** L'utilisateur fait défiler par un geste : la liste le suit au pixel, quelle que soit sa longueur. */
  private readonly onScrollGesture = (event: Event): void => {
    this.gestureUntil = performance.now() + (event.type === 'touchmove' ? 1500 : 300);
  };

  /** Écoute, hors Angular et sans bloquer le défilement, les gestes qui font défiler la zone. */
  trackScrollGestures(): void {
    effect((onCleanup) => {
      const wrap: HTMLElement | undefined = this.table.tableWrapElement()?.nativeElement;
      if (!wrap || !this.virtualActive()) {
        return;
      }
      const types = ['wheel', 'touchmove', 'keydown'] as const;
      types.forEach((type) => wrap.addEventListener(type, this.onScrollGesture, {passive: true}));
      onCleanup(() => types.forEach((type) => wrap.removeEventListener(type, this.onScrollGesture)));
    });
  }

  /**
   * La table vient de placer la barre elle-même (retour en haut, saut vers un repère) : la distance réelle se déduit
   * de cette position, en proportion si la barre est comprimée.
   */
  jumpToScrollTop(top: number): void {
    const heights = this.rowHeights();
    this.lastNativeTop = top;
    this.trueTop.set(heights && isScrollCompressed(heights) ? compressedTrueTop(heights, top, this.rowsViewport()) : top);
    this.scrollTop.set(top);
  }

  /** Suit une nouvelle position de la barre : met à jour la distance réelle parcourue dans la liste. */
  private followScroll(top: number, max: number): void {
    const heights = this.rowHeights();
    const delta = top - this.lastNativeTop;
    this.lastNativeTop = top;
    if (!heights || !isScrollCompressed(heights)) {
      this.trueTop.set(top);
      return;
    }
    const viewport = this.rowsViewport();
    const trueMax = Math.max(0, heights.total - (viewport > 0 ? viewport : 800));
    let next: number;
    if (top <= 0) {
      next = 0; // les deux bouts de la barre sont les deux bouts de la liste
    } else if (top >= max - 1) {
      next = trueMax;
    } else if (performance.now() < this.gestureUntil) {
      next = this.trueTop() + delta; // molette, doigt, clavier : pixel pour pixel
    } else {
      // Curseur de la barre : chaque pixel de barre vaut sa part de la liste. Par différence et non d'après la
      // position absolue : après un passage à la molette, les deux positions ne sont plus en proportion exacte, et
      // la liste sauterait au premier mouvement du curseur.
      next = this.trueTop() + delta * (trueMax / Math.max(1, max));
    }
    this.trueTop.set(Math.max(0, Math.min(trueMax, next)));
  }

  /**
   * Hauteurs mesurées des lignes rendues (détail déplié, texte sur plusieurs lignes, en-tête de groupe) : les lignes
   * pas encore vues gardent la hauteur estimée. Repart de zéro quand la liste affichée change (tri, filtre, données) :
   * les mesures sont rattachées à des positions, qui ne désignent alors plus les mêmes lignes.
   *
   * Modèle par blocs : même principe (une ligne détail dépliée allonge la liste).
   */
  readonly rowHeights = computed(() => {
    if (!this.virtualActive()) {
      return null;
    }
    if (!this.table.remote.blockMode()) {
      return new HeightIndex(this.table.paging.pageItems().length, this.rowHeight());
    }
    this.table.remote.listEpoch();
    return new HeightIndex(this.virtualCount(), this.rowHeight());
  });

  /** Incrémenté quand une mesure modifie `rowHeights` (l'objet, lui, ne change pas). */
  readonly rowHeightsVersion = signal(0);

  /**
   * Mesure les éléments rendus du corps (une ligne de données ou de groupe, avec la ligne détail qui la suit) et
   * retient leurs hauteurs. Renvoie la hauteur la plus fréquente : c'est l'estimation des lignes pas encore vues, et
   * elle ne doit pas changer selon que la première ligne rendue est haute ou non.
   */
  private layoutObserver: ResizeObserver | null = null;

  private layoutObserved = new Set<Element>();
  private layoutMeasuredFor: {heights: unknown; start: number; end: number} | null = null;

  /**
   * Fait suivre les lignes rendues par un `ResizeObserver` et dit si la mesure immédiate peut être évitée : seulement
   * en défilement virtuel, une fois les dimensions connues, et quand la tranche rendue recouvre la précédente (après un
   * saut, un tri ou un filtre, les lignes ne sont plus les mêmes : on mesure tout de suite).
   */
  private deferLayoutMeasure(wrap: HTMLElement): boolean {
    const range = this.virtualRange();
    const heights = this.rowHeights();
    const previous = this.layoutMeasuredFor;
    this.layoutMeasuredFor = range ? {heights, start: range.start, end: range.end} : null;
    if (typeof ResizeObserver === 'undefined' || !this.virtualActive() || !range) {
      return false;
    }
    this.layoutObserver ??= new ResizeObserver(() => {
      const current = this.table.tableWrapElement()?.nativeElement;
      if (current) {
        this.measureLayout(current);
      }
    });
    const observer = this.layoutObserver;
    for (const row of this.layoutObserved) {
      if (!row.isConnected) {
        observer.unobserve(row);
        this.layoutObserved.delete(row);
      }
    }
    for (const row of [wrap, ...wrap.querySelectorAll(':scope > table > thead > tr, :scope > table > tfoot > tr, :scope > table > tbody > tr:not(.spacer-row)')]) {
      if (!this.layoutObserved.has(row)) {
        this.layoutObserved.add(row);
        observer.observe(row); // premier appel une fois la mise en page faite : c'est lui qui mesure la ligne entrante
      }
    }
    const overlaps = !!previous && previous.heights === heights && range.start < previous.end && range.end > previous.start;
    return overlaps && this.rowHeight() > 0 && this.viewportHeight() > 0 && this.headerHeight() > 0;
  }

  /** Mesure la zone visible, les en-têtes, la ligne de totaux et les lignes rendues (défilement virtuel, lignes épinglées). */
  private measureLayout(wrap: HTMLElement): void {
    // Toutes les lignes d'en-tête (groupes compris) : les lignes épinglées se placent sous leur total.
    const header = [...wrap.querySelectorAll('tr.cdk-header-row')].reduce((sum, row) => sum + row.getBoundingClientRect().height, 0);
    if (header > 0 && Math.abs(header - this.headerHeight()) > 0.5) {
      this.headerHeight.set(header);
    }
    const footer = wrap.querySelector('tr.totals-row')?.getBoundingClientRect().height ?? 0;
    if (footer > 0 && Math.abs(footer - this.footerHeight()) > 0.5) {
      this.footerHeight.set(footer);
    }
    if (wrap.clientWidth !== this.table.columnLayout.viewportWidth()) {
      this.table.columnLayout.viewportWidth.set(wrap.clientWidth);
    }
    if (wrap.clientHeight !== this.viewportHeight()) {
      this.viewportHeight.set(wrap.clientHeight);
    }
    const height = this.virtualActive()
      ? this.measureRowHeights(wrap, this.virtualRange())
      : (wrap.querySelector('tr.data-row')?.getBoundingClientRect().height ?? 0);
    if (height > 0 && Math.abs(height - this.rowHeight()) > 0.5) {
      this.rowHeight.set(height);
    }
  }

  private measureRowHeights(wrap: HTMLElement, range: VirtualRange | null): number {
    const measured: number[] = [];
    // Hauteur de la ligne seule, sans la ligne détail qui la suit : c'est elle qui sert d'estimation pour les lignes
    // pas encore vues. Compter le détail avec ferait de « ligne + détail » la hauteur la plus fréquente dès que la
    // majorité des lignes rendues sont dépliées (quatre lignes dont trois dépliées), et toute la liste se décalerait.
    const own: number[] = [];
    let current = -1;
    // Les lignes de la grille seulement : un gabarit de détail peut contenir sa propre table, dont les lignes
    // seraient sinon comptées comme des lignes détail de plus.
    for (const row of wrap.querySelectorAll<HTMLElement>(':scope > table > tbody > tr')) {
      if (row.classList.contains('spacer-row') || row.hasAttribute('data-ngt-pin') || row.hasAttribute('data-ngt-group-extra')) {
        continue;
      }
      const height = row.getBoundingClientRect().height;
      if (row.classList.contains('data-row') || row.classList.contains('group-row') || row.classList.contains('loading-row')) {
        measured.push(height);
        own.push(height);
        current = measured.length - 1;
      } else if (current >= 0) {
        measured[current] += height; // ligne détail, actions mobiles : avec la ligne qui précède
      }
    }
    const usual = mostCommonHeight(own);
    const heights = this.rowHeights();
    // Les mesures ne valent que si la tranche rendue est bien celle attendue, et l'estimation à jour.
    if (heights && range && measured.length === range.end - range.start && Math.abs(usual - heights.defaultHeight) <= 0.5) {
      let changed = false;
      for (let i = 0; i < measured.length; i++) {
        changed = heights.set(range.start + i, measured[i]) || changed;
      }
      if (changed) {
        this.rowHeightsVersion.update((version) => version + 1);
      }
    }
    return usual;
  }

  readonly virtualRange: Signal<VirtualRange | null> = computed<VirtualRange | null>(
    () => {
      const layout = this.virtualLayout();
      return layout ? {start: layout.start, end: layout.end} : null;
    },
    {equal: (a, b) => a === b || (!!a && !!b && a.start === b.start && a.end === b.end)},
  );

  /**
   * Hauteur d'un espacement, lue par le template : défiler change ces hauteurs (barre
   * comprimée) sans recréer la source de données de la table tant que la tranche est la même.
   */
  spacerHeight(position: 'top' | 'bottom'): number {
    const layout = this.virtualLayout();
    if (!layout) {
      return 0;
    }
    if (position === 'bottom') {
      return layout.bottom;
    }
    // Les en-têtes de groupe remis en tête de tranche occupent leur place : l'espacement du haut la leur cède.
    return Math.max(0, layout.top - this.table.grouping.stickyGroupExtras().length * this.rowHeight());
  }

  /** Voir `NgTableComponent.scrollToIndex`. */
  scrollToIndex(index: number): void {
    const wrap = this.table.tableWrapElement()?.nativeElement;
    if (!this.virtualActive() || !wrap) {
      return;
    }
    const heights = this.rowHeights();
    if (heights && isScrollCompressed(heights)) {
      // Barre comprimée : la ligne visée donne la distance réelle ; la barre se place en proportion.
      const target = Math.min(heights.offsetOf(Math.max(0, Math.min(index, heights.count - 1))), Math.max(0, heights.total - (this.rowsViewport() || 800)));
      const top = compressedScrollTop(heights, target, this.rowsViewport());
      this.lastNativeTop = top;
      this.trueTop.set(target);
      wrap.scrollTop = top;
      this.scrollTop.set(top);
      return;
    }
    const top =
      (heights ? variableScrollTop(heights, index) : null) ??
      scrollTopForIndex(index, this.virtualCount(), this.viewportHeight(), this.rowHeight());
    this.lastNativeTop = top;
    this.trueTop.set(top);
    wrap.scrollTop = top;
    this.scrollTop.set(top);
  }

  /** Nombre d'éléments à faire défiler : total serveur en modèle par blocs, sinon éléments de la page. */
  readonly virtualCount: Signal<number> = computed<number>(() => {
    if (this.table.remote.blockMode()) {
      return this.table.remote.displayCount();
    }
    return this.table.paging.pageItems().length;
  });

  /**
   * Ecouteur de scroll installé uniquement pendant qu'un menu de filtre est ouvert.
   * Enregistré hors binding Angular (`addEventListener` direct, `passive`) pour ne pas
   * déclencher un cycle de détection à chaque pixel scrollé de la page.
   */
  private scrollListener: (() => void) | null = null;

  /**
   * Le menu de filtre est en overlay : il doit se repositionner quand la page défile.
   * L'écouteur est posé hors Angular (pas de `@HostListener`) et seulement tant qu'un
   * menu est ouvert — un `window:scroll` bindé en permanence déclencherait un cycle de
   * détection à chaque événement de scroll de l'application entière.
   */
  startScrollTracking(): void {
    if (this.scrollListener || typeof window === 'undefined') {
      return;
    }
    const listener = () => this.table.filtering.requestFilterPositionUpdate();
    window.addEventListener('scroll', listener, {passive: true, capture: true});
    this.scrollListener = () => window.removeEventListener('scroll', listener, {capture: true});
  }

  onTableWrapScroll(event: Event): void {
    this.table.filtering.requestFilterPositionUpdate();
    if (this.table.columnLayout.columnVirtualization()) {
      this.table.columnLayout.scrollLeft.set((event.target as HTMLElement).scrollLeft);
    }
    if (this.virtualActive()) {
      const wrap = event.target as HTMLElement;
      this.followScroll(wrap.scrollTop, wrap.scrollHeight - wrap.clientHeight);
      this.scrollTop.set(wrap.scrollTop);
    }
  }

  stopScrollTracking(): void {
    this.scrollListener?.();
    this.scrollListener = null;
  }

  /** Mesure la zone visible et la hauteur réelle d'une ligne après le rendu. */
  measureAfterRender(): void {
    // Défilement virtuel : mesure la zone visible et la hauteur réelle d'une ligne.
    afterRenderEffect(() => {
      const hasPinnedRows = this.table.pinnedTopRows().length > 0 || this.table.pinnedBottomRows().length > 0;
      if (!this.virtualActive() && !this.table.columnLayout.columnVirtualization() && !hasPinnedRows) {
        return;
      }
      this.table.render.tableRows();
      const wrap = this.table.tableWrapElement()?.nativeElement;
      if (!wrap) {
        return;
      }
      untracked(() => {
        // Lire une hauteur juste après avoir écrit dans le document oblige le navigateur à recalculer la mise en page
        // sur-le-champ (mesuré : près d'un quart du script d'un défilement). Pendant un défilement qui recouvre la
        // tranche précédente, les lignes sont confiées à un `ResizeObserver`, qui rappelle une fois la mise en page
        // faite : la mesure ne force alors plus rien.
        if (!this.deferLayoutMeasure(wrap)) {
          this.measureLayout(wrap);
        }
      });
    });
    this.table.destroyRef.onDestroy(() => {
      this.layoutObserver?.disconnect();
      if (this.table.data.searchCacheTimer !== null) {
        clearTimeout(this.table.data.searchCacheTimer);
      }
    });
  }

  /** Observe les lignes dont la hauteur change sans que la liste rendue change. */
  observeRowHeights(): void {
    // Défilement virtuel : une ligne peut changer de hauteur sans que la liste rendue change (détail déplié ou
    // replié, texte qui passe à la ligne, image chargée). La hauteur du tableau change alors : on remesure.
    effect((onCleanup) => {
      const table = this.table.tableElement()?.nativeElement;
      const wrap = this.table.tableWrapElement()?.nativeElement;
      if (!table || !wrap || !this.virtualActive() || typeof ResizeObserver === 'undefined') {
        return;
      }
      const observer = new ResizeObserver(() => {
        const height = this.measureRowHeights(wrap, untracked(() => this.virtualRange()));
        if (height > 0 && Math.abs(height - untracked(() => this.rowHeight())) > 0.5) {
          this.rowHeight.set(height);
        }
      });
      observer.observe(table);
      onCleanup(() => observer.disconnect());
    });
  }
}
