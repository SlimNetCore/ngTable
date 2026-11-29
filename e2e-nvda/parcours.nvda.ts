import {nvdaTest as test} from '@guidepup/playwright';
import {expect} from '@playwright/test';
import {mkdirSync, writeFileSync} from 'node:fs';

// Ce que NVDA prononce réellement, parcours par parcours. Les phrases sont enregistrées dans `e2e-nvda/journal/` pour
// relecture ; les vérifications portent sur l'information essentielle, pas sur la formulation exacte de NVDA.

const journal = (name: string, phrases: string[]) => {
  mkdirSync('e2e-nvda/journal', {recursive: true});
  writeFileSync(`e2e-nvda/journal/${name}.txt`, phrases.join('\n') + '\n');
};

test.use({nvdaStartOptions: {capture: true}});

async function open(page: import('@playwright/test').Page, route: string) {
  await page.addInitScript(() => localStorage.setItem('ngt-demo-lang', 'fr'));
  await page.goto(`/#/${route}`, {waitUntil: 'load'});
  await page.locator('tr.data-row').first().waitFor();
}

test('trier une colonne : le bouton est nommé, le tri est annoncé', async ({page, nvda}) => {
  await open(page, 'simple');
  await nvda.navigateToWebContent();
  await page.locator('th.cdk-column-reference .header-button').focus();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const onButton = await nvda.lastSpokenPhrase();
  await nvda.press('Enter');
  await page.waitForTimeout(1500);
  const log = await nvda.spokenPhraseLog();
  journal('tri', log);
  expect(onButton).toContain('Référence');
  expect(log.join(' | ')).toMatch(/Référence/);
  expect(log.join(' | '), 'le tri est annoncé par la région live').toMatch(/croissant|ascending|tri/i);
});

test('filtrer par la recherche : le nombre de lignes est annoncé', async ({page, nvda}) => {
  await open(page, 'simple');
  await nvda.navigateToWebContent();
  await page.locator('.global-search__input').focus();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const onField = await nvda.lastSpokenPhrase();
  await nvda.type('dupont');
  await page.waitForTimeout(2000);
  const log = await nvda.spokenPhraseLog();
  journal('recherche', log);
  expect(onField).toMatch(/Recherche|edit|search/i);
  expect(log.join(' | '), 'le nombre de lignes restantes est annoncé').toMatch(/\d+ ligne/);
});

test('sélectionner une ligne : la case est nommée, le compte est annoncé', async ({page, nvda}) => {
  await open(page, 'avance');
  await nvda.navigateToWebContent();
  await page.locator('tr.data-row:not([data-ngt-pin]) .selection-cell input').first().focus();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const onBox = await nvda.lastSpokenPhrase();
  await nvda.press('Space');
  await page.waitForTimeout(1500);
  const log = await nvda.spokenPhraseLog();
  journal('selection', log);
  expect(onBox).toMatch(/Sélectionner|check ?box/i);
  // Le compte est dit une seule fois (par la barre d'état de cette page), pas deux.
  expect(log.join(' | ')).toMatch(/1 sélectionnée/);
  expect(log.join(' | ')).not.toMatch(/1 ligne\(s\) sélectionnée\(s\)/);
});

test('parcourir la grille aux flèches : en-tête de colonne et valeur sont lus', async ({page, nvda}) => {
  await open(page, 'avance');
  await nvda.navigateToWebContent();
  await page.locator('tr.data-row:not([data-ngt-pin])').nth(1).locator('td.cdk-column-reference').focus();
  await nvda.press('ArrowRight');
  await nvda.press('ArrowDown');
  await nvda.press('ArrowDown');
  await page.waitForTimeout(800);
  const log = await nvda.spokenPhraseLog();
  journal('grille', log);
  expect(log.join(' | '), 'une valeur de cellule est lue').toMatch(/CMD-|SA|SARL|Fils|Commerce|Industries|Logistique/);
  // L'en-tête lu avec la cellule est le titre de la colonne, pas les libellés de ses boutons.
  expect(log.join(' | ')).toContain('Client');
  expect(log.join(' | ')).not.toMatch(/Réordonner|Filtrer par/);
});

test('déplier un détail : l’état déplié / replié est annoncé', async ({page, nvda}) => {
  await open(page, 'avance');
  await nvda.navigateToWebContent();
  await page.locator('tr.data-row:not([data-ngt-pin]) button.ngt-detail-toggle').nth(1).focus();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const onToggle = await nvda.lastSpokenPhrase();
  await nvda.press('Enter');
  await page.waitForTimeout(1200);
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const after = await nvda.lastSpokenPhrase();
  journal('detail', await nvda.spokenPhraseLog());
  expect(onToggle).toMatch(/détail/i);
  expect(onToggle).toMatch(/collapsed|réduit/i);
  expect(after).toMatch(/expanded|développé/i);
});

test('barre d’actions de sélection : F6 y mène, la barre d’outils et son bouton sont annoncés', async ({page, nvda}) => {
  await open(page, 'avance');
  await nvda.navigateToWebContent();
  await page.locator('tr.data-row:not([data-ngt-pin]) .selection-cell input').first().focus();
  await nvda.press('Space');
  await page.waitForTimeout(1500);
  await nvda.press('F6');
  await page.waitForTimeout(1500);
  const log = await nvda.spokenPhraseLog();
  journal('barre-actions', log);
  expect(await page.evaluate(() => !!document.activeElement?.closest('.ngt-action-bar')), 'le focus est dans la barre').toBe(true);
  expect(log.join(' | '), 'le raccourci est donné à la première sélection').toMatch(/F ?6/); // NVDA épelle « F 6 »
  expect(log.join(' | '), 'la barre d’outils est annoncée').toMatch(/barre d.outils|toolbar/i);
});

test('panneau latéral : les onglets sont annoncés comme des onglets, avec leur état', async ({page, nvda}) => {
  await open(page, 'avance');
  await nvda.navigateToWebContent();
  await page.locator('.ngt-side-panel-toggle').click();
  await page.getByRole('tab').first().focus();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const onTab = await nvda.lastSpokenPhrase();
  await nvda.press('ArrowRight');
  await page.waitForTimeout(1500);
  const log = await nvda.spokenPhraseLog();
  journal('onglets', log);
  expect(onTab).toMatch(/onglet|tab/i);
  expect(log.join(' | ')).toMatch(/Filtres/);
});

test('mode live : la suspension des mises à jour est annoncée', async ({page, nvda}) => {
  await open(page, 'live');
  await nvda.navigateToWebContent();
  await page.locator('.ngt-live-pause').focus();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const onButton = await nvda.lastSpokenPhrase();
  await nvda.press('Enter');
  await page.waitForTimeout(1500);
  const log = await nvda.spokenPhraseLog();
  journal('live-pause', log);
  expect(onButton).toMatch(/Suspendre/);
  expect(log.join(' | ')).toMatch(/suspendues/i);
});

test('panneau de détail : la position est annoncée ligne après ligne, et le changement de page au bout de la page', async ({page, nvda}) => {
  await open(page, 'nouveautes');
  await nvda.navigateToWebContent();
  const table = page.locator('ng-table').first();
  await table.locator('button.ngt-detail-toggle').first().focus();
  await nvda.press('Enter');
  await page.waitForTimeout(800);
  await table.locator('tr.data-row').first().locator('td.cdk-column-reference').focus();
  await nvda.press('ArrowDown');
  await page.waitForTimeout(1200);
  const afterOneRow = (await nvda.spokenPhraseLog()).join(' | ');
  for (let step = 0; step < 9; step++) {
    await nvda.press('ArrowDown');
  }
  await page.waitForTimeout(2000);
  const log = await nvda.spokenPhraseLog();
  journal('panneau-detail', log);
  expect(afterOneRow, 'la cellule de la ligne suivante est lue').toContain('CMD-000002');
  expect(afterOneRow, 'la position dans le panneau est annoncée').toMatch(/Ligne 2 sur 45/);
  expect(log.join(' | '), 'le changement de page est annoncé').toMatch(/Page 2 sur 5/);
  expect(log.join(' | '), 'la première ligne de la nouvelle page est lue').toContain('CMD-000011');
});

test('poignée de ligne inactive : la liste regroupée est donnée comme raison, à la lecture et à l’activation', async ({page, nvda}) => {
  await open(page, 'avance?av.g=statut');
  await nvda.navigateToWebContent();
  const handle = page.locator('tr.data-row .ngt-row-handle').first();
  await handle.focus();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const onHandle = await nvda.lastSpokenPhrase();
  const before = (await nvda.spokenPhraseLog()).length;
  await nvda.press('Enter');
  await page.waitForTimeout(1500);
  const log = await nvda.spokenPhraseLog();
  journal('poignee-inactive', log);
  expect(onHandle, 'la poignée dit pourquoi elle est inactive').toMatch(/Déplacement indisponible : la liste est regroupée/);
  expect(onHandle, 'elle est annoncée comme indisponible').toMatch(/non disponible|indisponible|unavailable/i);
  expect(log.slice(before).join(' | '), 'l’activation annonce la raison').toMatch(/Déplacement indisponible : la liste est regroupée/);
  expect(await handle.getAttribute('aria-pressed'), 'la ligne n’est pas saisie').toBe('false');
});

test('poignée de ligne inactive : la liste triée est donnée comme raison, à la lecture et à l’activation', async ({page, nvda}) => {
  await open(page, 'avance');
  await nvda.navigateToWebContent();
  await page.locator('th.cdk-column-reference .header-button').focus();
  await nvda.press('Enter'); // tri sur la référence : l'ordre n'est plus celui de la liste
  await page.waitForTimeout(1500);
  const handle = page.locator('tr.data-row .ngt-row-handle').first();
  await handle.focus();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const onHandle = await nvda.lastSpokenPhrase();
  const before = (await nvda.spokenPhraseLog()).length;
  await nvda.press('Enter');
  await page.waitForTimeout(1500);
  const log = await nvda.spokenPhraseLog();
  journal('poignee-inactive-tri', log);
  expect(onHandle, 'la poignée dit pourquoi elle est inactive').toMatch(/Déplacement indisponible : la liste est triée/);
  expect(onHandle, 'elle est annoncée comme indisponible').toMatch(/non disponible|indisponible|unavailable/i);
  expect(log.slice(before).join(' | '), 'l’activation annonce la raison').toMatch(/Déplacement indisponible : la liste est triée/);
  expect(await handle.getAttribute('aria-pressed'), 'la ligne n’est pas saisie').toBe('false');
});

test('saisie dans une cellule : le champ est nommé par sa colonne, la valeur validée est annoncée', async ({page, nvda}) => {
  await open(page, 'avance');
  await nvda.navigateToWebContent();
  const cell = page.locator('tr.data-row:not([data-ngt-pin])').nth(1).locator('td.cdk-column-client');
  await cell.focus();
  await nvda.press('Enter'); // F2 ouvre aussi la saisie, mais NVDA garde cette touche pour lui
  await page.waitForTimeout(1000);
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const onField = await nvda.lastSpokenPhrase();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Client relu par NVDA');
  await nvda.press('Enter');
  await page.waitForTimeout(1500);
  const log = await nvda.spokenPhraseLog();
  journal('saisie', log);
  expect(onField, 'le champ porte le nom de sa colonne').toMatch(/Client/);
  expect(onField, 'c’est un champ de saisie').toMatch(/édition|edit/i);
  await expect(cell).toContainText('Client relu par NVDA');
  expect(log.join(' | '), 'la modification est annoncée').toMatch(/modifi|Client relu par NVDA/i);
});

test('menu contextuel : la première commande est lue à l’ouverture avec sa position, la suivante à la flèche', async ({page, nvda}) => {
  await open(page, 'avance');
  await nvda.navigateToWebContent();
  await page.locator('tr.data-row:not([data-ngt-pin])').nth(1).locator('td.cdk-column-reference').focus();
  await nvda.press('Shift+F10');
  await page.waitForTimeout(1500);
  await expect(page.locator('.ngt-menu-panel')).toBeVisible();
  const onOpen = (await nvda.spokenPhraseLog()).join(' | ');
  await nvda.press('ArrowDown');
  await page.waitForTimeout(1500);
  const onSecond = await page.evaluate(() => (document.activeElement?.textContent ?? '').trim());
  const log = await nvda.spokenPhraseLog();
  journal('menu-contextuel', log);
  // « 1 sur 2 » : NVDA ne compte les commandes que dans un vrai menu (`menu` et ses `menuitem`).
  expect(onOpen, 'la première commande est lue dès l’ouverture, avec sa position').toMatch(/Ouvrir CMD-\d+, 1 sur 2/);
  expect(onSecond, 'la flèche passe à la commande suivante').toMatch(/Annuler la commande/);
  expect(log.join(' | '), 'la commande suivante est lue').toMatch(/Annuler la commande, 2 sur 2/);
});

test('groupes de lignes : le nom du groupe et son état replié / déplié sont annoncés', async ({page, nvda}) => {
  await open(page, 'avance?av.g=statut');
  await nvda.navigateToWebContent();
  // On arrive sur l'en-tête de groupe comme le fait un utilisateur : depuis la première ligne, flèche vers le haut.
  await page.locator('tr.data-row:not([data-ngt-pin])').first().locator('td.cdk-column-reference').focus();
  await nvda.press('ArrowUp');
  await page.waitForTimeout(1500);
  const onGroup = (await nvda.spokenPhraseLog()).join(' | ');
  const group = page.locator('tr.group-row').first();
  await nvda.press('ArrowLeft');
  await page.waitForTimeout(1500);
  const collapsed = await group.getAttribute('aria-expanded');
  await nvda.press('ArrowRight');
  await page.waitForTimeout(1500);
  const log = await nvda.spokenPhraseLog();
  journal('groupes', log);
  expect(onGroup, 'le nom du groupe est lu en y arrivant').toMatch(/Statut/);
  expect(collapsed, 'Flèche gauche replie le groupe').toBe('false');
  expect(await group.getAttribute('aria-expanded'), 'Flèche droite le déplie').toBe('true');
  expect(log.join(' | '), 'l’état replié est annoncé').toMatch(/réduit|collapsed/i);
  expect(log.join(' | '), 'l’état déplié est annoncé').toMatch(/développé|expanded/i);
});

test('changer de page : le bouton est nommé, la nouvelle plage de lignes est annoncée', async ({page, nvda}) => {
  await open(page, 'simple');
  await nvda.navigateToWebContent();
  const next = page.locator('.ngt-pager__buttons button').nth(2);
  await next.focus();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const onButton = await nvda.lastSpokenPhrase();
  const range = await page.locator('.ngt-pager__range').first().textContent();
  await nvda.press('Enter');
  await page.waitForTimeout(1500);
  const log = await nvda.spokenPhraseLog();
  journal('pagination', log);
  const after = (await page.locator('.ngt-pager__range').first().textContent())!.trim();
  expect(onButton, 'le bouton dit ce qu’il fait').toMatch(/suivante/i);
  expect(after).not.toBe(range!.trim());
  expect(log.join(' | '), 'la nouvelle plage est annoncée').toContain(after);
});

test('aucun résultat : l’absence de ligne est annoncée', async ({page, nvda}) => {
  await open(page, 'simple');
  await nvda.navigateToWebContent();
  await page.locator('.global-search__input').focus();
  await nvda.type('zzzzzz');
  await page.waitForTimeout(2000);
  const log = await nvda.spokenPhraseLog();
  journal('aucun-resultat', log);
  await expect(page.locator('tr.data-row')).toHaveCount(0);
  expect(log.join(' | '), 'l’absence de résultat est annoncée').toMatch(/Aucun|0 ligne/i);
});
