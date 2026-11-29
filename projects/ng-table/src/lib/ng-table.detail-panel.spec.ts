import {Component, provideZonelessChangeDetection, signal, viewChild} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {beforeEach, describe, expect, it} from 'vitest';
import {NgTableComponent} from './ng-table.component';
import type {NgTableColumn, NgTableDetailToggleEvent} from './ng-table.models';

interface Row {
  id: string;
  nom: string;
}

const ROWS: Row[] = [
  {id: '1', nom: 'Alice'},
  {id: '2', nom: 'Bob'},
  {id: '3', nom: 'Chloé'},
];

@Component({
  imports: [NgTableComponent],
  template: `
    <ng-table
      [columns]="columns"
      [rows]="rows"
      [detailRowTemplate]="detail"
      [detailRowMode]="mode()"
      [detailRowCanExpand]="canExpand"
      [expandedRowKeys]="controlledKeys()"
      (detailToggle)="events.push($event)"
    />
    <ng-template #detail let-row><p class="detail-content">Détail de {{ row.nom }}</p></ng-template>
  `,
})
class Host {
  readonly table = viewChild.required(NgTableComponent);
  readonly columns: NgTableColumn<Row>[] = [{id: 'nom', header: 'Nom', valueAccessor: (row) => row.nom}];
  readonly rows = ROWS;
  readonly mode = signal<'row' | 'panel'>('panel');
  readonly controlledKeys = signal<readonly unknown[] | null>(null);
  readonly events: NgTableDetailToggleEvent<Row>[] = [];
  canExpand = (row: Row): boolean => row.id !== '2';
}

describe('NgTableComponent : détail en panneau latéral', () => {
  let fixture: ComponentFixture<Host>;
  const el = () => fixture.nativeElement as HTMLElement;
  const panel = () => el().querySelector<HTMLElement>('.ngt-detail-panel');
  const button = (index: number) => panel()!.querySelectorAll<HTMLButtonElement>('.ngt-detail-panel__button')[index];
  const stable = () => fixture.whenStable();

  beforeEach(async () => {
    TestBed.configureTestingModule({providers: [provideZonelessChangeDetection()]});
    fixture = TestBed.createComponent(Host);
    await stable();
  });

  it('aucun panneau tant qu’aucune ligne n’est ouverte, et aucune ligne détail dans le tableau', () => {
    expect(panel()).toBeNull();
    expect(el().querySelector('tr.detail-row-container')).toBeNull();
  });

  it('ouvrir une ligne montre son détail dans le panneau, une seule à la fois', async () => {
    const table = fixture.componentInstance.table();
    table.toggleDetail(ROWS[0]);
    await stable();
    expect(panel()!.querySelector('.detail-content')!.textContent).toBe('Détail de Alice');
    expect(el().querySelector('tr.detail-row-container')).toBeNull();

    table.toggleDetail(ROWS[2]);
    await stable();
    expect(panel()!.querySelector('.detail-content')!.textContent).toBe('Détail de Chloé');
    expect(table.isRowExpanded(ROWS[0])).toBe(false);
    expect(table.expandedDetailCount()).toBe(1);
  });

  it('suivant et précédent parcourent les lignes dépliables, sans refermer le panneau', async () => {
    fixture.componentInstance.table().toggleDetail(ROWS[0]);
    await stable();
    expect(button(0).disabled).toBe(true); // pas de ligne avant la première
    button(1).click(); // « Bob » ne peut pas se déplier : on passe à « Chloé »
    await stable();
    expect(panel()!.querySelector('.detail-content')!.textContent).toBe('Détail de Chloé');
    expect(button(1).disabled).toBe(true);
    button(0).click();
    await stable();
    expect(panel()!.querySelector('.detail-content')!.textContent).toBe('Détail de Alice');
  });

  it('le bouton de fermeture et Échap ferment le panneau', async () => {
    const table = fixture.componentInstance.table();
    table.toggleDetail(ROWS[0]);
    await stable();
    button(2).click();
    await stable();
    expect(panel()).toBeNull();

    table.toggleDetail(ROWS[0]);
    await stable();
    panel()!.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
    await stable();
    expect(panel()).toBeNull();
  });

  it('mode contrôlé : le panneau suit [expandedRowKeys] et demande le changement par (detailToggle)', async () => {
    const host = fixture.componentInstance;
    host.controlledKeys.set(['1']);
    await stable();
    expect(panel()!.querySelector('.detail-content')!.textContent).toBe('Détail de Alice');

    button(1).click();
    await stable();
    expect(host.events.at(-1)).toEqual({row: ROWS[2], expanded: true, expandedKeys: ['3']});
    expect(panel()!.querySelector('.detail-content')!.textContent).toBe('Détail de Alice'); // l’application décide

    button(2).click();
    expect(host.events.at(-1)).toEqual({row: ROWS[0], expanded: false, expandedKeys: []});
  });

  it('mode « row » : le détail reste sous la ligne, sans panneau', async () => {
    const host = fixture.componentInstance;
    host.mode.set('row');
    await stable();
    host.table().toggleDetail(ROWS[0]);
    await stable();
    expect(panel()).toBeNull();
    expect(el().querySelector('tr.detail-row-container .detail-content')!.textContent).toBe('Détail de Alice');
  });
});
