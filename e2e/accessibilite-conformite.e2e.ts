import AxeBuilder from '@axe-core/playwright';
import {expect, Page, test} from '@playwright/test';

// Conformité WCAG 2.2 AA : les critères que les autres fichiers `accessibilite-*.e2e.ts` ne couvrent pas.
// Chaque test cite son critère. La table des critères et de leurs tests est dans ACCESSIBILITE.md.

const PAGES = ['simple', 'nouveautes', 'avance', 'expert', 'live', 'analyse', 'theme'] as const;
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** Ce qui appartient à la bibliothèque : la table et ses panneaux flottants (menus, bulles), posés hors d'elle. */
const LIB = 'ng-table, ng-table-pivot, ng-table-chart, ng-table-filter-builder, [class*="ngt-"]';

async function open(page: Page, route: string, options: {scheme?: 'light' | 'dark'} = {}): Promise<void> {
  await page.emulateMedia({reducedMotion: 'reduce', colorScheme: options.scheme ?? 'light'});
  await page.addInitScript(() => localStorage.setItem('ngt-demo-lang', 'fr'));
  await page.goto(`/#/${route}`);
  await page.locator('ng-table').first().waitFor();
  await page.locator('tr.cdk-row:not(.spacer-row)').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

async function expectNoViolations(page: Page, rules?: string[]): Promise<void> {
  const builder = rules ? new AxeBuilder({page}).withRules(rules) : new AxeBuilder({page}).withTags(TAGS);
  const {violations} = await builder.analyze();
  const summary = violations.map((violation) => `${violation.id} (${violation.impact}) ×${violation.nodes.length} — ${violation.help}\n    ${violation.nodes.slice(0, 4).map((node) => node.target.join(' ')).join('\n    ')}`);
  expect(summary, summary.join('\n')).toEqual([]);
}

// ---------------------------------------------------------------------------------------------------------------
// Parcours complet à la touche Tab : pas de piège, focus toujours visible, jamais caché.
// ---------------------------------------------------------------------------------------------------------------

interface Stop {
  /** Balise, classes et nom : de quoi retrouver l'élément. */
  readonly what: string;
  /** Numéro propre à l'élément : deux boutons au même nom restent deux arrêts distincts. */
  readonly id: number;
  readonly inLib: boolean;
  /** Un contour ou une ombre marque le focus, sur l'élément ou sur son enveloppe. */
  readonly indicator: boolean;
  /** Un autre élément recouvre entièrement l'élément qui a le focus. */
  readonly hidden: boolean;
}

function readStop(lib: string): Stop | null {
  const element = document.activeElement as HTMLElement | null;
  if (!element || element === document.body) {
    return null;
  }
  const marked = (node: HTMLElement) => {
    const style = getComputedStyle(node);
    return (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== 'none';
  };
  let indicator = marked(element);
  // Un champ dans une enveloppe : c'est l'enveloppe qui porte le contour (`:focus-within`).
  for (let node = element.parentElement, depth = 0; !indicator && node && depth < 3; node = node.parentElement, depth++) {
    indicator = node.matches(':focus-within') && marked(node) && node.querySelectorAll('input, select, textarea, button').length <= 3;
  }
  const box = element.getBoundingClientRect();
  // Recouvert : aucun des cinq points sondés (centre et quatre coins rentrés) n'appartient à l'élément.
  const points = [
    [box.left + box.width / 2, box.top + box.height / 2],
    [box.left + 3, box.top + 3],
    [box.right - 3, box.top + 3],
    [box.left + 3, box.bottom - 3],
    [box.right - 3, box.bottom - 3],
  ];
  const seen = points.some(([x, y]) => {
    const top = document.elementFromPoint(x, y);
    return !!top && (top === element || element.contains(top) || top.contains(element));
  });
  const ids = ((window as unknown as {__stops?: WeakMap<Element, number>}).__stops ??= new WeakMap<Element, number>());
  const counter = window as unknown as {__stopCount?: number};
  if (!ids.has(element)) {
    ids.set(element, (counter.__stopCount = (counter.__stopCount ?? 0) + 1));
  }
  const over = document.elementFromPoint(points[0][0], points[0][1]) as HTMLElement | null;
  const cover = seen || !over ? '' : ` sous ${over.tagName.toLowerCase()}.${over.className.toString().trim().split(/\s+/).slice(0, 2).join('.')}`;
  const name = (element.getAttribute('aria-label') || element.textContent || '').trim().slice(0, 40);
  return {
    id: ids.get(element)!,
    what: `${element.tagName.toLowerCase()}.${element.className.toString().trim().split(/\s+/).slice(0, 2).join('.')} « ${name} »${cover}`,
    inLib: !!element.closest(lib),
    indicator,
    hidden: box.width > 0 && box.height > 0 && !seen,
  };
}

for (const route of PAGES) {
  test(`Tab d’un bout à l’autre de ${route} : pas de piège, focus visible et jamais recouvert (2.1.2, 2.4.7, 2.4.11)`, async ({page}) => {
    test.setTimeout(120_000);
    await open(page, route);
    await page.locator('body').click({position: {x: 2, y: 2}});
    const stops: Stop[] = [];
    let wrapped = false;
    for (let step = 0; step < 600; step++) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(readStop, LIB);
      if (!stop) {
        wrapped = true; // le focus est ressorti de la page : le parcours est complet
        break;
      }
      if (stops.length > 3 && stop.id === stops[0].id) {
        wrapped = true;
        break;
      }
      stops.push(stop);
    }
    expect(wrapped, `le focus ne ressort jamais : dernier arrêt ${stops.at(-1)?.what}`).toBe(true);
    const repeats = stops.filter((stop, i) => i > 0 && stop.id === stops[i - 1].id && stop.id === stops[i - 2]?.id);
    expect(repeats.map((stop) => stop.what), 'un même élément garde le focus trois fois de suite').toEqual([]);
    const inLib = stops.filter((stop) => stop.inLib);
    expect(inLib.length, 'la table est atteinte au clavier').toBeGreaterThan(0);
    expect([...new Set(inLib.filter((stop) => !stop.indicator).map((stop) => stop.what))], 'sans marque de focus').toEqual([]);
    expect([...new Set(inLib.filter((stop) => stop.hidden).map((stop) => stop.what))], 'focus recouvert').toEqual([]);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Zoom et petits écrans.
// ---------------------------------------------------------------------------------------------------------------

/** Éléments de la table qui dépassent de la fenêtre sans qu'un conteneur défilant les porte. */
function overflowing(): string[] {
  const out: string[] = [];
  const scrolls = (node: Element | null): boolean => {
    for (; node && node !== document.body; node = node.parentElement) {
      const overflow = getComputedStyle(node).overflowX;
      if (overflow === 'auto' || overflow === 'scroll' || overflow === 'hidden' || overflow === 'clip') {
        return true;
      }
    }
    return false;
  };
  for (const element of document.querySelectorAll<HTMLElement>('ng-table *')) {
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0 || getComputedStyle(element).visibility === 'hidden') {
      continue;
    }
    if ((box.right > innerWidth + 1 || box.left < -1) && !scrolls(element.parentElement)) {
      out.push(`${element.tagName.toLowerCase()}.${element.className.toString().split(' ')[0]} (${Math.round(box.left)} → ${Math.round(box.right)})`);
    }
  }
  return [...new Set(out)].slice(0, 12);
}

for (const [width, height, why] of [
  [640, 512, 'zoom 200 % d’un écran de 1280 px (1.4.4)'],
  [320, 256, 'zoom 400 %, 320 px de large (1.4.10)'],
] as const) {
  for (const route of PAGES) {
    test(`${why} : ${route} ne défile pas en largeur, rien ne sort de l’écran`, async ({page}) => {
      await page.setViewportSize({width, height});
      await open(page, route);
      // Un tableau de données peut défiler dans son propre cadre (exception du critère) ; la page, non.
      const page_ = await page.evaluate(() => ({scroll: document.scrollingElement!.scrollWidth, inner: innerWidth}));
      expect(page_.scroll, 'la page défile en largeur').toBeLessThanOrEqual(page_.inner + 1);
      expect(await page.evaluate(overflowing), 'éléments de la table hors de l’écran').toEqual([]);
      await expectNoViolations(page);
    });
  }
}

test.describe('espacement du texte imposé par l’utilisateur (1.4.12)', () => {
  /** Textes de commande coupés : le contenu dépasse d'une boîte qui le masque, sans points de suspension ni bulle. */
  function clipped(): string[] {
    const out: string[] = [];
    const controls = 'ng-table button, ng-table label, ng-table .ngt-status-bar__item, ng-table .active-filter-chip, ng-table .ngt-group-chip, ng-table .ngt-detail-panel__title, ng-table .ngt-detail-panel__position, .ngt-menu-panel button, .ngt-menu-panel label';
    for (const element of document.querySelectorAll<HTMLElement>(controls)) {
      const style = getComputedStyle(element);
      if (element.offsetWidth === 0 || !(element.textContent ?? '').trim() || style.overflow === 'visible') {
        continue;
      }
      const tall = element.scrollHeight > element.clientHeight + 2;
      const wide = element.scrollWidth > element.clientWidth + 2 && style.textOverflow !== 'ellipsis';
      if (tall || wide) {
        out.push(`${element.tagName.toLowerCase()}.${element.className.toString().split(' ')[0]} « ${(element.textContent ?? '').trim().slice(0, 30)} »${tall ? ' hauteur' : ''}${wide ? ' largeur' : ''}`);
      }
    }
    return [...new Set(out)].slice(0, 12);
  }

  for (const route of ['simple', 'avance', 'nouveautes'] as const) {
    test(`${route} : aucun texte de commande n’est coupé`, async ({page}) => {
      await open(page, route);
      await page.addStyleTag({content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }'});
      await page.waitForTimeout(300);
      expect(await page.evaluate(clipped)).toEqual([]);
      // Les menus s'ouvrent encore et leur contenu n'est pas coupé non plus.
      await page.getByRole('button', {name: /colonnes/i}).first().click();
      await expect(page.locator('.ngt-menu-panel').first()).toBeVisible();
      expect(await page.evaluate(clipped)).toEqual([]);
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------
// Cibles, noms, mouvement.
// ---------------------------------------------------------------------------------------------------------------

for (const route of PAGES) {
  test(`cibles d’au moins 24 × 24 px et nom visible repris dans le nom accessible : ${route} (2.5.8, 2.5.3)`, async ({page}) => {
    await open(page, route);
    await expectNoViolations(page, ['target-size', 'label-content-name-mismatch']);
  });
}

test('animations réduites à la demande : tri, menu et panneau s’affichent sans mouvement (2.3.3)', async ({page}) => {
  await open(page, 'avance');
  const moving = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => {
          const timing = animation.effect?.getComputedTiming();
          const target = (animation.effect as KeyframeEffect | null)?.target;
          // Un indicateur de chargement qui tourne dit « en cours » : il reste. Tout le reste doit être immédiat.
          return !!timing && Number(timing.duration) > 80 && !!target?.closest('ng-table, [class*="ngt-"]') && !target.closest('[role="status"], .ngt-spinner');
        })
        .map((animation) => {
          const target = (animation.effect as KeyframeEffect).target as HTMLElement;
          return `${target.tagName.toLowerCase()}.${target.className.toString().split(' ')[0]}`;
        }),
    );
  await page.locator('th.cdk-column-reference .header-button').click();
  expect(await moving(), 'après un tri').toEqual([]);
  await page.getByRole('button', {name: /colonnes/i}).first().click();
  await expect(page.locator('.ngt-menu-panel').first()).toBeVisible();
  expect(await moving(), 'menu ouvert').toEqual([]);
  await page.keyboard.press('Escape');
  await page.locator('.ngt-side-panel-toggle').click();
  expect(await moving(), 'panneau latéral ouvert').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// Audit axe des états que les autres fichiers n'ouvrent pas.
// ---------------------------------------------------------------------------------------------------------------

test.describe('axe sur les états ouverts (4.1.2, 1.3.1, 1.4.3)', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`panneau de détail ouvert, puis agrandi (${scheme})`, async ({page}) => {
      await open(page, 'nouveautes', {scheme});
      const table = page.locator('ng-table').first();
      await table.locator('button.ngt-detail-toggle').first().click();
      await expect(table.locator('.ngt-detail-panel')).toBeVisible();
      await expectNoViolations(page);
      await table.locator('.ngt-detail-panel__button--maximize').click();
      await expectNoViolations(page);
    });

    test(`mode cartes sur écran étroit (${scheme})`, async ({page}) => {
      await page.setViewportSize({width: 390, height: 800});
      await open(page, 'nouveautes', {scheme});
      await expect(page.locator('.ng-table.ngt-cards').first()).toBeVisible();
      await expectNoViolations(page);
    });

    test(`aucun résultat : l’état vide (${scheme})`, async ({page}) => {
      await open(page, 'simple', {scheme});
      await page.locator('.global-search__input').fill('zzzzzzzz');
      await expect(page.locator('tr.data-row')).toHaveCount(0);
      await expectNoViolations(page);
    });

    test(`menu contextuel, menu de filtre et panneau latéral ouverts (${scheme})`, async ({page}) => {
      await open(page, 'avance', {scheme});
      const cell = page.locator('tr.data-row:not([data-ngt-pin])').nth(1).locator('td.cdk-column-reference');
      await cell.click();
      await page.keyboard.press('Shift+F10');
      await expect(page.locator('.ngt-menu-panel')).toBeVisible();
      await expectNoViolations(page);
      await page.keyboard.press('Escape');
      await page.locator('.ngt-side-panel-toggle').click();
      await expect(page.locator('.ngt-side-panel')).toBeVisible();
      await expectNoViolations(page);
      for (const tab of await page.getByRole('tab').all()) {
        await tab.click();
        await expectNoViolations(page);
      }
    });

    test(`liste regroupée, poignées de ligne inactives (${scheme})`, async ({page}) => {
      await open(page, 'avance?av.g=statut', {scheme});
      await expect(page.locator('.ngt-row-handle--blocked').first()).toBeVisible();
      await expectNoViolations(page);
    });

    test(`cellule en cours de saisie (${scheme})`, async ({page}) => {
      await open(page, 'avance', {scheme});
      const cell = page.locator('tr.data-row:not([data-ngt-pin])').nth(1).locator('td.cdk-column-client');
      await cell.dblclick();
      const field = cell.locator('input, select').first();
      await expect(field).toBeVisible();
      // La cellule (un `gridcell`, donc une commande pour axe) est recouverte par son champ de saisie : axe la juge
      // trop petite alors que c'est le champ, plein cadre, que l'on vise. On écarte ce seul constat, pas la règle.
      const {violations} = await new AxeBuilder({page}).withTags(TAGS).analyze();
      const real = violations.flatMap((violation) => violation.nodes.filter((node) => !(violation.id === 'target-size' && node.html.startsWith('<td'))).map((node) => `${violation.id} — ${node.target.join(' ')}`));
      expect(real).toEqual([]);
      expect(await field.evaluate((input) => !!(input.getAttribute('aria-label') || input.getAttribute('aria-labelledby'))), 'le champ de saisie a un nom').toBe(true);
    });
  }

  test('menu de filtre ouvert', async ({page}) => {
    await open(page, 'simple');
    await page.locator('th.cdk-column-reference .filter-button').click();
    await expect(page.locator('.ngt-filter-menu-panel input').first()).toBeVisible();
    await expectNoViolations(page);
  });
});
