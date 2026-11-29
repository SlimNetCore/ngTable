import {ChangeDetectionStrategy, Component, inject, ViewEncapsulation} from '@angular/core';
import {NG_TABLE} from './table-host.token';
import {TABLE_PART_IMPORTS} from './table-part-imports';

/** Barre des filtres actifs : une puce par filtre, et la réinitialisation. Partie du gabarit de `ng-table` : lit la table où elle est posée. */
@Component({
  selector: 'ng-table-active-filters',
  imports: [TABLE_PART_IMPORTS],
  templateUrl: './table-active-filters.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  // Pas de boîte propre : le contenu se place comme s'il était écrit dans le gabarit de la table.
  host: {style: 'display: contents'},
})
export class NgTableActiveFiltersComponent {
  protected readonly table = inject(NG_TABLE);
}
