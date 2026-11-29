import {expect, Page, test} from '@playwright/test';

// Regroupement sur plusieurs niveaux en mode `remote` (page Expert, serveur simulé dans le navigateur) : la table
// envoie les niveaux et les chemins repliés, le « serveur » trie par niveau et renvoie les sous-groupes.

async function open(page: Page): Promise<void> {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.addInitScript(() => localStorage.setItem('ngt-demo-lang', 'fr'));
  await page.goto('/#/expert');
  await page.locator('tr.data-row').first().waitFor();
}

const groups = (page: Page) => page.locator('ng-table tr.group-row');
const describe = (page: Page) =>
  groups(page).evaluateAll((rows) =>
    rows.map((row) => `${row.getAttribute('aria-level')}${row.getAttribute('aria-expanded') === 'false' ? '▸' : '▾'}${row.querySelector('.group-name')!.textContent!.trim()}`),
  );
const countOf = async (row: ReturnType<Page['locator']>) => Number(/(\d[\d\s ]*) ligne/.exec((await row.locator('.group-count').textContent()) ?? '')![1].replace(/\D/g, ''));

test('deux niveaux côté serveur : sous-groupes avec leur compte, qui se replient sans replier leur parent', async ({page}) => {
  await open(page);
  await page.getByRole('switch', {name: /Regroupement/}).click();
  await expect(groups(page).first()).toContainText('Statut');
  await expect(groups(page).nth(1)).toContainText('Client');

  // Premier groupe, premier sous-groupe, puis des lignes.
  expect((await describe(page)).slice(0, 2)).toEqual(['1▾Statut :', '2▾Client :']);
  const parent = groups(page).first();
  const child = groups(page).nth(1);
  const parentCount = await countOf(parent);
  const childCount = await countOf(child);
  expect(childCount).toBeGreaterThan(0);
  expect(childCount, 'le sous-groupe compte une partie des lignes de son parent').toBeLessThan(parentCount);
  await expect(child.locator('td').filter({hasText: 'Σ'}).first(), 'la somme du sous-groupe vient du serveur').toBeVisible();

  // Replier le sous-groupe : il garde son en-tête et son compte, son parent reste déplié, le suivant remonte.
  const childLabel = (await child.locator('.group-value').textContent())!.trim();
  await child.click();
  await expect(groups(page).nth(1)).toHaveAttribute('aria-expanded', 'false');
  await expect(groups(page).nth(1).locator('.group-value')).toHaveText(childLabel);
  await expect(groups(page).first()).toHaveAttribute('aria-expanded', 'true');
  expect(await countOf(groups(page).nth(1))).toBe(childCount);
  await expect(groups(page).nth(2)).toHaveAttribute('aria-level', '2');
  await expect(page.locator('ng-table tr.data-row').first()).not.toContainText(childLabel);

  // Replier le parent : ses sous-groupes disparaissent, le groupe suivant du premier niveau suit.
  await groups(page).first().click();
  await expect(groups(page).first()).toHaveAttribute('aria-expanded', 'false');
  await expect(groups(page).nth(1)).toHaveAttribute('aria-level', '1');
  expect(await countOf(groups(page).first()), 'le compte du groupe replié reste celui de tout le groupe').toBe(parentCount);
});

test('trois niveaux, puis retour à un seul : les en-têtes suivent, la pagination aussi', async ({page}) => {
  await open(page);
  await page.getByRole('switch', {name: /Regroupement/}).click();
  await page.getByRole('radio', {name: 'Statut, client, puis date'}).click();
  await expect(groups(page).nth(2)).toHaveAttribute('aria-level', '3');
  expect((await describe(page)).slice(0, 3)).toEqual(['1▾Statut :', '2▾Client :', '3▾Date :']);

  // Page suivante : la page commence au milieu d'un groupe, dont les en-têtes des trois niveaux sont rappelés.
  await page.locator('.ngt-pager__buttons button').nth(2).click();
  await expect(page.locator('.ngt-pager__range')).not.toContainText(/^1 –/);
  expect((await describe(page)).slice(0, 3).map((label) => label[0])).toEqual(['1', '2', '3']);

  await page.getByRole('radio', {name: 'Statut', exact: true}).click();
  await expect(groups(page).first()).toHaveAttribute('aria-level', '1');
  await expect(page.locator('ng-table tr.group-row[aria-level="2"]')).toHaveCount(0);
});

test('menu « Grouper » : plusieurs colonnes se cochent, chacune devient un niveau dans l’ordre des clics', async ({page}) => {
  await open(page);
  await page.getByRole('switch', {name: /Regroupement/}).click();
  await expect(groups(page).nth(1)).toHaveAttribute('aria-level', '2');
  const button = page.locator('ng-table .list-actions button', {hasText: 'Grouper'});
  await expect(button).toContainText('Statut › Client');

  await button.click();
  const item = (name: string) => page.getByRole('menuitemcheckbox', {name: new RegExp(`^${name}`)});
  await expect(item('Statut')).toHaveAttribute('aria-checked', 'true');
  await item('Date').click(); // troisième niveau : le menu reste ouvert
  await expect(item('Date')).toHaveAccessibleName('Date niveau 3');
  await expect(groups(page).nth(2)).toHaveAttribute('aria-level', '3');
  await expect(button).toContainText('Statut › Client › Date');

  await item('Statut').click(); // retirer le premier niveau : les suivants remontent
  await expect(item('Client')).toHaveAccessibleName('Client niveau 1');
  expect((await describe(page)).slice(0, 2)).toEqual(['1▾Client :', '2▾Date :']);

  await page.getByRole('menuitemradio', {name: 'Aucun regroupement'}).click();
  await expect(groups(page)).toHaveCount(0);
});

test('défilement continu : en-têtes de groupe placés d’après les résumés du serveur, repli, dernière ligne atteignable', async ({page}) => {
  await open(page);
  await page.getByRole('radio', {name: /Défilement continu/}).click();
  await page.getByRole('switch', {name: /Regroupement/}).click();
  await expect(groups(page).first()).toContainText('Statut');
  expect((await describe(page)).slice(0, 2)).toEqual(['1▾Statut :', '2▾Client :']);

  const table = page.locator('ng-table table').first();
  const wrap = page.locator('ng-table .table-wrap').first();
  // 2 000 commandes côté serveur : le total à faire défiler compte aussi l'en-tête de colonnes et les en-têtes de groupe.
  const rowCount = async () => Number(await table.getAttribute('aria-rowcount'));
  const headers = (await rowCount()) - 2000 - 1;
  expect(headers).toBeGreaterThan(4);
  // En-têtes de groupe et lignes ont la même hauteur : la barre de défilement ne dérive pas.
  const heights = await page.locator('ng-table tbody tr.group-row, ng-table tbody tr.data-row').evaluateAll((rows) => [...new Set(rows.map((row) => Math.round(row.getBoundingClientRect().height)))]);
  expect(heights).toHaveLength(1);

  // Tout en bas : la dernière ligne du serveur est là, entière.
  await wrap.evaluate((element) => (element.scrollTop = element.scrollHeight));
  const last = page.locator('ng-table tr.data-row').last();
  await expect(page.locator('ng-table tr.loading-row')).toHaveCount(0);
  const [lastBox, wrapBox] = [await last.boundingBox(), await wrap.boundingBox()];
  expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(wrapBox!.y + wrapBox!.height + 2);

  // En-têtes collants : en bas de liste, ceux du dernier groupe et de son sous-groupe restent sous l'en-tête de
  // colonnes, l'un sous l'autre, avec leur libellé entier (il déborde de sa colonne sans être coupé).
  const stuck = page.locator('ng-table tr.group-row[data-ngt-group-extra]');
  await expect(stuck).toHaveCount(2);
  await wrap.evaluate((element) => element.scrollIntoView({block: 'start'})); // la table entière à l'écran, pour sonder ce qui est visible
  const head = await page.locator('ng-table thead th').first().boundingBox(); // la cellule colle, pas la section
  // Ce sont les cellules qui collent, pas la ligne : on mesure la cellule du libellé.
  const lead = (index: number) => stuck.nth(index).locator('td.group-cell--lead');
  const [parentBox, childBox] = [await lead(0).boundingBox(), await lead(1).boundingBox()];
  expect(Math.abs(parentBox!.y - (head!.y + head!.height))).toBeLessThanOrEqual(2);
  expect(Math.abs(childBox!.y - (parentBox!.y + parentBox!.height))).toBeLessThanOrEqual(2);
  const label = stuck.nth(0).locator('.group-count');
  const shown = await label.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return !!top && (top === element || element.contains(top));
  });
  expect(shown, 'le compte du groupe collé n’est pas recouvert par la cellule voisine').toBe(true);

  // Replier le premier sous-groupe : son en-tête reste, ses lignes sortent du total, le suivant remonte.
  await wrap.evaluate((element) => (element.scrollTop = 0));
  const child = groups(page).nth(1);
  const childCount = await countOf(child);
  const before = await rowCount();
  await child.click();
  await expect(groups(page).nth(1)).toHaveAttribute('aria-expanded', 'false');
  await expect(groups(page).nth(2)).toHaveAttribute('aria-level', '2');
  await expect.poll(rowCount).toBe(before - childCount);

  // Changer de tri garde le regroupement ; revenir aux pages aussi.
  await page.locator('th.cdk-column-montant .header-button').click();
  await expect(groups(page).first()).toContainText('Statut');
  await page.getByRole('radio', {name: 'Pages'}).click();
  await expect(groups(page).first()).toContainText('Statut');
  await expect(page.locator('.ngt-pager__range')).toBeVisible();
});

test('défilement continu : la hauteur à faire défiler suit les groupes repliés et les lignes détail dépliées', async ({page}) => {
  await open(page);
  await page.getByRole('radio', {name: /Défilement continu/}).click();
  await page.locator('ng-table tr.data-row').first().waitFor();
  const wrap = page.locator('ng-table .table-wrap').first();
  const scrollHeight = () => wrap.evaluate((element) => element.scrollHeight);
  const rowHeight = await page.locator('ng-table tr.data-row').first().evaluate((row) => row.getBoundingClientRect().height);

  // Une ligne détail dépliée (la fiche de commande) allonge la liste de sa hauteur ; repliée, elle la rend.
  const flat = await scrollHeight();
  await page.locator('ng-table button.ngt-detail-toggle').nth(1).click();
  const detail = page.locator('ng-table tr.detail-row-container:not(.detail-row-collapsed)').first();
  await expect(detail.locator('app-commande-fiche')).toBeVisible();
  const detailHeight = await detail.evaluate((row) => row.getBoundingClientRect().height);
  expect(detailHeight).toBeGreaterThan(100);
  await expect.poll(scrollHeight).toBeGreaterThan(flat + detailHeight - 4);
  expect(await scrollHeight()).toBeLessThan(flat + detailHeight + 4);
  // La dernière ligne reste atteignable, entière, avec ce détail déplié plus haut.
  await wrap.evaluate((element) => (element.scrollTop = element.scrollHeight));
  await expect(page.locator('ng-table tr.loading-row')).toHaveCount(0);
  const [lastBox, wrapBox] = [await page.locator('ng-table tr.data-row').last().boundingBox(), await wrap.boundingBox()];
  expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(wrapBox!.y + wrapBox!.height + 2);
  await wrap.evaluate((element) => (element.scrollTop = 0));
  await page.locator('ng-table button.ngt-detail-toggle').nth(1).click();
  await expect.poll(scrollHeight).toBe(flat);

  // Regroupement : la liste gagne un en-tête par groupe ; replier un sous-groupe retire ses lignes de la hauteur.
  await page.getByRole('switch', {name: /Regroupement/}).click();
  await expect(groups(page).nth(1)).toHaveAttribute('aria-level', '2');
  const grouped = await scrollHeight();
  expect(grouped).toBeGreaterThan(flat);
  const childCount = await countOf(groups(page).nth(1));
  await groups(page).nth(1).click();
  await expect(groups(page).nth(1)).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(scrollHeight).toBe(grouped - childCount * rowHeight);
});

test('défilement continu, petit groupe : déplier le détail de chaque ligne tour à tour ne fait rien disparaître', async ({page}) => {
  await open(page);
  await page.getByRole('radio', {name: /Défilement continu/}).click();
  await page.getByRole('switch', {name: /Regroupement/}).click();
  await page.locator('ng-table .list-actions button', {hasText: 'Grouper'}).click();
  await page.getByRole('menuitemcheckbox', {name: /^Statut/}).click(); // reste le client seul
  await page.keyboard.press('Escape');
  await page.locator('ng-table .global-search__input').fill('bernard 000020');
  const rows = page.locator('ng-table .table-wrap > table > tbody > tr.data-row');
  await expect(rows).toHaveCount(2);
  await expect(groups(page)).toHaveCount(1);
  const wrap = page.locator('ng-table .table-wrap').first();
  const rowHeight = await rows.first().evaluate((row) => row.getBoundingClientRect().height);
  const head = await page.locator('ng-table thead').first().evaluate((element) => element.getBoundingClientRect().height);
  const detail = page.locator('ng-table tr.detail-row-container:not(.detail-row-collapsed)');

  // Un détail à la fois : déplier la ligne suivante replie la précédente. À chaque fois, l'en-tête de groupe et
  // les deux lignes restent là, et la hauteur à faire défiler vaut exactement en-tête, lignes et fiche ouverte.
  for (let index = 0; index < 2; index++) {
    const toggle = rows.nth(index).locator('button.ngt-detail-toggle');
    await toggle.scrollIntoViewIfNeeded();
    await toggle.click();
    await expect(detail).toHaveCount(1);
    await expect(detail.locator('app-commande-fiche')).toBeVisible();
    await expect(rows.nth(index)).toHaveClass(/row-expanded/);
    const detailHeight = await detail.evaluate((row) => row.getBoundingClientRect().height);
    await expect(rows).toHaveCount(2);
    await expect(groups(page)).toHaveCount(1);
    await expect(page.locator('ng-table tr.loading-row')).toHaveCount(0);
    await expect.poll(() => wrap.evaluate((element) => element.scrollHeight)).toBeLessThanOrEqual(head + 3 * rowHeight + detailHeight + 4);
    expect(await wrap.evaluate((element) => element.scrollHeight)).toBeGreaterThanOrEqual(head + 3 * rowHeight + detailHeight - 4);
  }
  // Du haut en bas de la liste, les lignes restent là.
  await wrap.evaluate((element) => (element.scrollTop = 0));
  await expect(rows.first()).toBeVisible();
  await wrap.evaluate((element) => (element.scrollTop = element.scrollHeight));
  await expect(rows).toHaveCount(2);
  await expect(detail.locator('app-commande-fiche')).toBeVisible();
});

test('un million de lignes en défilement continu : la molette suit au pixel, un détail déplié se parcourt en entier', async ({page}) => {
  await open(page);
  await page.getByRole('radio', {name: '1 000 000'}).click();
  await page.getByRole('radio', {name: /Défilement continu/}).click();
  const wrap = page.locator('ng-table .table-wrap').first();
  const rows = page.locator('ng-table .table-wrap > table > tbody > tr.data-row');
  await expect(page.locator('ng-table table').first()).toHaveAttribute('aria-rowcount', '1000001');
  await wrap.evaluate((element) => element.scrollIntoView({block: 'start'}));

  // La barre est comprimée (la liste ferait 48 000 000 px) : la tirer au milieu mène au milieu de la liste.
  await wrap.evaluate((element) => (element.scrollTop = (element.scrollHeight - element.clientHeight) / 2));
  await expect(rows.first()).toContainText(/CMD-0(49|50)\d{4}/);
  await expect(page.locator('ng-table tr.loading-row')).toHaveCount(0);

  // Une fiche dépliée, puis la molette : la fiche monte d'autant de pixels que la molette en demande, et il faut
  // défiler toute sa hauteur pour la passer. Avant, 100 px de molette en sautaient 320, et la fiche comptait pour 48.
  const box = (await wrap.boundingBox())!;
  const target = rows.nth(await rows.evaluateAll((list, top) => list.findIndex((row) => row.getBoundingClientRect().top > top + 60), box.y));
  const reference = (await target.locator('td.cdk-column-reference').textContent())!.trim();
  await target.locator('button.ngt-detail-toggle').click();
  const detail = page.locator('ng-table tr.detail-row-container:not(.detail-row-collapsed)');
  await expect(detail.locator('app-commande-fiche')).toBeVisible();
  const detailHeight = (await detail.boundingBox())!.height;
  const detailTop = async () => (await detail.boundingBox())!.y;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  let before = await detailTop();
  for (let step = 0; step < 3; step++) {
    await page.mouse.wheel(0, 200);
    await expect.poll(detailTop).toBeLessThan(before - 190);
    expect(await detailTop(), `pas ${step + 1}`).toBeGreaterThan(before - 210);
    before = await detailTop();
  }
  // 600 px défilés sur une fiche de plus de 800 : sa ligne est toujours la ligne ouverte, la fiche est encore à l'écran.
  expect(detailHeight).toBeGreaterThan(700);
  await expect(page.locator('ng-table tr.data-row.row-expanded td.cdk-column-reference')).toHaveText(reference);
  await expect(detail.locator('app-commande-fiche')).toBeVisible();

  // Un détail à la fois : en déplier un autre replie le premier.
  await rows.last().locator('button.ngt-detail-toggle').click();
  await expect(detail).toHaveCount(1);
  await expect(page.locator('ng-table tr.data-row.row-expanded td.cdk-column-reference')).not.toHaveText(reference);

  // Les deux bouts de la barre restent les deux bouts de la liste, dernière ligne entière.
  await wrap.evaluate((element) => (element.scrollTop = element.scrollHeight));
  await expect(rows.last()).toContainText('CMD-1000000');
  const [lastBox, wrapBox] = [await rows.last().boundingBox(), await wrap.boundingBox()];
  expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(wrapBox!.y + wrapBox!.height + 2);
  await wrap.evaluate((element) => (element.scrollTop = 0));
  await expect(rows.first()).toContainText('CMD-0000001');
});
