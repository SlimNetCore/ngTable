import {describe, expect, it} from 'vitest';
import {compressedScrollTop, compressedTrueTop, computeCompressedLayout, computeVariableLayout, HeightIndex, isScrollCompressed, mostCommonHeight, variableScrollTop} from './row-heights';
import {computeVirtualLayout} from './virtual-window';

const random = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

describe('row-heights', () => {
  describe('HeightIndex', () => {
    it('sans mesure : toutes les lignes ont la hauteur estimée', () => {
      const heights = new HeightIndex(100, 48);
      expect(heights.hasDeviations).toBe(false);
      expect(heights.offsetOf(0)).toBe(0);
      expect(heights.offsetOf(10)).toBe(480);
      expect(heights.total).toBe(4800);
      expect(heights.indexAt(0)).toBe(0);
      expect(heights.indexAt(479)).toBe(9);
      expect(heights.indexAt(480)).toBe(10);
      expect(heights.indexAt(999_999)).toBe(99);
    });

    it('une ligne plus haute décale toutes les suivantes', () => {
      const heights = new HeightIndex(100, 48);
      expect(heights.set(3, 248)).toBe(true); // détail déplié : 200 px de plus
      expect(heights.hasDeviations).toBe(true);
      expect(heights.heightOf(3)).toBe(248);
      expect(heights.offsetOf(3)).toBe(144);
      expect(heights.offsetOf(4)).toBe(144 + 248);
      expect(heights.total).toBe(5000);
      expect(heights.indexAt(144)).toBe(3);
      expect(heights.indexAt(144 + 247)).toBe(3);
      expect(heights.indexAt(144 + 248)).toBe(4);
    });

    it('même mesure : rien ne change ; retour à l’estimation : l’écart est retiré', () => {
      const heights = new HeightIndex(10, 48);
      heights.set(2, 100);
      expect(heights.set(2, 100.3)).toBe(false);
      expect(heights.set(2, 48)).toBe(true);
      expect(heights.hasDeviations).toBe(false);
      expect(heights.total).toBe(480);
      expect(heights.set(5, 48.4), 'écart sous le demi-pixel : ignoré').toBe(false);
      expect(heights.set(99, 60), 'hors de la liste').toBe(false);
      expect(heights.set(1, 0), 'hauteur nulle (ligne masquée) : ignorée').toBe(false);
    });

    it('mêmes réponses qu’une addition ligne par ligne, sur 3 000 mesures aléatoires', () => {
      const next = random(9);
      const count = 500;
      const heights = new HeightIndex(count, 40);
      const plain = new Array<number>(count).fill(40);
      for (let round = 0; round < 3000; round++) {
        const index = Math.floor(next() * count);
        const height = next() < 0.3 ? 40 : 20 + Math.floor(next() * 300);
        heights.set(index, height);
        plain[index] = height;
        if (round % 50 === 0) {
          const at = Math.floor(next() * (count + 1));
          const expected = plain.slice(0, at).reduce((sum, value) => sum + value, 0);
          expect(heights.offsetOf(at)).toBeCloseTo(expected, 6);
          const offset = next() * heights.total;
          let line = 0;
          let top = 0;
          while (line < count - 1 && top + plain[line] <= offset) {
            top += plain[line++];
          }
          expect(heights.indexAt(offset), `distance ${offset}`).toBe(line);
        }
      }
    });
  });

  describe('computeVariableLayout', () => {
    it('sans écart : exactement le calcul des lignes uniformes', () => {
      const heights = new HeightIndex(10_000, 48);
      for (const scrollTop of [0, 100, 4800, 123_456, 479_000, 9_999_999]) {
        expect(computeVariableLayout(heights, scrollTop, 480)).toEqual(computeVirtualLayout(10_000, scrollTop, 480, 48));
      }
    });

    it('une ligne haute au-dessus : la tranche rendue suit la position réelle', () => {
      const heights = new HeightIndex(1000, 48);
      heights.set(5, 48 + 480); // un détail de 480 px sous la ligne 5
      // 100 lignes de 48 px plus 480 px de détail au-dessus : la ligne 100 commence à 5 280 px.
      const layout = computeVariableLayout(heights, 5280, 480, 2);
      expect(layout.start).toBe(98);
      expect(layout.end).toBe(100 + 10 + 1 + 2); // 480 / 48 = 10 lignes visibles, celle qui affleure, et la marge
      expect(layout.top).toBe(heights.offsetOf(98));
      expect(layout.top + (heights.offsetOf(layout.end) - heights.offsetOf(layout.start)) + layout.bottom).toBe(heights.total);
    });

    it('dans une ligne très haute : elle reste rendue', () => {
      const heights = new HeightIndex(100, 48);
      heights.set(10, 2000);
      const layout = computeVariableLayout(heights, 480 + 900, 480, 0);
      expect(layout.start).toBe(10);
      expect(layout.end).toBe(11);
    });

    it('la ligne visée est toujours dans la tranche, et les espacements recomposent la hauteur totale (2 000 tirages)', () => {
      const next = random(4);
      const heights = new HeightIndex(2000, 36);
      for (let i = 0; i < 300; i++) {
        heights.set(Math.floor(next() * 2000), 36 + Math.floor(next() * 400));
      }
      for (let round = 0; round < 2000; round++) {
        const scrollTop = next() * (heights.total - 600);
        const layout = computeVariableLayout(heights, scrollTop, 600);
        const first = heights.indexAt(scrollTop);
        const last = heights.indexAt(scrollTop + 600);
        expect(layout.start).toBeLessThanOrEqual(first);
        expect(layout.end).toBeGreaterThan(last);
        const rendered = heights.offsetOf(layout.end) - heights.offsetOf(layout.start);
        expect(layout.top + rendered + layout.bottom).toBeCloseTo(heights.total, 6);
      }
    });

    it('défilement au-delà de la fin : la dernière page est rendue', () => {
      const heights = new HeightIndex(50, 48);
      heights.set(0, 300);
      const layout = computeVariableLayout(heights, 999_999, 480);
      expect(layout.end).toBe(50);
      expect(layout.bottom).toBe(0);
    });

    it('liste trop longue pour le navigateur : retour au calcul uniforme (barre comprimée)', () => {
      const heights = new HeightIndex(1_000_000, 48);
      heights.set(10, 500);
      expect(computeVariableLayout(heights, 7_000_000, 800)).toEqual(computeVirtualLayout(1_000_000, 7_000_000, 800, 48));
      expect(variableScrollTop(heights, 500)).toBeNull();
    });
  });

  it('variableScrollTop : position réelle de la ligne visée, ou null quand le calcul uniforme suffit', () => {
    const heights = new HeightIndex(100, 48);
    expect(variableScrollTop(heights, 20)).toBeNull();
    heights.set(5, 248);
    expect(variableScrollTop(heights, 20)).toBe(20 * 48 + 200);
    expect(variableScrollTop(heights, 5000)).toBe(heights.offsetOf(99));
  });

  it('mostCommonHeight : la hauteur la plus fréquente, au demi-pixel près', () => {
    expect(mostCommonHeight([48, 48, 248, 48.2, 96])).toBe(48);
    expect(mostCommonHeight([36.5, 36.4, 36.6])).toBe(36.5);
    expect(mostCommonHeight([100, 48]), 'égalité : la plus petite').toBe(48);
    expect(mostCommonHeight([])).toBe(0);
  });

  describe('barre comprimée : distance réelle et position de la barre', () => {
    // 1 000 000 de lignes de 48 px : 48 000 000 px de liste pour 15 000 000 px de barre.
    const MAX = 15_000_000;
    const viewport = 400;
    const million = () => new HeightIndex(1_000_000, 48);

    it('une liste n’est comprimée qu’au-delà de la hauteur maximale', () => {
      expect(isScrollCompressed(new HeightIndex(1000, 48))).toBe(false);
      expect(isScrollCompressed(million())).toBe(true);
      // Sous le seuil par le nombre de lignes, au-dessus par les détails dépliés.
      const nearly = new HeightIndex(312_000, 48);
      expect(isScrollCompressed(nearly)).toBe(false);
      for (let i = 0; i < 100; i++) {
        nearly.set(i, 5000);
      }
      expect(isScrollCompressed(nearly)).toBe(true);
    });

    it('la tranche suit la distance réelle ; les espacements la placent sous la position de la barre', () => {
      const heights = million();
      // Ligne 500 000 en haut de la zone : 24 000 000 px réels, barre à mi-course.
      const trueTop = 500_000 * 48;
      const scrollTop = compressedScrollTop(heights, trueTop, viewport);
      expect(scrollTop).toBeCloseTo(((MAX - viewport) * trueTop) / (48_000_000 - viewport), 3);
      const layout = computeCompressedLayout(heights, trueTop, scrollTop, viewport);
      expect(layout.start).toBeLessThanOrEqual(500_000);
      expect(layout.end).toBeGreaterThan(500_000 + viewport / 48);
      // La ligne 500 000 tombe exactement en haut de la zone : espacement + lignes rendues au-dessus = position de la barre.
      expect(layout.top + (500_000 - layout.start) * 48).toBeCloseTo(scrollTop, 3);
      expect(layout.top + (layout.end - layout.start) * 48 + layout.bottom).toBeCloseTo(MAX, 3);
    });

    it('pixel pour pixel : 100 px de plus des deux côtés déplacent le contenu de 100 px, pas de 320', () => {
      const heights = million();
      const trueTop = 500_000 * 48;
      const scrollTop = compressedScrollTop(heights, trueTop, viewport);
      const before = computeCompressedLayout(heights, trueTop, scrollTop, viewport);
      const after = computeCompressedLayout(heights, trueTop + 100, scrollTop + 100, viewport);
      // Position à l'écran de la ligne 500 000 : espacement + lignes au-dessus d'elle, moins la position de la barre.
      const onScreen = (layout: typeof before, top: number) => layout.top + (500_000 - layout.start) * 48 - top;
      expect(onScreen(before, scrollTop)).toBeCloseTo(0, 3);
      expect(onScreen(after, scrollTop + 100)).toBeCloseTo(-100, 3);
    });

    it('un détail déplié se parcourt en entier : la ligne reste en haut de la zone tant qu’on n’a pas défilé sa hauteur', () => {
      const heights = million();
      heights.set(500_000, 48 + 830); // ligne et sa fiche
      const top = heights.offsetOf(500_000);
      const scrollTop = compressedScrollTop(heights, top, viewport);
      for (const moved of [0, 200, 400, 800]) {
        const layout = computeCompressedLayout(heights, top + moved, scrollTop + moved, viewport);
        const rowTopOnScreen = layout.top + (heights.offsetOf(500_000) - heights.offsetOf(layout.start)) - (scrollTop + moved);
        expect(rowTopOnScreen, `après ${moved} px`).toBeCloseTo(-moved, 3);
        expect(layout.start).toBeLessThanOrEqual(500_000);
        expect(layout.end).toBeGreaterThan(500_000);
      }
      // Au-delà de sa hauteur, la ligne suivante arrive en haut.
      const next = computeCompressedLayout(heights, top + 878, scrollTop + 878, viewport);
      expect(next.top + (heights.offsetOf(500_001) - heights.offsetOf(next.start)) - (scrollTop + 878)).toBeCloseTo(0, 3);
    });

    it('les deux bouts de la barre sont les deux bouts de la liste', () => {
      const heights = million();
      expect(compressedTrueTop(heights, 0, viewport)).toBe(0);
      expect(compressedTrueTop(heights, MAX - viewport, viewport)).toBe(48_000_000 - viewport);
      expect(compressedScrollTop(heights, 48_000_000 - viewport, viewport)).toBe(MAX - viewport);
      const end = computeCompressedLayout(heights, 48_000_000 - viewport, MAX - viewport, viewport);
      expect(end.end).toBe(1_000_000);
      expect(end.bottom).toBeCloseTo(0, 3);
      // Position réelle au-delà de la fin (liste qui vient de rétrécir) : ramenée à la dernière zone.
      expect(computeCompressedLayout(heights, 99_000_000, MAX - viewport, viewport).end).toBe(1_000_000);
    });
  });
});
