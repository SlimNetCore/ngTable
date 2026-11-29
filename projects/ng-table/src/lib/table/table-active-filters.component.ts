import {ChangeDetectionStrategy, Component, inject, ViewEncapsulation} from '@angular/core';
import {NG_TABLE} from './table-host.token';
import {NgTableIconComponent} from '../ng-table-icon.component';

/** Barre des filtres actifs : une puce par filtre, et la réinitialisation. Partie du gabarit de `ng-table` : lit la table où elle est posée. */
@Component({
  selector: 'ng-table-active-filters',
  imports: [NgTableIconComponent],
  templateUrl: './table-active-filters.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  // Pas de boîte propre : le contenu se place comme s'il était écrit dans le gabarit de la table.
  host: {style: 'display: contents'},
})
export class NgTableActiveFiltersComponent {
  protected readonly table = inject(NG_TABLE);
}
