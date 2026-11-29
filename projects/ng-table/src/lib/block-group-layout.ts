/**
 * Regroupement dans le modèle serveur par blocs (`[remoteDatasource]`), en fonctions pures.
 *
 * Deux numérotations cohabitent. Le serveur numérote ses LIGNES : celles des groupes dépliés, dans l'ordre, sans
 * en-tête (ce sont elles que les blocs chargent). La table numérote ce qu'elle AFFICHE : les mêmes lignes, avec un
 * en-tête avant chaque groupe et chaque sous-groupe, replié ou non. La disposition calculée ici fait le lien entre
 * les deux, à partir des résumés de groupes du serveur (qui donnent le nombre de lignes de chaque groupe).
 */
import type {NgTableColumn} from './ng-table.models';
import {GROUP_PATH_SEPARATOR, NgTableGroupRow, openGroupHeaders, RemoteGroupSummaryLike, RowGroup} from './row-grouping';

/** Ce qui est affiché à une position : un en-tête de groupe, ou la ligne du serveur de rang `serverIndex`. */
export type BlockGroupItem<T> = {kind: 'group'; header: NgTableGroupRow<T>} | {kind: 'row'; serverIndex: number};

export interface BlockGroupLayout<T> {
  /** Nombre d'éléments affichés : en-têtes de groupe et lignes des groupes dépliés. */
  readonly count: number;
  /** Nombre de lignes des groupes dépliés : ce que le serveur pagine. */
  readonly rowCount: number;
  /** Élément affiché à la position `index`, ou `null` hors de la liste. */
  itemAt(index: number): BlockGroupItem<T> | null;
  /** Lignes du serveur `[start, end)` que couvrent les positions affichées `[start, end)` ; `null` s'il n'y en a aucune. */
  serverRange(start: number, end: number): {start: number; end: number} | null;
  /** Position affichée de la ligne du serveur de rang `serverIndex`. */
  displayIndexOf(serverIndex: number): number;
  /**
   * En-têtes « ouverts » juste avant la position `start` : celui du groupe qui contient cet élément et ceux de ses
   * groupes parents, du niveau le plus haut au plus profond, quand ils sont avant `start`. Ce sont eux qu'on garde
   * collés en haut de la zone quand leur ligne est sortie de la tranche rendue.
   */
  openHeaders(start: number): NgTableGroupRow<T>[];
}

/** Un en-tête de groupe, suivi de ses lignes s'il est déplié et au dernier niveau. */
interface Segment<T> {
  /** Position affichée de l'en-tête. */
  readonly index: number;
  /** Niveau du groupe (0 : premier niveau). */
  readonly depth: number;
  readonly header: NgTableGroupRow<T>;
  /** Rang, côté serveur, de la première ligne qui suit l'en-tête. */
  readonly serverStart: number;
  /** Nombre de lignes qui suivent l'en-tête (0 : groupe replié, ou groupe qui ne porte que des sous-groupes). */
  readonly rows: number;
}

/**
 * Disposition des groupes d'un modèle par blocs. `summaries` : l'arbre ordonné des groupes renvoyé par le serveur
 * (voir `NgTableGroupSummary`) ; `columns` : les colonnes de regroupement, niveau par niveau ; `collapsedKeys` : les
 * clés complètes (chemins) des groupes repliés.
 */
export function buildBlockGroupLayout<T>(
  summaries: readonly RemoteGroupSummaryLike[],
  columns: readonly NgTableColumn<T>[],
  collapsedKeys: ReadonlySet<string>,
): BlockGroupLayout<T> {
  const segments: Segment<T>[] = [];
  let display = 0;
  let server = 0;
  const visit = (list: readonly RemoteGroupSummaryLike[], parentKey: string | null, depth: number) => {
    for (const summary of list) {
      const key = parentKey === null ? summary.key : parentKey + GROUP_PATH_SEPARATOR + summary.key;
      const collapsed = collapsedKeys.has(key);
      const group: RowGroup<T> = {key, rawKey: summary.key, depth, column: columns[depth], value: summary.key, rows: []};
      const nested = !collapsed && !!summary.children?.length;
      const rows = collapsed || nested ? 0 : Math.max(0, summary.count ?? 0);
      segments.push({index: display, depth, header: new NgTableGroupRow(group, collapsed), serverStart: server, rows});
      display += 1 + rows;
      server += rows;
      if (nested) {
        visit(summary.children!, key, depth + 1);
      }
    }
  };
  visit(summaries, null, 0);
  const count = display;
  const rowCount = server;

  /** Dernier segment dont la valeur lue par `read` est inférieure ou égale à `value` (recherche dichotomique). */
  const segmentAt = (value: number, read: (segment: Segment<T>) => number): number => {
    let low = 0;
    let high = segments.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >>> 1;
      if (read(segments[mid]) <= value) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    return low;
  };
  const byDisplay = (segment: Segment<T>) => segment.index;

  return {
    count,
    rowCount,
    itemAt(index) {
      if (index < 0 || index >= count || segments.length === 0) {
        return null;
      }
      const segment = segments[segmentAt(index, byDisplay)];
      const offset = index - segment.index;
      return offset === 0 ? {kind: 'group', header: segment.header} : {kind: 'row', serverIndex: segment.serverStart + offset - 1};
    },
    serverRange(start, end) {
      const from = Math.max(0, start);
      const to = Math.min(end, count);
      if (to <= from || segments.length === 0) {
        return null;
      }
      // Première ligne du serveur à partir de `from`, et première ligne du serveur à partir de `to` : entre deux
      // positions affichées, les lignes du serveur se suivent sans trou.
      const firstServerFrom = (position: number): number => {
        if (position >= count) {
          return rowCount;
        }
        const segment = segments[segmentAt(position, byDisplay)];
        const offset = position - segment.index;
        return offset === 0 ? segment.serverStart : segment.serverStart + offset - 1;
      };
      const range = {start: firstServerFrom(from), end: firstServerFrom(to)};
      return range.end > range.start ? range : null;
    },
    displayIndexOf(serverIndex) {
      if (segments.length === 0) {
        return serverIndex;
      }
      // Le segment qui porte cette ligne : le dernier dont la première ligne est à ce rang ou avant, et qui a des lignes.
      let index = segmentAt(serverIndex, (segment) => segment.serverStart);
      while (index > 0 && segments[index].rows === 0) {
        index--;
      }
      const segment = segments[index];
      return segment.index + 1 + Math.max(0, serverIndex - segment.serverStart);
    },
    openHeaders(start) {
      return openGroupHeaders(segments, start).map((position) => segments[segmentAt(position, byDisplay)].header);
    },
  };
}
