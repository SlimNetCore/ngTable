import {expect, Page, test} from '@playwright/test';

// Barre d'actions de sélection (page Avancé) : elle flotte au bas de la fenêtre tant que le bas de la table n'est pas à
// l'écran, puis se pose sous le paginateur, où elle ne couvre ni la dernière ligne ni la barre de défilement horizontale.

async function open(page: Page): Promise<void> {
  await page.setViewportSize({width: 1280, height: 800});
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.addInitScript(() => localStorage.setItem('ngt-demo-lang', 'fr'));
  await page.goto('/#/avance');
  await page.locator('tr.data-row').first().waitFor();
}

async function stickyHeader(page: Page, on: boolean): Promise<void> {
  const toggle = page.getByRole('switch', {name: /En-tête fixe/});
  if (((await toggle.getAttribute('aria-checked')) === 'true') !== on) {
    await toggle.click();
  }
}

async function selectRows(page: Page): Promise<void> {
  for (const index of [1, 2]) {
    await page.locator('tr.data-row:not([data-ngt-pin]) .selection-cell ng-table-checkbox').nth(index).click();
  }
  await expect(page.getByRole('toolbar')).toBeVisible();
}

const boxes = (page: Page) =>
  page.evaluate(() => {
    const of = (selector: string) => {
      const rect = document.querySelector(selector)!.getBoundingClientRect();
      return {top: rect.top, bottom: rect.bottom};
    };
    return {bar: of('.ngt-action-bar'), pager: of('ng-table ng-table-paginator'), zone: of('ng-table .table-wrap'), height: window.innerHeight};
  });

test('table plus haute que la fenêtre : la barre flotte au bas de la fenêtre, puis se pose sous le paginateur', async ({page}) => {
  await open(page);
  await stickyHeader(page, false);
  await selectRows(page);

  // Haut de la table à l'écran, paginateur hors de vue : la barre flotte sur les lignes, au bas de la fenêtre.
  await page.locator('ng-table .table-wrap').evaluate((el) => el.scrollIntoView({block: 'start'}));
  let at = await boxes(page);
  expect(at.pager.top, 'le paginateur est sous la fenêtre').toBeGreaterThan(at.height);
  expect(at.bar.bottom).toBeLessThanOrEqual(at.height);
  expect(at.bar.bottom, 'collée au bas de la fenêtre').toBeGreaterThan(at.height - 40);
  expect(at.bar.top, 'au-dessus des lignes').toBeLessThan(at.zone.bottom);

  // Bas de la table à l'écran : la barre est sous le paginateur, plus rien n'est couvert.
  await page.locator('ng-table ng-table-paginator').evaluate((el) => el.scrollIntoView({block: 'center'}));
  at = await boxes(page);
  expect(at.bar.top, 'sous le paginateur').toBeGreaterThanOrEqual(at.pager.bottom);
  expect(at.bar.top, 'sous la zone des lignes').toBeGreaterThan(at.zone.bottom);
});

test('table à défilement propre : la dernière ligne et la barre de défilement horizontale ne sont jamais sous la barre', async ({page}) => {
  await open(page);
  await stickyHeader(page, true);
  await selectRows(page);
  const zone = page.locator('ng-table .table-wrap');
  expect(await zone.evaluate((el) => el.scrollHeight > el.clientHeight), 'la zone a son propre défilement').toBe(true);

  await zone.evaluate((el) => (el.scrollTop = el.scrollHeight));
  // Bas de la table exactement au bas de la fenêtre, puis plus bas : dans les deux cas la barre reste sous le paginateur.
  for (const block of ['end', 'center'] as const) {
    await page.locator('ng-table section').first().evaluate((el, where) => el.scrollIntoView({block: where}), block);
    const at = await boxes(page);
    expect(at.bar.top, `sous le paginateur (${block})`).toBeGreaterThanOrEqual(at.pager.bottom);
    expect(at.bar.top, `sous la zone de défilement (${block})`).toBeGreaterThan(at.zone.bottom);
  }
});
