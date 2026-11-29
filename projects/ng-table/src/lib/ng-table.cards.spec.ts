import {describe, expect, it} from 'vitest';
import {columns, createTable, setupNgTableSpec} from './ng-table.spec-helpers';

describe('NgTableComponent : cartes sur écran étroit ([mobileLayout])', () => {
  setupNgTableSpec();

  it('table à l’étroit et mobileLayout « cards » : la table passe en cartes, chaque cellule porte le titre de sa colonne', async () => {
    const {fixture, component} = await createTable({mobileLayout: 'cards'});
    const table = () => (fixture.nativeElement as HTMLElement).querySelector('table.ng-table')!;
    expect(table().classList.contains('ngt-cards')).toBe(false); // jsdom : fenêtre large par défaut
    expect(table().querySelector('td.cdk-column-nom')!.hasAttribute('data-label')).toBe(false);

    component.columnLayout.isMobileView.set(true);
    await fixture.whenStable();
    expect(table().classList.contains('ngt-cards')).toBe(true);
    expect(table().querySelector('td.cdk-column-nom')!.getAttribute('data-label')).toBe('Nom');
    // Les rôles restent : une carte est toujours une ligne de la table pour un lecteur d'écran.
    expect(table().querySelector('tr.data-row')!.getAttribute('role')).toBe('row');
    expect(table().querySelector('td.cdk-column-nom')!.getAttribute('role')).toBe('cell');
  });

  it('par défaut (« table »), un écran étroit garde la table', async () => {
    const {fixture, component} = await createTable();
    component.columnLayout.isMobileView.set(true);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('table.ng-table')!.classList.contains('ngt-cards')).toBe(false);
  });

  it('en cartes, une colonne épinglée est libérée même avec [pinColumnsOnMobile]', async () => {
    const cols = columns();
    cols[0] = {...cols[0], pinned: 'left'};
    const {fixture, component} = await createTable({columns: cols, mobileLayout: 'cards', pinColumnsOnMobile: true});
    component.columnLayout.isMobileView.set(true);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('td.cdk-column-nom')!.classList.contains('cdk-table-sticky')).toBe(false);
  });
});
