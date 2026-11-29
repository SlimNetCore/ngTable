import {Component, provideZonelessChangeDetection, signal, viewChild} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {beforeEach, describe, expect, it} from 'vitest';
import {NgTableComponent} from './ng-table.component';
import type {NgTableColumn, NgTableDetailPanelEvent, NgTableDetailToggleEvent, NgTableRemoteQuery} from './ng-table.models';

interface Row {
  id: string;
  nom: string;
}

const ROWS: Row[] = [
  {id: '1', nom: 'Alice'},
  {id: '2', nom: 'Bob'},
  {id: '3', nom: 'Chloé'},
  {id: '4', nom: 'David'},
  {id: '5', nom: 'Emma'},
];

@Component({
  imports: [NgTableComponent],
  template: `
    <ng-table
      [columns]="columns"
      [rows]="rows()"
      [detailRowTemplate]="detail"
      [detailRowMode]="mode()"
      [detailRowCanExpand]="canExpand"
      [expandedRowKeys]="controlledKeys()"
      [paginator]="paginator()"
      [(pageSize)]="pageSize"
      [(pageIndex)]="pageIndex"
      [dataMode]="dataMode()"
      [totalCount]="totalCount()"
      [detailPanelLoading]="loading()"
      [(detailPanelWidth)]="width"
      [detailPanelStorageKey]="storageKey()"
      [detailPanelFollowFocus]="follow()"
      [(detailPanelMaximized)]="maximized"
      (detailToggle)="toggles.push($event)"
      (detailPanelChange)="changes.push($event)"
      (remoteQueryChange)="queries.push($event)"
    />
    <ng-template #detail let-row><p class="detail-content">Détail de {{ row.nom }}</p></ng-template>
  `,
})
class Host {
  readonly table = viewChild.required(NgTableComponent);
  readonly columns: NgTableColumn<Row>[] = [{id: 'nom', header: 'Nom', valueAccessor: (row) => row.nom}];
  readonly rows = signal<Row[]>(ROWS.slice(0, 3));
  readonly mode = signal<'row' | 'panel'>('panel');
  readonly controlledKeys = signal<readonly unknown[] | null>(null);
  readonly paginator = signal(false);
  readonly pageSize = signal(2);
  readonly pageIndex = signal(0);
  readonly dataMode = signal<'local' | 'remote'>('local');
  readonly totalCount = signal<number | null>(null);
  readonly loading = signal(false);
  readonly width = signal<number | null>(null);
  readonly storageKey = signal<string | null>(null);
  readonly follow = signal(true);
  readonly maximized = signal(false);
  readonly toggles: NgTableDetailToggleEvent<Row>[] = [];
  readonly changes: NgTableDetailPanelEvent<Row>[] = [];
  readonly queries: NgTableRemoteQuery[] = [];
  canExpand = (row: Row): boolean => row.id !== '2';
}

describe('NgTableComponent : détail en panneau latéral', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  const el = () => fixture.nativeElement as HTMLElement;
  const panel = () => el().querySelector<HTMLElement>('.ngt-detail-panel');
  const button = (name: 'previous' | 'next' | 'maximize' | 'close') => panel()!.querySelector<HTMLButtonElement>(`.ngt-detail-panel__button--${name}`)!;
  const content = () => panel()!.querySelector('.detail-content')!.textContent;
  const position = () => panel()!.querySelector('.ngt-detail-panel__position')!.textContent;
  const stable = () => fixture.whenStable();

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({providers: [provideZonelessChangeDetection()]});
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    await stable();
  });

  it('aucun panneau tant qu’aucune ligne n’est ouverte, et aucune ligne détail dans le tableau', () => {
    expect(panel()).toBeNull();
    expect(el().querySelector('tr.detail-row-container')).toBeNull();
    expect(host.changes).toEqual([]);
  });

  it('ouvrir une ligne montre son détail dans le panneau, une seule à la fois, et la repère dans la grille', async () => {
    const table = host.table();
    table.toggleDetail(ROWS[0]);
    await stable();
    expect(content()).toBe('Détail de Alice');
    expect(el().querySelector('tr.detail-row-container')).toBeNull();
    expect(el().querySelector('tr.data-row.row-expanded')!.textContent).toContain('Alice');

    table.toggleDetail(ROWS[2]);
    await stable();
    expect(content()).toBe('Détail de Chloé');
    expect(table.isRowExpanded(ROWS[0])).toBe(false);
    expect(table.expandedDetailCount()).toBe(1);
    expect(el().querySelector('tr.data-row.row-expanded')!.textContent).toContain('Chloé');
  });

  it('suivant et précédent parcourent les lignes dépliables ; le compteur donne la position', async () => {
    host.table().toggleDetail(ROWS[0]);
    await stable();
    expect(position()).toBe('Ligne 1 / 3');
    expect(button('previous').disabled).toBe(true);
    button('next').click(); // « Bob » ne peut pas se déplier : on passe à « Chloé »
    await stable();
    expect(content()).toBe('Détail de Chloé');
    expect(position()).toBe('Ligne 3 / 3');
    expect(button('next').disabled).toBe(true);
    button('previous').click();
    await stable();
    expect(content()).toBe('Détail de Alice');
  });

  it('(detailPanelChange) suit la ligne montrée, jusqu’à la fermeture', async () => {
    host.table().toggleDetail(ROWS[0]);
    await stable();
    button('next').click();
    await stable();
    button('close').click();
    await stable();
    expect(host.changes).toEqual([
      {row: ROWS[0], index: 0, total: 3},
      {row: ROWS[2], index: 2, total: 3},
      {row: null, index: -1, total: 3},
    ]);
    expect(panel()).toBeNull();
  });

  it('Échap ferme le panneau', async () => {
    host.table().toggleDetail(ROWS[0]);
    await stable();
    panel()!.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
    await stable();
    expect(panel()).toBeNull();
  });

  it('mode local paginé : au bout de la page, suivant passe à la page suivante et ouvre sa première ligne', async () => {
    host.rows.set(ROWS);
    host.paginator.set(true);
    host.canExpand = () => true;
    await stable();
    host.table().toggleDetail(ROWS[1]); // dernière ligne de la page 1 (2 lignes par page)
    await stable();
    expect(position()).toBe('Ligne 2 / 5');

    button('next').click();
    await stable();
    expect(host.pageIndex()).toBe(1);
    expect(content()).toBe('Détail de Chloé');
    expect(position()).toBe('Ligne 3 / 5');

    button('previous').click();
    await stable();
    expect(host.pageIndex()).toBe(0);
    expect(content()).toBe('Détail de Bob');
  });

  it('mode distant : suivant demande la page au serveur, puis ouvre la première ligne quand elle arrive', async () => {
    host.canExpand = () => true;
    host.dataMode.set('remote');
    host.paginator.set(true);
    host.totalCount.set(5);
    host.rows.set(ROWS.slice(0, 2));
    await stable();
    host.table().toggleDetail(ROWS[1]);
    await stable();
    expect(position()).toBe('Ligne 2 / 5');

    button('next').click();
    await stable();
    expect(host.queries.at(-1)!.page.index).toBe(1);
    // Le serveur n'a pas répondu : le panneau garde la ligne et dit qu'il attend.
    expect(content()).toBe('Détail de Bob');
    expect(panel()!.getAttribute('aria-busy')).toBe('true');
    expect(button('next').disabled).toBe(true);

    host.rows.set(ROWS.slice(2, 4));
    await stable();
    expect(content()).toBe('Détail de Chloé');
    expect(position()).toBe('Ligne 3 / 5');
    expect(panel()!.hasAttribute('aria-busy')).toBe(false);
    expect(host.changes.at(-1)).toEqual({row: ROWS[2], index: 2, total: 5});
  });

  it('[detailPanelLoading] : le panneau indique qu’il attend le détail', async () => {
    host.table().toggleDetail(ROWS[0]);
    host.loading.set(true);
    await stable();
    expect(panel()!.getAttribute('aria-busy')).toBe('true');
    expect(panel()!.classList.contains('ngt-detail-panel--busy')).toBe(true);
  });

  it('agrandir : le panneau recouvre la grille, sans bord de redimensionnement ; le bouton revient en arrière', async () => {
    host.table().toggleDetail(ROWS[0]);
    await stable();
    expect(panel()!.querySelector('.ngt-detail-panel__resize')).not.toBeNull();
    button('maximize').click();
    await stable();
    expect(host.maximized()).toBe(true);
    expect(panel()!.classList.contains('ngt-detail-panel--max')).toBe(true);
    expect(panel()!.querySelector('.ngt-detail-panel__resize')).toBeNull();
    expect(button('maximize').getAttribute('aria-pressed')).toBe('true');
    button('maximize').click();
    await stable();
    expect(panel()!.classList.contains('ngt-detail-panel--max')).toBe(false);
  });

  it('redimensionner au clavier : les flèches changent la largeur, Début va au minimum', async () => {
    host.table().toggleDetail(ROWS[0]);
    await stable();
    const handle = panel()!.querySelector<HTMLElement>('.ngt-detail-panel__resize')!;
    expect(handle.getAttribute('role')).toBe('separator');
    handle.dispatchEvent(new KeyboardEvent('keydown', {key: 'Home'}));
    await stable();
    expect(host.width()).toBe(240);
    expect(panel()!.style.flexBasis).toBe('240px');
    // jsdom ne mesure pas : la largeur lue vaut 0, et la borne basse s'applique.
    handle.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight'}));
    await stable();
    expect(host.width()).toBe(240);
  });

  describe('au clavier', () => {
    const cellOf = (rowIndex: number) => el().querySelectorAll<HTMLElement>('tr.data-row')[rowIndex].querySelector<HTMLElement>('td.cdk-column-nom')!;
    const press = async (rowIndex: number, key: string) => {
      const cell = cellOf(rowIndex);
      cell.focus();
      cell.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true}));
      await stable();
    };

    beforeEach(async () => {
      host.canExpand = () => true;
      await stable();
    });

    it('panneau ouvert : Flèche bas et Flèche haut changent de ligne, et le panneau suit', async () => {
      host.table().toggleDetail(ROWS[0]);
      await stable();
      await press(0, 'ArrowDown');
      expect(content()).toBe('Détail de Bob');
      expect(position()).toBe('Ligne 2 / 3');
      expect(document.activeElement).toBe(cellOf(1));

      await press(1, 'ArrowDown');
      expect(content()).toBe('Détail de Chloé');
      await press(2, 'ArrowUp');
      expect(content()).toBe('Détail de Bob');
    });

    it('panneau fermé : les flèches déplacent le focus sans ouvrir le panneau', async () => {
      await press(0, 'ArrowDown');
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(cellOf(1));
    });

    it('une flèche de côté reste sur la ligne : le panneau ne change pas', async () => {
      host.table().toggleDetail(ROWS[0]);
      await stable();
      const before = host.changes.length;
      await press(0, 'ArrowRight');
      expect(content()).toBe('Détail de Alice');
      expect(host.changes.length).toBe(before);
    });

    describe('au bout de la page', () => {
      const live = () => el().querySelector('.ngt-live-region')!.textContent!.trim();

      beforeEach(async () => {
        host.rows.set(ROWS);
        host.paginator.set(true); // 2 lignes par page, 5 lignes : 3 pages
        await stable();
      });

      it('Flèche bas sur la dernière ligne passe à la page suivante : focus sur sa première ligne, page annoncée', async () => {
        host.table().toggleDetail(ROWS[1]);
        await stable();
        await press(1, 'ArrowDown');
        await stable();
        expect(host.pageIndex()).toBe(1);
        expect(content()).toBe('Détail de Chloé');
        expect(position()).toBe('Ligne 3 / 5');
        expect(document.activeElement).toBe(cellOf(0));
        expect(live()).toContain('Page 2 sur 3');
      });

      it('Flèche haut sur la première ligne revient à la page précédente, sur sa dernière ligne', async () => {
        host.pageIndex.set(1);
        await stable();
        host.table().toggleDetail(ROWS[2]);
        await stable();
        await press(0, 'ArrowUp');
        await stable();
        expect(host.pageIndex()).toBe(0);
        expect(content()).toBe('Détail de Bob');
        expect(document.activeElement).toBe(cellOf(1));
        expect(live()).toContain('Page 1 sur 3');
      });

      it('dernière page : Flèche bas sur la dernière ligne ne fait rien', async () => {
        host.pageIndex.set(2);
        await stable();
        host.table().toggleDetail(ROWS[4]);
        await stable();
        await press(0, 'ArrowDown');
        expect(host.pageIndex()).toBe(2);
        expect(content()).toBe('Détail de Emma');
      });

      it('panneau fermé, ou suivi coupé : la flèche reste dans la page', async () => {
        await press(1, 'ArrowDown');
        expect(host.pageIndex()).toBe(0);

        host.follow.set(false);
        host.table().toggleDetail(ROWS[1]);
        await stable();
        await press(1, 'ArrowDown');
        expect(host.pageIndex()).toBe(0);
        expect(content()).toBe('Détail de Bob');
      });
    });

    it('une ligne sans détail est traversée : le panneau garde la précédente', async () => {
      host.canExpand = (row) => row.id !== '2';
      await stable();
      host.table().toggleDetail(ROWS[0]);
      await stable();
      await press(0, 'ArrowDown');
      expect(content()).toBe('Détail de Alice');
      await press(1, 'ArrowDown');
      expect(content()).toBe('Détail de Chloé');
    });
  });

  it('sans [detailPanelStorageKey], la largeur n’est ni lue ni écrite dans le stockage local', async () => {
    localStorage.setItem('ngt-test-panel', '420');
    host.table().toggleDetail(ROWS[0]);
    await stable();
    expect(host.width()).toBeNull();
    panel()!.querySelector<HTMLElement>('.ngt-detail-panel__resize')!.dispatchEvent(new KeyboardEvent('keydown', {key: 'Home'}));
    await stable();
    expect(host.width()).toBe(240);
    expect(localStorage.getItem('ngt-test-panel')).toBe('420');
    expect(localStorage.length).toBe(1);
  });

  it('avec [detailPanelStorageKey], la largeur retenue est relue, puis réécrite à chaque redimensionnement', async () => {
    localStorage.setItem('ngt-test-panel', '420');
    host.storageKey.set('ngt-test-panel');
    host.table().toggleDetail(ROWS[0]);
    await stable();
    expect(host.width()).toBe(420);
    expect(panel()!.style.flexBasis).toBe('420px');

    panel()!.querySelector<HTMLElement>('.ngt-detail-panel__resize')!.dispatchEvent(new KeyboardEvent('keydown', {key: 'Home'}));
    await stable();
    expect(localStorage.getItem('ngt-test-panel')).toBe('240');
  });

  it('une valeur stockée illisible est ignorée', async () => {
    localStorage.setItem('ngt-test-panel', 'abc');
    host.storageKey.set('ngt-test-panel');
    host.table().toggleDetail(ROWS[0]);
    await stable();
    expect(host.width()).toBeNull();
  });

  it('mode contrôlé : le panneau suit [expandedRowKeys] et demande le changement par (detailToggle)', async () => {
    host.controlledKeys.set(['1']);
    await stable();
    expect(content()).toBe('Détail de Alice');

    button('next').click();
    await stable();
    expect(host.toggles.at(-1)).toEqual({row: ROWS[2], expanded: true, expandedKeys: ['3']});
    expect(content()).toBe('Détail de Alice'); // l’application décide

    button('close').click();
    expect(host.toggles.at(-1)).toEqual({row: ROWS[0], expanded: false, expandedKeys: []});
  });

  it('mode « row » : le détail reste sous la ligne, sans panneau', async () => {
    host.mode.set('row');
    await stable();
    host.table().toggleDetail(ROWS[0]);
    await stable();
    expect(panel()).toBeNull();
    expect(el().querySelector('tr.detail-row-container .detail-content')!.textContent).toBe('Détail de Alice');
  });
});
