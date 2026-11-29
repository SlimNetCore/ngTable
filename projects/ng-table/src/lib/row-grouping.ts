/**
 * Regroupement de lignes et agrégats (mode local), en fonctions pures : constitution
 * des groupes, découpage en pages (un groupe replié compte pour une ligne), et calcul
 * des agrégats par colonne.
 */
import type {NgTableAggregate, NgTableColumn} from './ng-table.models';
import {toIsoDay} from './filter-matching';
import {compareSortValues, getSortValue, numericValue} from './row-pipeline';

/** Séparateur des clés d'un groupe imbriqué : la clé d'un sous-groupe est celle de son parent, ce séparateur, puis sa valeur. */
export const GROUP_PATH_SEPARATOR = '\u001f';

export interface RowGroup<T> {
  /** Clé stable du groupe (valeur de la colonne, en texte ; chemin complet pour un sous-groupe). */
  key: string;
  /** Valeur du groupe seule, sans les groupes parents (égale à key au premier niveau). */
  rawKey?: string;
  /** Niveau d'imbrication : 0 pour le premier niveau de regroupement. */
  depth?: number;
  /** Colonne de regroupement de ce niveau. */
  column?: NgTableColumn<T>;
  /** Sous-groupes (niveau suivant) ; absents sur le dernier niveau, qui porte les lignes. */
  children?: RowGroup<T>[];
  /** Valeur de regroupement (valeur de la cellule). */
  value: unknown;
  /** Toutes les lignes du groupe (après filtres), pour le compte et les agrégats. */
  rows: T[];
}

/**
 * Élément « en-tête de groupe » inséré dans la source de données de la table, entre
 * les lignes. Classe (et non simple objet) pour que `instanceof` le distingue sans
 * ambiguïté des lignes de l'application.
 */
export class NgTableGroupRow<T> {
  constructor(
    readonly group: RowGroup<T>,
    readonly collapsed: boolean,
  ) {}

  /** Niveau d'imbrication de l'en-tête (0 : premier niveau). */
  get depth(): number {
    return this.group.depth ?? 0;
  }
}

/** Unité de pagination : une ligne d'un groupe déplié, ou un groupe replié entier. */
export type GroupedUnit<T> =
  | { kind: 'row'; row: T; group: RowGroup<T>; path: RowGroup<T>[] }
  | { kind: 'collapsed'; group: RowGroup<T>; path: RowGroup<T>[] };

/** Clé de regroupement d'une valeur : jour ISO pour une date, texte sinon, `''` si vide. */
export function groupKeyOf(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  return value instanceof Date ? toIsoDay(value) : `${value}`;
}

/**
 * Regroupe les lignes (déjà filtrées et triées) par la valeur de `column`. Les groupes
 * sont triés par leur valeur (décroissant si `descending`), le groupe « vide » en
 * dernier ; dans un groupe, les lignes gardent leur ordre d'entrée (donc le tri courant).
 */
export function buildGroups<T>(rows: T[], column: NgTableColumn<T>, descending: boolean, collator: Intl.Collator): RowGroup<T>[] {
  const byKey = new Map<string, RowGroup<T>>();
  for (const row of rows) {
    const value = column.valueAccessor(row);
    const key = groupKeyOf(value);
    let group = byKey.get(key);
    if (!group) {
      group = {key, rawKey: key, value, rows: [], depth: 0, column};
      byKey.set(key, group);
    }
    group.rows.push(row);
  }
  const factor = descending ? -1 : 1;
  return [...byKey.values()].sort((left, right) => {
    if ((left.key === '') !== (right.key === '')) {
      return left.key === '' ? 1 : -1;
    }
    return compareSortValues(getSortValue(left.rows[0], column), getSortValue(right.rows[0], column), collator) * factor;
  });
}

/**
 * Mode `remote` : groupes formés par les lignes CONSÉCUTIVES de même valeur, dans
 * l'ordre reçu. Le serveur trie d'abord par la colonne de regroupement ; un groupe
 * coupé entre deux pages apparaît ainsi sur chacune.
 */
export function buildConsecutiveGroups<T>(rows: T[], column: NgTableColumn<T>): RowGroup<T>[] {
  const groups: RowGroup<T>[] = [];
  let current: RowGroup<T> | null = null;
  for (const row of rows) {
    const value = column.valueAccessor(row);
    const key = groupKeyOf(value);
    if (!current || current.key !== key) {
      current = {key, value, rows: []};
      groups.push(current);
    }
    current.rows.push(row);
  }
  return groups;
}

/**
 * Mode `remote`, plusieurs niveaux : arbre des groupes formés par les lignes CONSÉCUTIVES de mêmes valeurs, dans
 * l'ordre reçu (le serveur trie par les colonnes de regroupement, dans l'ordre des niveaux). Mêmes clés que
 * `buildGroupTree` : celle d'un sous-groupe est le chemin complet depuis le premier niveau.
 */
export function buildConsecutiveGroupTree<T>(rows: T[], columns: readonly NgTableColumn<T>[]): RowGroup<T>[] {
  const roots: RowGroup<T>[] = [];
  let chain: RowGroup<T>[] = [];
  for (const row of rows) {
    const values = columns.map((column) => column.valueAccessor(row));
    const keys = values.map(groupKeyOf);
    let kept = 0;
    while (kept < chain.length && chain[kept].rawKey === keys[kept]) {
      kept++;
    }
    chain = chain.slice(0, kept);
    for (let depth = kept; depth < columns.length; depth++) {
      const parent = chain[depth - 1];
      const group: RowGroup<T> = {
        key: parent ? parent.key + GROUP_PATH_SEPARATOR + keys[depth] : keys[depth],
        rawKey: keys[depth],
        depth,
        column: columns[depth],
        value: values[depth],
        rows: [],
        ...(depth + 1 < columns.length ? {children: []} : {}),
      };
      (parent ? parent.children! : roots).push(group);
      chain.push(group);
    }
    for (const group of chain) {
      group.rows.push(row);
    }
  }
  return roots;
}

/**
 * Regroupe sur plusieurs niveaux : le premier niveau comme `buildGroups`, puis chaque groupe est lui-même regroupé par la
 * colonne suivante (croissant). Les lignes d'un groupe gardent l'ordre d'entrée ; chaque groupe porte toutes ses lignes
 * (descendantes comprises) pour le compte et les agrégats, et ses sous-groupes dans `children`.
 */
export function buildGroupTree<T>(rows: T[], columns: readonly NgTableColumn<T>[], descending: boolean, collator: Intl.Collator): RowGroup<T>[] {
  const build = (items: T[], depth: number, parent: RowGroup<T> | null): RowGroup<T>[] => {
    const groups = buildGroups(items, columns[depth], depth === 0 ? descending : false, collator);
    for (const group of groups) {
      group.depth = depth;
      if (parent) {
        group.rawKey = group.key;
        group.key = parent.key + GROUP_PATH_SEPARATOR + group.key;
      }
      if (depth + 1 < columns.length) {
        group.children = build(group.rows, depth + 1, group);
      }
    }
    return groups;
  };
  return columns.length === 0 ? [] : build(rows, 0, null);
}

/** Tous les groupes de l'arbre, de tous les niveaux. */
export function flattenGroups<T>(groups: readonly RowGroup<T>[]): RowGroup<T>[] {
  const all: RowGroup<T>[] = [];
  const visit = (group: RowGroup<T>) => {
    all.push(group);
    group.children?.forEach(visit);
  };
  groups.forEach(visit);
  return all;
}

/** Unités paginables : les lignes des groupes dépliés (feuilles), et une unité par groupe replié, quel que soit son niveau. */
export function groupedUnits<T>(groups: RowGroup<T>[], collapsedKeys: ReadonlySet<string>): GroupedUnit<T>[] {
  const units: GroupedUnit<T>[] = [];
  const walk = (group: RowGroup<T>, ancestors: RowGroup<T>[]) => {
    const path = [...ancestors, group];
    if (collapsedKeys.has(group.key)) {
      units.push({kind: 'collapsed', group, path});
    } else if (group.children) {
      for (const child of group.children) {
        walk(child, path);
      }
    } else {
      for (const row of group.rows) {
        units.push({kind: 'row', row, group, path});
      }
    }
  };
  for (const group of groups) {
    walk(group, []);
  }
  return units;
}

/**
 * Source de données de la table pour une page d'unités : un en-tête avant la première
 * ligne de chaque groupe présent sur la page (y compris un groupe commencé à la page
 * précédente, et ses parents), et l'en-tête seul pour un groupe replié.
 */
export function withGroupHeaders<T>(units: GroupedUnit<T>[]): (T | NgTableGroupRow<T>)[] {
  const items: (T | NgTableGroupRow<T>)[] = [];
  let current: RowGroup<T>[] = [];
  for (const unit of units) {
    let common = 0;
    while (common < current.length && common < unit.path.length && current[common] === unit.path[common]) {
      common++;
    }
    const last = unit.path.length - 1;
    for (let level = common; level <= last; level++) {
      items.push(new NgTableGroupRow(unit.path[level], unit.kind === 'collapsed' && level === last));
    }
    if (unit.kind === 'collapsed') {
      current = unit.path.slice(0, -1);
      continue;
    }
    current = unit.path;
    items.push(unit.row);
  }
  return items;
}
/** Agrégat d'une colonne sur des lignes ; `null` si la colonne n'en déclare pas ou s'il n'y a rien à agréger. */
export function computeAggregate<T>(column: NgTableColumn<T>, rows: readonly T[]): unknown {
  const aggregate: NgTableAggregate<T> | undefined = column.aggregate;
  if (!aggregate) {
    return null;
  }
  if (typeof aggregate === 'function') {
    return aggregate(rows);
  }
  if (aggregate === 'count') {
    return rows.length;
  }
  const numbers: number[] = [];
  for (const row of rows) {
    const raw = column.valueAccessor(row);
    const value = numericValue(raw);
    if (value !== null) {
      numbers.push(value);
    }
  }
  if (numbers.length === 0) {
    return null;
  }
  switch (aggregate) {
    case 'sum':
      return numbers.reduce((total, value) => total + value, 0);
    case 'avg':
      return numbers.reduce((total, value) => total + value, 0) / numbers.length;
    case 'min':
      return numbers.reduce((min, value) => Math.min(min, value));
    case 'max':
      return numbers.reduce((max, value) => Math.max(max, value));
  }
}

/** Résumé serveur d'un groupe, réduit à ce que le placement utilise. */
export interface RemoteGroupSummaryLike {
  /** Valeur du groupe à son niveau (pas le chemin). */
  key: string;
  count?: number;
  /** Sous-groupes (niveau suivant), dans l'ordre ; absents sur le dernier niveau et sous un groupe replié. */
  children?: readonly RemoteGroupSummaryLike[] | null;
}

/** Résumés serveur de tous les niveaux, par clé complète (chemin depuis le premier niveau). */
export function remoteSummariesByPath<S extends RemoteGroupSummaryLike>(summaries: readonly S[]): Map<string, S> {
  const byPath = new Map<string, S>();
  const visit = (list: readonly S[], parentKey: string | null) => {
    for (const summary of list) {
      const key = parentKey === null ? summary.key : parentKey + GROUP_PATH_SEPARATOR + summary.key;
      byPath.set(key, summary);
      if (summary.children?.length) {
        visit(summary.children as readonly S[], key);
      }
    }
  };
  visit(summaries, null);
  return byPath;
}

/**
 * Mode `remote` : nombre de lignes que le serveur pagine, c'est-à-dire celles des groupes dépliés. Un groupe replié
 * ne compte pour rien, à quelque niveau qu'il soit ; un groupe déplié compte pour ses sous-groupes s'ils sont connus,
 * pour son propre compte sinon.
 */
export function remoteExpandedRowCount(summaries: readonly RemoteGroupSummaryLike[], collapsedKeys: ReadonlySet<string>): number {
  const around = collapsedAncestors(collapsedKeys);
  const count = (list: readonly RemoteGroupSummaryLike[], parentKey: string | null): number => {
    let total = 0;
    for (const summary of list) {
      // Sans rien de replié, le compte d'un groupe suffit : inutile de composer sa clé ni de le parcourir.
      if (collapsedKeys.size === 0 && summary.count !== undefined) {
        total += summary.count;
        continue;
      }
      const key = parentKey === null ? summary.key : parentKey + GROUP_PATH_SEPARATOR + summary.key;
      if (!collapsedKeys.has(key)) {
        total += mustDescend(summary, key, around) ? count(summary.children!, key) : (summary.count ?? 0);
      }
    }
    return total;
  };
  return count(summaries, null);
}

/**
 * Clés des groupes qui contiennent un groupe replié (ses parents, à tous les niveaux). Les autres groupes dépliés
 * comptent pour leur nombre de lignes, sans qu'on ait à parcourir leurs sous-groupes : avec des milliers de
 * sous-groupes et quelques groupes repliés, on ne visite que les chemins qui mènent à ces derniers.
 */
function collapsedAncestors(collapsedKeys: ReadonlySet<string>): Set<string> {
  const around = new Set<string>();
  for (const key of collapsedKeys) {
    for (let cut = key.indexOf(GROUP_PATH_SEPARATOR); cut !== -1; cut = key.indexOf(GROUP_PATH_SEPARATOR, cut + 1)) {
      around.add(key.slice(0, cut));
    }
  }
  return around;
}

/** Faut-il parcourir les sous-groupes de ce groupe déplié ? Seulement s'il en contient un replié, ou s'il n'a pas de compte. */
function mustDescend(summary: RemoteGroupSummaryLike, key: string, around: ReadonlySet<string>): boolean {
  return !!summary.children?.length && (summary.count === undefined || around.has(key));
}

/**
 * Mode `remote`, plusieurs niveaux : un groupe déplié dont on ne connaît pas les sous-groupes ? Le serveur ne détaille
 * pas un groupe replié ; quand on le déplie, il faut lui redemander les résumés. Dans tous les autres cas (changer de
 * page, replier, déplier un groupe déjà détaillé), ceux qu'on a suffisent.
 */
export function remoteSubgroupsMissing(summaries: readonly RemoteGroupSummaryLike[], collapsedKeys: ReadonlySet<string>, levelCount: number): boolean {
  const missing = (list: readonly RemoteGroupSummaryLike[], parentKey: string | null, depth: number): boolean =>
    depth < levelCount - 1 &&
    list.some((summary) => {
      const key = parentKey === null ? summary.key : parentKey + GROUP_PATH_SEPARATOR + summary.key;
      if (collapsedKeys.has(key)) {
        return false;
      }
      return summary.children?.length ? missing(summary.children, key, depth + 1) : (summary.count ?? 0) > 0;
    });
  return missing(summaries, null, 0);
}

/**
 * Mode `remote` avec groupes repliables : éléments d'une page renvoyée par le serveur, sur un ou plusieurs niveaux.
 *
 * Contrat : le serveur exclut de la pagination les lignes des groupes repliés (un groupe
 * replié n'occupe aucune ligne), et fournit l'arbre ORDONNÉ des groupes avec leur nombre de
 * lignes (les sous-groupes d'un groupe replié ne sont pas nécessaires). La position d'un groupe
 * replié dans la liste complète est donc connue : le nombre de lignes des groupes dépliés qui le
 * précèdent. Il est affiché sur la page qui contient cette position (la dernière page s'il est en
 * fin de liste), précédé des en-têtes de ses groupes parents s'ils ne sont pas déjà affichés.
 *
 * `pageStart` / `pageEnd` : bornes de la page en lignes (`pageEnd` = Infinity sans pagination).
 */
export function remoteGroupedPage<T>(
  rows: T[],
  columns: NgTableColumn<T> | readonly NgTableColumn<T>[],
  summaries: readonly RemoteGroupSummaryLike[],
  collapsedKeys: ReadonlySet<string>,
  pageStart: number,
  pageEnd: number,
): (T | NgTableGroupRow<T>)[] {
  const levels: readonly NgTableColumn<T>[] = Array.isArray(columns) ? columns : [columns as NgTableColumn<T>];
  const tree = buildConsecutiveGroupTree(rows, levels);
  // Un même groupe doit être le même objet pour les lignes et pour les groupes repliés : c'est ce qui évite de
  // répéter l'en-tête d'un parent commun.
  const known = new Map(flattenGroups(tree).map((group) => [group.key, group] as const));
  const groupFor = (key: string, rawKey: string, depth: number): RowGroup<T> => {
    let group = known.get(key);
    if (!group) {
      group = {key, rawKey, depth, column: levels[depth], value: rawKey, rows: []};
      known.set(key, group);
    }
    return group;
  };

  // Groupes repliés de cette page, avec l'index (dans la page) de la ligne qu'ils précèdent. Rien de replié : rien
  // à placer, on ne parcourt pas les résumés (un regroupement fin en compte des milliers).
  const placements: {index: number; path: RowGroup<T>[]}[] = [];
  if (collapsedKeys.size > 0) {
    const totalExpanded = remoteExpandedRowCount(summaries, collapsedKeys);
    const around = collapsedAncestors(collapsedKeys);
    let position = 0;
    const visit = (list: readonly RemoteGroupSummaryLike[], ancestors: RowGroup<T>[], parentKey: string | null) => {
      for (const summary of list) {
        if (position >= pageEnd && pageEnd < totalExpanded) {
          return; // au-delà de la page, et ce n'est pas la dernière : plus rien à placer
        }
        const key = parentKey === null ? summary.key : parentKey + GROUP_PATH_SEPARATOR + summary.key;
        if (collapsedKeys.has(key)) {
          if (position >= pageStart && (position < pageEnd || position === totalExpanded)) {
            placements.push({index: position - pageStart, path: [...ancestors, groupFor(key, summary.key, ancestors.length)]});
          }
        } else if (mustDescend(summary, key, around)) {
          visit(summary.children!, [...ancestors, groupFor(key, summary.key, ancestors.length)], key);
        } else {
          position += summary.count ?? 0;
        }
      }
    };
    visit(summaries, [], null);
  }

  const units: GroupedUnit<T>[] = [];
  let next = 0;
  const flushCollapsedBefore = (index: number) => {
    while (next < placements.length && placements[next].index <= index) {
      const path = placements[next++].path;
      units.push({kind: 'collapsed', group: path[path.length - 1], path});
    }
  };
  let rowIndex = 0;
  let leaf: RowGroup<T> | null = null;
  for (const unit of groupedUnits(tree, new Set<string>())) {
    if (unit.group !== leaf) {
      flushCollapsedBefore(rowIndex); // seulement entre deux groupes : un groupe n'est jamais coupé par un en-tête
      leaf = unit.group;
    }
    units.push(unit);
    rowIndex++;
  }
  flushCollapsedBefore(Number.POSITIVE_INFINITY);
  return withGroupHeaders(units);
}

/**
 * En-têtes de groupe « ouverts » juste avant la position `start` : celui du groupe auquel appartient l'élément
 * `start`, précédé de ses groupes parents (ses seuls parents quand cet élément est lui-même un en-tête). `headers` liste les en-têtes de la liste affichée (position et niveau),
 * dans l'ordre. Renvoie leurs positions, du niveau le plus haut au plus profond.
 *
 * Sert à garder l'en-tête du groupe courant à l'écran en défilement virtuel, alors que sa ligne est sortie de la
 * tranche rendue. Recherche dichotomique du dernier en-tête avant `start`, puis remontée vers les niveaux parents.
 */
export function openGroupHeaders(headers: readonly {index: number; depth: number}[], start: number): number[] {
  let low = 0;
  let high = headers.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (headers[mid].index < start) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  const chain: number[] = [];
  // L'élément `start` est lui-même un en-tête : seuls ses groupes parents sont ouverts au-dessus de lui. L'en-tête
  // d'un groupe voisin de même niveau (déplié ou replié) n'a pas à rester collé : il se superposerait à celui-ci.
  let wanted = low < headers.length && headers[low].index === start ? headers[low].depth : Number.POSITIVE_INFINITY;
  for (let i = low - 1; i >= 0 && wanted > 0; i--) {
    if (headers[i].depth < wanted) {
      chain.push(headers[i].index);
      wanted = headers[i].depth;
    }
  }
  return chain.reverse();
}
