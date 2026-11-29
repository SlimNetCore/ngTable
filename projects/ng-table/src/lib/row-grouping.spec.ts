import {describe, expect, it} from 'vitest';
import type {NgTableColumn} from './ng-table.models';
import {
  buildConsecutiveGroups,
  buildGroups,
  buildGroupTree,
  computeAggregate,
  flattenGroups,
  GROUP_PATH_SEPARATOR,
  groupedUnits,
  NgTableGroupRow,
  openGroupHeaders,
  remoteExpandedRowCount,
  remoteGroupedPage,
  remoteSubgroupsMissing,
  remoteSummariesByPath,
  withGroupHeaders,
} from './row-grouping';

interface Row {
  id: number;
  statut: string | null;
  montant: number | string;
}

const rows: Row[] = [
  {id: 1, statut: 'VALIDEE', montant: 300},
  {id: 2, statut: 'BROUILLON', montant: 100},
  {id: 3, statut: null, montant: 50},
  {id: 4, statut: 'VALIDEE', montant: '200'},
];
const statut: NgTableColumn<Row> = {id: 'statut', header: 'Statut', valueAccessor: (r) => r.statut};
const montant = (aggregate: NgTableColumn<Row>['aggregate']): NgTableColumn<Row> => ({
  id: 'montant',
  header: 'Montant',
  valueAccessor: (r) => r.montant,
  aggregate,
});
const collator = new Intl.Collator('fr', {numeric: true});

describe('row-grouping', () => {
  it('groupe par valeur, groupes triés, groupe vide en dernier, lignes dans leur ordre', () => {
    const groups = buildGroups(rows, statut, false, collator);
    expect(groups.map((g) => g.key)).toEqual(['BROUILLON', 'VALIDEE', '']);
    expect(groups[1].rows.map((r) => r.id)).toEqual([1, 4]);

    expect(buildGroups(rows, statut, true, collator).map((g) => g.key)).toEqual(['VALIDEE', 'BROUILLON', '']);
  });

  it('mode remote : groupes par lignes consécutives, dans l’ordre reçu', () => {
    const page: Row[] = [rows[0], rows[3], rows[1], rows[2]]; // VALIDEE, VALIDEE, BROUILLON, vide
    expect(buildConsecutiveGroups(page, statut).map((g) => `${g.key}:${g.rows.length}`)).toEqual(['VALIDEE:2', 'BROUILLON:1', ':1']);
  });

  it('un groupe replié compte pour une seule unité de pagination', () => {
    const groups = buildGroups(rows, statut, false, collator);
    const units = groupedUnits(groups, new Set(['VALIDEE']));
    expect(units.map((u) => (u.kind === 'row' ? u.row.id : `replié:${u.group.key}`))).toEqual([2, 'replié:VALIDEE', 3]);
  });

  it('intercale un en-tête avant chaque groupe présent sur la page, même commencé avant', () => {
    const groups = buildGroups(rows, statut, false, collator);
    const units = groupedUnits(groups, new Set());
    // Page commençant au milieu du groupe VALIDEE : [4 (VALIDEE), 3 (vide)]
    const items = withGroupHeaders(units.slice(2, 4));
    expect(items.map((item) => (item instanceof NgTableGroupRow ? `# ${item.group.key}` : item.id))).toEqual([
      '# VALIDEE',
      4,
      '# ',
      3,
    ]);
  });

  it('calcule les agrégats sur les valeurs numériques (texte numérique accepté)', () => {
    expect(computeAggregate(montant('sum'), rows)).toBe(650);
    expect(computeAggregate(montant('avg'), rows)).toBe(162.5);
    expect(computeAggregate(montant('min'), rows)).toBe(50);
    expect(computeAggregate(montant('max'), rows)).toBe(300);
    expect(computeAggregate(montant('count'), rows)).toBe(4);
    expect(computeAggregate(montant((list) => `${list.length} cmd`), rows)).toBe('4 cmd');
    expect(computeAggregate(montant(undefined), rows)).toBeNull();
    expect(computeAggregate(montant('sum'), [])).toBeNull();
  });

  describe('remoteGroupedPage (groupes repliés en mode serveur)', () => {
    // Groupes du serveur, dans l'ordre : A (3 lignes), B (2), C (4) ; B replié.
    const summaries = [{key: 'A', count: 3}, {key: 'B', count: 2}, {key: 'C', count: 4}];
    const r = (id: number, statut: string): Row => ({id, statut, montant: 1});
    const render = (items: (Row | NgTableGroupRow<Row>)[]) =>
      items.map((item) => (item instanceof NgTableGroupRow ? `${item.collapsed ? '▸' : '▾'}${item.group.key}` : item.id));

    it('place le groupe replié entre les lignes, là où il se trouve dans la liste complète', () => {
      // Sans pagination : A1 A2 A3 | B replié | C1..C4
      const rows = [r(1, 'A'), r(2, 'A'), r(3, 'A'), r(6, 'C'), r(7, 'C'), r(8, 'C'), r(9, 'C')];
      const items = remoteGroupedPage(rows, statut, summaries, new Set(['B']), 0, Infinity);
      expect(render(items)).toEqual(['▾A', 1, 2, 3, '▸B', '▾C', 6, 7, 8, 9]);
    });

    it('avec pagination, sur la page qui contient sa position (pas sur la précédente)', () => {
      // Pages de 3 lignes (B n'occupe aucune ligne) : page 1 = A1 A2 A3, page 2 = B replié, C1 C2 C3.
      const page1 = remoteGroupedPage([r(1, 'A'), r(2, 'A'), r(3, 'A')], statut, summaries, new Set(['B']), 0, 3);
      const page2 = remoteGroupedPage([r(6, 'C'), r(7, 'C'), r(8, 'C')], statut, summaries, new Set(['B']), 3, 6);
      expect(render(page1)).toEqual(['▾A', 1, 2, 3]);
      expect(render(page2)).toEqual(['▸B', '▾C', 6, 7, 8]);
    });

    it('un groupe replié en fin de liste s’affiche sur la dernière page ; tout replié tient sur la première', () => {
      const endCollapsed = remoteGroupedPage([r(9, 'C')], statut, [{key: 'C', count: 1}, {key: 'D', count: 5}], new Set(['D']), 0, 10);
      expect(render(endCollapsed)).toEqual(['▾C', 9, '▸D']);

      const allCollapsed = remoteGroupedPage([], statut, summaries, new Set(['A', 'B', 'C']), 0, 10);
      expect(render(allCollapsed)).toEqual(['▸A', '▸B', '▸C']);
    });
  });
});

describe('regroupement sur plusieurs niveaux', () => {
  interface Sale {
    id: number;
    zone: string;
    statut: string;
  }
  const sales: Sale[] = [
    {id: 1, zone: 'Sud', statut: 'B'},
    {id: 2, zone: 'Nord', statut: 'A'},
    {id: 3, zone: 'Nord', statut: 'B'},
    {id: 4, zone: 'Sud', statut: 'B'},
    {id: 5, zone: 'Nord', statut: 'A'},
  ];
  const zone: NgTableColumn<Sale> = {id: 'zone', header: 'Zone', valueAccessor: (r) => r.zone};
  const state: NgTableColumn<Sale> = {id: 'statut', header: 'Statut', valueAccessor: (r) => r.statut};
  const tree = () => buildGroupTree(sales, [zone, state], false, collator);
  const SEP = GROUP_PATH_SEPARATOR;

  it('construit l’arbre : clés en chemin, niveaux, lignes de chaque groupe et sous-groupes triés', () => {
    const groups = tree();
    expect(groups.map((g) => g.key)).toEqual(['Nord', 'Sud']);
    expect(groups[0].rows.map((r) => r.id)).toEqual([2, 3, 5]);
    expect(groups[0].children?.map((g) => g.key)).toEqual([`Nord${SEP}A`, `Nord${SEP}B`]);
    expect(groups[0].children?.map((g) => g.rawKey)).toEqual(['A', 'B']);
    expect(groups[0].children?.map((g) => g.depth)).toEqual([1, 1]);
    expect(groups[0].children?.[1].children).toBeUndefined();
    expect(flattenGroups(groups).map((g) => g.key)).toHaveLength(2 + 2 + 1);
  });

  it('un seul niveau donne les mêmes groupes que buildGroups', () => {
    expect(buildGroupTree(sales, [zone], true, collator).map((g) => g.key)).toEqual(buildGroups(sales, zone, true, collator).map((g) => g.key));
  });

  it('unités et en-têtes : un en-tête par niveau, chaque ligne sous son groupe feuille', () => {
    const items = withGroupHeaders(groupedUnits(tree(), new Set()));
    const label = (item: unknown) => (item instanceof NgTableGroupRow ? `${'>'.repeat(item.depth + 1)}${item.group.rawKey}${item.collapsed ? '*' : ''}` : (item as Sale).id);
    expect(items.map(label)).toEqual(['>Nord', '>>A', 2, 5, '>>B', 3, '>Sud', '>>B', 1, 4]);
  });

  it('replier un groupe parent le réduit à son en-tête ; replier un sous-groupe garde son parent déplié', () => {
    const groups = tree();
    const label = (item: unknown) => (item instanceof NgTableGroupRow ? `${'>'.repeat(item.depth + 1)}${item.group.rawKey}${item.collapsed ? '*' : ''}` : (item as Sale).id);
    expect(withGroupHeaders(groupedUnits(groups, new Set(['Nord']))).map(label)).toEqual(['>Nord*', '>Sud', '>>B', 1, 4]);
    expect(withGroupHeaders(groupedUnits(groups, new Set([`Nord${SEP}A`]))).map(label)).toEqual(['>Nord', '>>A*', '>>B', 3, '>Sud', '>>B', 1, 4]);
  });

  it('une page qui commence au milieu d’un groupe répète ses en-têtes parents', () => {
    const units = groupedUnits(tree(), new Set());
    const page = withGroupHeaders(units.slice(2)); // commence à la ligne 3 (Nord > B)
    expect(page.slice(0, 3).map((item) => (item instanceof NgTableGroupRow ? item.group.rawKey : (item as Sale).id))).toEqual(['Nord', 'B', 3]);
  });
});
describe('openGroupHeaders', () => {
  // Liste affichée : A(0) [a1(1) .. ] a2(5) .. B(10) b1(11) ..
  const headers = [
    {index: 0, depth: 0},
    {index: 1, depth: 1},
    {index: 5, depth: 1},
    {index: 10, depth: 0},
    {index: 11, depth: 1},
  ];

  it('en-tête du groupe en cours, précédé de ses parents', () => {
    expect(openGroupHeaders(headers, 3)).toEqual([0, 1]);
    expect(openGroupHeaders(headers, 8)).toEqual([0, 5]);
    expect(openGroupHeaders(headers, 20)).toEqual([10, 11]);
  });

  it('un en-tête situé à la position même n’est pas « avant » : il sera rendu dans la tranche', () => {
    expect(openGroupHeaders(headers, 0)).toEqual([]);
    expect(openGroupHeaders(headers, 1)).toEqual([0]);
    // À la position d'un en-tête, seuls ses parents restent collés : pas l'en-tête du groupe voisin, qui se
    // superposerait à lui.
    expect(openGroupHeaders(headers, 5)).toEqual([0]);
    expect(openGroupHeaders(headers, 10)).toEqual([]);
    expect(openGroupHeaders(headers, 11)).toEqual([10]);
  });

  it('un seul niveau, ou aucun groupe', () => {
    expect(openGroupHeaders([{index: 0, depth: 0}, {index: 40, depth: 0}], 30)).toEqual([0]);
    expect(openGroupHeaders([{index: 0, depth: 0}, {index: 40, depth: 0}], 90)).toEqual([40]);
    expect(openGroupHeaders([], 12)).toEqual([]);
  });

  describe('remoteGroupedPage sur plusieurs niveaux', () => {
    // Statut, puis montant. Arbre du serveur : A (5) = A/1 (3) + A/2 (2) ; B (4) = B/1 (4).
    const levels = [statut, montant(undefined)];
    const tree = [
      {key: 'A', count: 5, children: [{key: '1', count: 3}, {key: '2', count: 2}]},
      {key: 'B', count: 4, children: [{key: '1', count: 4}]},
    ];
    const r = (id: number, group: string, sub: number): Row => ({id, statut: group, montant: sub});
    const path = (...values: string[]) => values.join(GROUP_PATH_SEPARATOR);
    const render = (items: (Row | NgTableGroupRow<Row>)[]) =>
      items.map((item) => (item instanceof NgTableGroupRow ? `${'  '.repeat(item.depth)}${item.collapsed ? '▸' : '▾'}${item.group.rawKey}` : item.id));

    it('tout déplié : un en-tête par niveau, à chaque changement de valeur', () => {
      const rows = [r(1, 'A', 1), r(2, 'A', 1), r(3, 'A', 1), r(4, 'A', 2), r(5, 'A', 2), r(6, 'B', 1)];
      expect(render(remoteGroupedPage(rows, levels, tree, new Set(), 0, Infinity))).toEqual(['▾A', '  ▾1', 1, 2, 3, '  ▾2', 4, 5, '▾B', '  ▾1', 6]);
    });

    it('un sous-groupe replié garde sa place sous son parent, dont l’en-tête n’est pas répété', () => {
      // A/1 replié : le serveur ne renvoie que A/2 et B/1.
      const rows = [r(4, 'A', 2), r(5, 'A', 2), r(6, 'B', 1), r(7, 'B', 1), r(8, 'B', 1), r(9, 'B', 1)];
      const items = remoteGroupedPage(rows, levels, tree, new Set([path('A', '1')]), 0, Infinity);
      expect(render(items)).toEqual(['▾A', '  ▸1', '  ▾2', 4, 5, '▾B', '  ▾1', 6, 7, 8, 9]);
    });

    it('un groupe parent replié masque ses sous-groupes ; un sous-groupe replié sans ligne de son parent affiche le parent', () => {
      // A replié : le serveur n'envoie plus ses sous-groupes.
      const collapsedParent = [{key: 'A', count: 5}, tree[1]];
      expect(render(remoteGroupedPage([r(6, 'B', 1)], levels, collapsedParent, new Set(['A']), 0, Infinity))).toEqual(['▸A', '▾B', '  ▾1', 6]);
      // A/1 et A/2 repliés : aucune ligne de A, mais A reste déplié et montre ses deux sous-groupes.
      const both = new Set([path('A', '1'), path('A', '2')]);
      expect(render(remoteGroupedPage([r(6, 'B', 1)], levels, tree, both, 0, Infinity))).toEqual(['▾A', '  ▸1', '  ▸2', '▾B', '  ▾1', 6]);
    });

    it('avec pagination : le sous-groupe replié est sur la page qui contient sa position', () => {
      // A/2 replié : il reste A/1 (3 lignes) puis B/1 (4). Pages de 3 : page 1 = A/1 ; page 2 = A/2 replié, puis B/1.
      const collapsed = new Set([path('A', '2')]);
      const page1 = remoteGroupedPage([r(1, 'A', 1), r(2, 'A', 1), r(3, 'A', 1)], levels, tree, collapsed, 0, 3);
      const page2 = remoteGroupedPage([r(6, 'B', 1), r(7, 'B', 1), r(8, 'B', 1)], levels, tree, collapsed, 3, 6);
      expect(render(page1)).toEqual(['▾A', '  ▾1', 1, 2, 3]);
      expect(render(page2)).toEqual(['▾A', '  ▸2', '▾B', '  ▾1', 6, 7, 8]);
    });

    it('sous-groupes manquants : seulement sous un groupe déplié que le serveur n’a pas détaillé', () => {
      expect(remoteSubgroupsMissing(tree, new Set(), 2)).toBe(false);
      expect(remoteSubgroupsMissing([{key: 'A', count: 5}, tree[1]], new Set(['A']), 2)).toBe(false); // replié : rien à montrer
      expect(remoteSubgroupsMissing([{key: 'A', count: 5}, tree[1]], new Set(), 2)).toBe(true); // déplié sans ses sous-groupes
      expect(remoteSubgroupsMissing([{key: 'A', count: 5}], new Set(), 1)).toBe(false); // un seul niveau : jamais
      expect(remoteSubgroupsMissing([{key: 'A', count: 0}], new Set(), 2)).toBe(false); // groupe vide
    });

    it('compte les lignes paginées et retrouve un résumé par son chemin', () => {
      expect(remoteExpandedRowCount(tree, new Set())).toBe(9);
      expect(remoteExpandedRowCount(tree, new Set([path('A', '1')]))).toBe(6);
      expect(remoteExpandedRowCount(tree, new Set(['A']))).toBe(4);
      // Groupe tout juste déplié, sous-groupes pas encore reçus : son propre compte.
      expect(remoteExpandedRowCount([{key: 'A', count: 5}], new Set())).toBe(5);
      const byPath = remoteSummariesByPath(tree);
      expect([...byPath.keys()]).toEqual(['A', path('A', '1'), path('A', '2'), 'B', path('B', '1')]);
      expect(byPath.get(path('A', '2'))?.count).toBe(2);
    });
  });

  it('[perf] mode paginé, 60 000 groupes du serveur : une page se compose sans parcourir toutes les lignes', () => {
    const levels = [statut, montant(undefined), {id: 'id', header: 'Id', valueAccessor: (r: Row) => r.id} as NgTableColumn<Row>];
    const summaries = Array.from({length: 20}, (_, a) => ({
      key: `s${a}`,
      count: 30 * 100 * 17,
      children: Array.from({length: 30}, (_, b) => ({
        key: `${b}`,
        count: 100 * 17,
        children: Array.from({length: 100}, (_, c) => ({key: `${c}`, count: 17})),
      })),
    }));
    const page: Row[] = Array.from({length: 50}, (_, i) => ({id: Math.floor(i / 17), statut: 's0', montant: 0}));
    const collapsed = new Set(['s11']);
    const started = performance.now();
    let items = 0;
    for (let turn = 0; turn < 20; turn++) {
      items += remoteGroupedPage(page, levels, summaries, collapsed, 0, 50).length;
    }
    const each = (performance.now() - started) / 20;
    // Le builder Angular masque `console` : la mesure passe par la sortie du processus.
    (globalThis as {process?: {stdout?: {write(text: string): void}}}).process?.stdout?.write(`[perf] regroupement paginé, 60 620 groupes du serveur : page composée en ${each.toFixed(1)} ms
`);
    expect(items).toBeGreaterThan(0);
    expect(each).toBeLessThan(60);
  });
});
