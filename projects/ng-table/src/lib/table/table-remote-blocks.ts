import {computed, effect, isDevMode, signal, untracked} from '@angular/core';
import {Observable} from 'rxjs';
import {take} from 'rxjs/operators';
import {VirtualRange} from '../virtual-window';
import {BlockCache, NgTableLoadingRow} from '../block-cache';
import {buildBlockGroupLayout} from '../block-group-layout';
import type {NgTableBlockRequest, NgTableBlockResult, NgTableGroupSummary} from '../ng-table.models';
import type {NgTableGroupRow} from '../row-grouping';
import type {NgTableComponent} from '../ng-table.component';
import type {TableGrouping} from './table-grouping';
import type {TableQueryState} from './table-query-state';
import type {TableViewport} from './table-viewport';

/** Ce que `TableRemoteBlocks` lit de la table et des autres classes de `lib/table/`. */
export type TableRemoteBlocksHost<T> = Pick<
  NgTableComponent<T>,
  'cacheBlockSize' | 'dataMode' | 'maxBlocksInCache' | 'maxConcurrentBlockRequests' | 'prefetchBlocks' | 'remoteBlockError' |
  'remoteDatasource' | 'tableWrapElement'
> & {
  readonly grouping: Pick<TableGrouping<T>, 'collapsedGroups' | 'groupColumns'>;
  readonly query: Pick<TableQueryState<T>, 'buildRemoteQuery'>;
  readonly viewport: Pick<TableViewport<T>, 'jumpToScrollTop' | 'rowHeight' | 'virtualRange'>;
};

/** Source distante par blocs : cache, requêtes, lignes en cours de chargement. */
export class TableRemoteBlocks<T> {
  constructor(private readonly table: TableRemoteBlocksHost<T>) {}

  /** Hauteur max. de la zone de défilement : `[maxHeight]`, ou 70vh en défilement virtuel. */
  /** Modèle serveur par blocs actif (mode remote + `[remoteDatasource]`). */
  readonly blockMode = computed(() => this.table.dataMode() === 'remote' && !!this.table.remoteDatasource());

  blockCache = new BlockCache<T>(100, 50);

  /** Incrémenté quand un bloc arrive ou que le cache est purgé. */
  readonly blockVersion = signal(0);

  /**
   * Incrémenté quand les positions ne désignent plus les mêmes lignes (tri, filtre, groupe replié, rafraîchissement) :
   * les hauteurs mesurées, rattachées à des positions, ne valent plus.
   */
  readonly listEpoch = signal(0);

  private blocksInFlight = 0;

  /** Demandes de blocs en cours, pour les annuler (`AbortSignal`) quand elles ne servent plus. */
  private blockRequests = new Map<number, {controller: AbortController; generation: number}>();

  /** Sens du dernier défilement vertical (1 vers le bas), pour le chargement d'avance. */
  private blockScrollDirection: 1 | -1 = 1;

  private lastBlockRangeStart = 0;

  /**
   * Regroupement : résumés des groupes reçus avec les blocs (`NgTableBlockResult.groupSummaries`). Ils donnent le
   * nombre de lignes de chaque groupe, donc la place de chaque en-tête dans la liste. `null` tant qu'aucun n'est arrivé.
   */
  readonly groupSummaries = signal<readonly NgTableGroupSummary[] | null>(null);

  /** L'avertissement « pas de résumés de groupes » n'est écrit qu'une fois. */
  private warnedNoSummaries = false;

  /** Génération du cache pour laquelle les résumés ont été demandés : on ne les demande qu'une fois par génération. */
  private summariesAskedFor = -1;

  /**
   * Regroupement : correspondance entre ce qui est affiché (lignes et en-têtes de groupe) et les lignes du serveur.
   * `null` sans regroupement, ou tant que les résumés ne sont pas arrivés.
   */
  readonly groupLayout = computed(() => {
    const columns = this.table.grouping.groupColumns();
    const summaries = this.groupSummaries();
    return this.blockMode() && columns.length > 0 && summaries ? buildBlockGroupLayout<T>(summaries, columns, this.table.grouping.collapsedGroups()) : null;
  });

  /** Nombre d'éléments à faire défiler : les lignes du serveur, plus les en-têtes de groupe. */
  displayCount(): number {
    this.blockVersion();
    return this.groupLayout()?.count ?? this.blockCache.rowCount;
  }

  /** Ce qui est affiché à la position `index` : une ligne chargée, un en-tête de groupe, ou une ligne d'attente. */
  itemAt(index: number): T | NgTableGroupRow<T> | NgTableLoadingRow {
    const layout = this.groupLayout();
    if (!layout) {
      return this.blockCache.rowAt(index) ?? new NgTableLoadingRow(index);
    }
    const item = layout.itemAt(index);
    if (item?.kind === 'group') {
      return item.header;
    }
    return (item ? this.blockCache.rowAt(item.serverIndex) : undefined) ?? new NgTableLoadingRow(index);
  }

  /** Lignes chargées parmi les positions `[start, end)` (sans les en-têtes de groupe ni les lignes d'attente). */
  loadedRows(start: number, end: number): T[] {
    const layout = this.groupLayout();
    if (!layout) {
      return this.blockCache.loadedRows(start, end);
    }
    const rows = layout.serverRange(start, end);
    return rows ? this.blockCache.loadedRows(rows.start, rows.end) : [];
  }

  /** Position d'une ligne chargée du modèle par blocs dans la tranche rendue, ou `undefined`. */
  blockRowIndex(row: unknown): number | undefined {
    const range = this.table.viewport.virtualRange();
    if (!range) {
      return undefined;
    }
    for (let index = range.start; index < range.end; index++) {
      if (this.itemAt(index) === row) {
        return index;
      }
    }
    return undefined;
  }

  /** Ligne d'attente d'un bloc en échec plutôt qu'en chargement. */
  isFailedLoadingRow(row: NgTableLoadingRow): boolean {
    this.blockVersion();
    const item = this.groupLayout()?.itemAt(row.index);
    const serverIndex = item?.kind === 'row' ? item.serverIndex : row.index;
    return this.blockCache.blockState(Math.floor(serverIndex / this.blockCache.blockSize)) === 'failed';
  }

  /**
   * Un groupe vient d'être replié ou déplié : les lignes du serveur changent de rang, le cache repart de zéro sans
   * quitter l'endroit affiché. Le nombre de lignes attendu se déduit des résumés en main, en attendant ceux que
   * la prochaine réponse apportera (seulement s'il manque les sous-groupes d'un groupe déplié).
   */
  onGroupsToggled(summariesNeeded: boolean): void {
    this.resetBlocks(true);
    const layout = this.groupLayout();
    if (layout) {
      this.blockCache.totalCount = layout.rowCount;
      if (!summariesNeeded) {
        this.summariesAskedFor = this.blockCache.generation; // ceux qu'on a suffisent
      }
    }
    this.blockVersion.update((version) => version + 1);
  }

  /** Hauteur des lignes d'attente : celle, mesurée, des lignes de données. */
  loadingRowHeight(): number {
    return this.table.viewport.rowHeight();
  }

  /** Voir `NgTableComponent.refreshRemoteDatasource`. */
  refreshRemoteDatasource(): void {
    this.resetBlocks(true);
  }

  /** Voir `NgTableComponent.remoteRowCount`. */
  remoteRowCount(): number | null {
    this.blockVersion();
    return this.blockCache.totalCount;
  }

  resetBlocks(keepPosition: boolean): void {
    this.abortBlockRequests();
    this.listEpoch.update((epoch) => epoch + 1);
    this.blockCache.purge(keepPosition);
    this.blocksInFlight = 0;
    if (!keepPosition) {
      this.groupSummaries.set(null); // tri, filtres ou niveaux ont changé : les comptes en main ne valent plus
      const wrap = this.table.tableWrapElement()?.nativeElement;
      if (wrap) {
        wrap.scrollTop = 0;
      }
      this.table.viewport.jumpToScrollTop(0);
    }
    this.blockVersion.update((version) => version + 1);
  }

  /** Demande les blocs manquants de la zone rendue, sans dépasser le nombre de requêtes simultanées. */
  private loadVisibleBlocks(range: VirtualRange): void {
    const datasource = this.table.remoteDatasource();
    if (!datasource) {
      return;
    }
    const size = this.blockCache.blockSize;
    const prefetch = Math.max(0, Math.floor(this.table.prefetchBlocks()));
    if (range.start !== this.lastBlockRangeStart) {
      this.blockScrollDirection = range.start > this.lastBlockRangeStart ? 1 : -1;
      this.lastBlockRangeStart = range.start;
    }
    // Demandes parties pour une zone quittée depuis : signalées comme inutiles. La place n'est rendue qu'à la
    // réponse (ou au rejet d'une requête réellement annulée), pour ne jamais dépasser le nombre de requêtes simultanées.
    // Regroupement : la zone affichée compte des en-têtes de groupe, que le serveur ne connaît pas. On demande les
    // lignes du serveur qu'elle couvre. Sans résumés encore (première demande), les deux numérotations coïncident.
    const grouped = this.table.grouping.groupColumns().length > 0;
    const layout = this.groupLayout();
    const summariesWanted = grouped && this.summariesAskedFor !== this.blockCache.generation;
    // Rien que des en-têtes à l'écran : le premier bloc suffit à rapporter les résumés s'ils manquent.
    const rows = layout ? (layout.serverRange(range.start, range.end) ?? (summariesWanted ? {start: 0, end: 1} : null)) : range;
    if (!rows) {
      return;
    }
    for (const blockIndex of this.blockCache.staleLoadingBlocks(rows.start, rows.end, prefetch + 1)) {
      this.blockRequests.get(blockIndex)?.controller.abort();
    }
    const visible = this.blockCache.missingBlocks(rows.start, rows.end);
    // D'avance, seulement quand toute la zone affichée est servie ou demandée.
    const ahead = prefetch > 0 ? this.blockCache.prefetchBlocks(rows.start, rows.end, this.blockScrollDirection, prefetch) : [];
    for (const blockIndex of [...visible, ...ahead]) {
      if (this.blocksInFlight >= Math.max(1, this.table.maxConcurrentBlockRequests())) {
        return; // la suite partira quand une réponse libérera une place
      }
      const generation = this.blockCache.generation;
      const controller = new AbortController();
      // Les résumés de groupes ne dépendent pas du bloc : une seule demande par génération du cache les rapporte.
      const asksSummaries = grouped && this.summariesAskedFor !== generation;
      if (asksSummaries) {
        this.summariesAskedFor = generation;
      }
      const request: NgTableBlockRequest<T> = {
        ...this.table.query.buildRemoteQuery(blockIndex, size),
        afterRow: blockIndex > 0 ? this.blockCache.rowAt(blockIndex * size - 1) : undefined,
        beforeRow: this.blockCache.rowAt((blockIndex + 1) * size),
        page: {index: blockIndex, size},
        ...(grouped ? {groupSummariesNeeded: asksSummaries} : {}),
        startRow: blockIndex * size,
        endRow: (blockIndex + 1) * size,
        signal: controller.signal,
      };
      this.blockCache.markLoading(blockIndex);
      this.blockRequests.set(blockIndex, {controller, generation});
      this.blocksInFlight++;
      const settled = (apply: () => boolean) => {
        if (this.blockRequests.get(blockIndex)?.controller === controller) {
          this.blockRequests.delete(blockIndex);
        }
        this.onBlockSettled(generation, apply);
      };
      this.blockResponse(datasource.getRows(request), controller.signal).then(
        (response) =>
          settled(() => {
            const applied = this.blockCache.resolve(generation, blockIndex, response.rows, response.totalCount);
            if (applied && grouped && response.groupSummaries !== undefined) {
              this.groupSummaries.set(response.groupSummaries);
            }
            if (applied && asksSummaries && !response.groupSummaries && !this.groupSummaries() && !this.warnedNoSummaries && isDevMode()) {
              this.warnedNoSummaries = true;
              console.warn(
                'ng-table : regroupement avec [remoteDatasource], mais getRows() n’a pas renvoyé `groupSummaries` pour la demande ' +
                  'qui portait `groupSummariesNeeded: true`. Sans ces résumés, la table ne peut pas placer les en-têtes de groupe : ' +
                  'les lignes s’affichent triées par groupe, sans en-tête.',
              );
            }
            return applied;
          }),
        (error: unknown) =>
          settled(() => {
            if (asksSummaries && this.summariesAskedFor === generation) {
              this.summariesAskedFor = -1; // la demande qui devait les rapporter n'a pas abouti : la suivante les redemande
            }
            if (controller.signal.aborted) {
              // Annulée par la table : ni erreur ni bloc en échec, il sera redemandé s'il redevient utile.
              this.blockCache.forget(generation, blockIndex);
              return true;
            }
            this.blockCache.reject(generation, blockIndex);
            this.table.remoteBlockError.emit({request, error});
            return true;
          }),
      );
    }
  }

  /** Réponse d'un bloc en promesse ; un Observable est désabonné (requête HTTP annulée) quand `signal` est levé. */
  private blockResponse(result: Promise<NgTableBlockResult<T>> | Observable<NgTableBlockResult<T>>, signal: AbortSignal): Promise<NgTableBlockResult<T>> {
    if (result instanceof Promise) {
      return result;
    }
    return new Promise((resolve, reject) => {
      const subscription = result.pipe(take(1)).subscribe({
        next: resolve,
        error: reject,
        complete: () => reject(new Error('ng-table : getRows s’est terminé sans réponse.')),
      });
      signal.addEventListener('abort', () => {
        subscription.unsubscribe();
        reject(new Error('ng-table : demande de bloc annulée.'));
      });
    });
  }

  /** Signale aux demandes en cours qu'elles ne servent plus (purge du cache). */
  private abortBlockRequests(): void {
    for (const {controller} of this.blockRequests.values()) {
      controller.abort();
    }
    this.blockRequests.clear();
  }

  private onBlockSettled(generation: number, apply: () => boolean): void {
    if (generation !== this.blockCache.generation) {
      return; // réponse d'une requête périmée (tri, filtres... ont changé entre-temps)
    }
    this.blocksInFlight = Math.max(0, this.blocksInFlight - 1);
    if (apply()) {
      this.blockVersion.update((version) => version + 1);
    }
  }

  /** Repart d'un cache vide quand la source distante ou ses réglages changent. */
  resetOnDatasourceChange(): void {
    // Modèle par blocs : nouvelle source ou nouveaux réglages de cache → on repart de zéro.
    effect(() => {
      this.table.remoteDatasource();
      const size = Math.max(1, this.table.cacheBlockSize());
      const maxBlocks = Math.max(1, this.table.maxBlocksInCache());
      untracked(() => {
        this.abortBlockRequests();
        this.groupSummaries.set(null);
        this.summariesAskedFor = -1;
        this.listEpoch.update((epoch) => epoch + 1);
        this.blockCache = new BlockCache<T>(size, maxBlocks);
        this.blocksInFlight = 0;
        this.blockVersion.update((version) => version + 1);
      });
    });
  }

  /** Demande les blocs que la zone rendue découvre. */
  loadBlocksOnScroll(): void {
    // Modèle par blocs : à chaque déplacement de la zone rendue ou arrivée d'un bloc,
    // on demande les blocs manquants de la zone.
    effect(() => {
      const range = this.table.viewport.virtualRange();
      this.blockVersion();
      if (!this.blockMode() || !range) {
        return;
      }
      untracked(() => this.loadVisibleBlocks(range));
    });
  }
}
