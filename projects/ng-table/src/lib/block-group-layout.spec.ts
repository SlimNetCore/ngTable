import {describe, expect, it} from 'vitest';
import {buildBlockGroupLayout} from './block-group-layout';
import type {NgTableColumn} from './ng-table.models';
import {GROUP_PATH_SEPARATOR} from './row-grouping';

interface Row {
  statut: string;
  client: string;
}

const statut: NgTableColumn<Row> = {id: 'statut', header: 'Statut', valueAccessor: (r) => r.statut};
const client: NgTableColumn<Row> = {id: 'client', header: 'Client', valueAccessor: (r) => r.client};
const path = (...values: string[]) => values.join(GROUP_PATH_SEPARATOR);

/** La liste affichée, en clair : `▾A` un en-tête déplié, `▸A` replié, un nombre le rang d'une ligne du serveur. */
const render = (layout: ReturnType<typeof buildBlockGroupLayout<Row>>) =>
  Array.from({length: layout.count}, (_, index) => {
    const item = layout.itemAt(index)!;
    return item.kind === 'group' ? `${'  '.repeat(item.header.depth)}${item.header.collapsed ? '▸' : '▾'}${item.header.group.rawKey}` : item.serverIndex;
  });

describe('block-group-layout', () => {
  // Un niveau : A (3 lignes), B (2), C (4).
  const flat = [{key: 'A', count: 3}, {key: 'B', count: 2}, {key: 'C', count: 4}];
  // Deux niveaux : A (5) = A/x (3) + A/y (2) ; B (4) = B/x (4).
  const tree = [
    {key: 'A', count: 5, children: [{key: 'x', count: 3}, {key: 'y', count: 2}]},
    {key: 'B', count: 4, children: [{key: 'x', count: 4}]},
  ];

  it('un niveau : un en-tête avant chaque groupe, les lignes du serveur numérotées sans trou', () => {
    const layout = buildBlockGroupLayout([...flat], [statut], new Set());
    expect(render(layout)).toEqual(['▾A', 0, 1, 2, '▾B', 3, 4, '▾C', 5, 6, 7, 8]);
    expect(layout.count).toBe(12);
    expect(layout.rowCount).toBe(9);
    expect(layout.itemAt(12)).toBeNull();
    expect(layout.itemAt(-1)).toBeNull();
  });

  it('un groupe replié garde son en-tête et ne compte aucune ligne : les suivantes remontent', () => {
    const layout = buildBlockGroupLayout([...flat], [statut], new Set(['B']));
    expect(render(layout)).toEqual(['▾A', 0, 1, 2, '▸B', '▾C', 3, 4, 5, 6]);
    expect(layout.rowCount).toBe(7);
  });

  it('plusieurs niveaux : en-têtes imbriqués, sous-groupe ou groupe replié', () => {
    expect(render(buildBlockGroupLayout(tree, [statut, client], new Set()))).toEqual(['▾A', '  ▾x', 0, 1, 2, '  ▾y', 3, 4, '▾B', '  ▾x', 5, 6, 7, 8]);
    expect(render(buildBlockGroupLayout(tree, [statut, client], new Set([path('A', 'x')])))).toEqual(['▾A', '  ▸x', '  ▾y', 0, 1, '▾B', '  ▾x', 2, 3, 4, 5]);
    expect(render(buildBlockGroupLayout(tree, [statut, client], new Set(['A'])))).toEqual(['▸A', '▾B', '  ▾x', 0, 1, 2, 3]);
    // Groupe déplié dont les sous-groupes ne sont pas encore connus : ses lignes, sans sous-en-têtes.
    expect(render(buildBlockGroupLayout([{key: 'A', count: 2}], [statut, client], new Set()))).toEqual(['▾A', 0, 1]);
  });

  it('chaque en-tête porte sa clé complète, son niveau et sa colonne', () => {
    const layout = buildBlockGroupLayout(tree, [statut, client], new Set());
    const header = layout.itemAt(5);
    expect(header?.kind === 'group' && [header.header.group.key, header.header.depth, header.header.group.column?.id]).toEqual([path('A', 'y'), 1, 'client']);
  });

  it('lignes du serveur couvertes par une zone affichée', () => {
    const layout = buildBlockGroupLayout(tree, [statut, client], new Set());
    // Positions : 0 ▾A, 1 ▾x, 2-4 lignes 0-2, 5 ▾y, 6-7 lignes 3-4, 8 ▾B, 9 ▾x, 10-13 lignes 5-8.
    expect(layout.serverRange(0, 14)).toEqual({start: 0, end: 9});
    expect(layout.serverRange(0, 2)).toBeNull(); // deux en-têtes
    expect(layout.serverRange(3, 7)).toEqual({start: 1, end: 4});
    expect(layout.serverRange(5, 6)).toBeNull(); // un en-tête seul
    expect(layout.serverRange(7, 11)).toEqual({start: 4, end: 6});
    expect(layout.serverRange(12, 99)).toEqual({start: 7, end: 9});
    expect(layout.serverRange(4, 4)).toBeNull();
    // Tout replié : aucune ligne à demander.
    expect(buildBlockGroupLayout(tree, [statut, client], new Set(['A', 'B'])).serverRange(0, 2)).toBeNull();
  });

  it('position affichée d’une ligne du serveur, et retour', () => {
    const layout = buildBlockGroupLayout(tree, [statut, client], new Set([path('A', 'x')]));
    // ▾A, ▸x, ▾y, 0, 1, ▾B, ▾x, 2, 3, 4, 5
    for (let serverIndex = 0; serverIndex < layout.rowCount; serverIndex++) {
      const item = layout.itemAt(layout.displayIndexOf(serverIndex));
      expect(item).toEqual({kind: 'row', serverIndex});
    }
    expect(layout.displayIndexOf(0)).toBe(3);
    expect(layout.displayIndexOf(2)).toBe(7);
  });

  it('beaucoup de groupes : même résultat qu’un parcours naïf', () => {
    let seed = 7;
    const random = (max: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % max;
    const summaries = Array.from({length: 300}, (_, g) => ({
      key: `g${g}`,
      count: 0,
      children: Array.from({length: 1 + random(4)}, (_, c) => ({key: `c${c}`, count: random(6)})),
    }));
    const collapsed = new Set<string>();
    summaries.forEach((group) => {
      group.count = group.children.reduce((total, child) => total + child.count, 0);
      if (random(5) === 0) {
        collapsed.add(group.key);
      }
      for (const child of group.children) {
        if (random(4) === 0) {
          collapsed.add(path(group.key, child.key));
        }
      }
    });
    const expected: (string | number)[] = [];
    let server = 0;
    for (const group of summaries) {
      expected.push(group.key);
      if (collapsed.has(group.key)) {
        continue;
      }
      for (const child of group.children) {
        expected.push(path(group.key, child.key));
        for (let i = 0; !collapsed.has(path(group.key, child.key)) && i < child.count; i++) {
          expected.push(server++);
        }
      }
    }
    const layout = buildBlockGroupLayout(summaries, [statut, client], collapsed);
    expect(layout.count).toBe(expected.length);
    expect(layout.rowCount).toBe(server);
    const actual = Array.from({length: layout.count}, (_, index) => {
      const item = layout.itemAt(index)!;
      return item.kind === 'group' ? item.header.group.key : item.serverIndex;
    });
    expect(actual).toEqual(expected);
    // Toute zone : les lignes du serveur annoncées sont exactement celles qu'on y trouve.
    for (let trial = 0; trial < 200; trial++) {
      const start = random(layout.count);
      const end = start + random(40);
      const rows = expected.slice(start, end).filter((item): item is number => typeof item === 'number');
      expect(layout.serverRange(start, end)).toEqual(rows.length ? {start: rows[0], end: rows[rows.length - 1] + 1} : null);
    }
  });
});
