import {Component, provideZonelessChangeDetection, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {describe, expect, it} from 'vitest';
import {NgTableComponent} from './ng-table.component';
import {NG_TABLE_DEFAULT_LABELS} from './ng-table-labels';
import type {NgTableColumn} from './ng-table.models';
import {columns, createTable, setupNgTableSpec} from './ng-table.spec-helpers';

describe('NgTableComponent : état vide, densité, colonne au survol', () => {
  setupNgTableSpec();
  const el = (fixture: {nativeElement: unknown}) => fixture.nativeElement as HTMLElement;

  it('liste vide : une icône et le texte, sans aide ni bouton', async () => {
    const {fixture} = await createTable({rows: []});
    const empty = el(fixture).querySelector('.no-data-cell .ngt-empty')!;
    expect(empty.querySelector('.ngt-empty__icon')!.getAttribute('aria-hidden')).toBe('true');
    expect(empty.querySelector('.ngt-empty__title')!.textContent).toBe(NG_TABLE_DEFAULT_LABELS.noData);
    expect(empty.querySelector('.ngt-empty__hint')).toBeNull();
    expect(empty.querySelector('.no-data-cell__action')).toBeNull();
  });

  it('liste vidée par un filtre : le texte, l’aide et le bouton de réinitialisation', async () => {
    const {fixture} = await createTable({filters: {statut: 'INCONNU'}});
    const empty = el(fixture).querySelector('.no-data-cell .ngt-empty')!;
    expect(empty.querySelector('.ngt-empty__title')!.textContent).toBe(NG_TABLE_DEFAULT_LABELS.noDataFiltered);
    expect(empty.querySelector('.ngt-empty__hint')!.textContent).toBe(NG_TABLE_DEFAULT_LABELS.noDataFilteredHint);
    expect(empty.querySelector('.no-data-cell__action')).not.toBeNull();
  });

  it('[emptyTemplate] remplace l’état vide et reçoit « filtered »', async () => {
    @Component({
      imports: [NgTableComponent],
      template: `
        <ng-table [columns]="cols" [rows]="[]" [emptyTemplate]="empty" [filters]="filters()"/>
        <ng-template #empty let-filtered="filtered"><p class="custom-empty">{{ filtered ? 'filtré' : 'vide' }}</p></ng-template>
      `,
    })
    class Host {
      readonly cols: NgTableColumn<{statut: string}>[] = [{id: 'statut', header: 'Statut', valueAccessor: (row) => row.statut, filter: {type: 'text'}}];
      readonly filters = signal<Record<string, string> | null>(null);
    }
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({providers: [provideZonelessChangeDetection()]});
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    expect(el(fixture).querySelector('.custom-empty')!.textContent).toBe('vide');
    expect(el(fixture).querySelector('.ngt-empty')).toBeNull();

    fixture.componentInstance.filters.set({statut: 'x'});
    await fixture.whenStable();
    expect(el(fixture).querySelector('.custom-empty')!.textContent).toBe('filtré');
  });

  it('density « comfortable » pose sa classe, « compact » la sienne', async () => {
    const {fixture, setInput} = await createTable({density: 'comfortable'});
    const table = () => el(fixture).querySelector('table.ng-table')!;
    expect(table().classList.contains('ngt-density-comfortable')).toBe(true);
    await setInput('density', 'compact');
    expect(table().classList.contains('ngt-density-comfortable')).toBe(false);
    expect(table().classList.contains('ngt-density-compact')).toBe(true);
  });

  it('revealOnHover marque les cellules de la colonne, pas son en-tête', async () => {
    const cols = columns();
    cols[1] = {...cols[1], revealOnHover: true};
    const {fixture} = await createTable({columns: cols});
    expect(el(fixture).querySelector('td.cdk-column-montant')!.classList.contains('ngt-reveal')).toBe(true);
    expect(el(fixture).querySelector('td.cdk-column-nom')!.classList.contains('ngt-reveal')).toBe(false);
    expect(el(fixture).querySelector('th.cdk-column-montant')!.classList.contains('ngt-reveal')).toBe(false);
  });
});
