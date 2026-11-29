import {ChangeDetectionStrategy, Component, inject, ViewEncapsulation} from '@angular/core';
import {NG_TABLE} from './table-host.token';
import {TABLE_PART_IMPORTS} from './table-part-imports';

/** Panneau de regroupement : puces des niveaux, dépôt de colonnes. Partie du gabarit de `ng-table` : lit la table où elle est posée. */
@Component({
  selector: 'ng-table-group-panel',
  imports: [TABLE_PART_IMPORTS],
  templateUrl: './table-group-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  // Pas de boîte propre : le contenu se place comme s'il était écrit dans le gabarit de la table.
  host: {style: 'display: contents'},
})
export class NgTableGroupPanelComponent {
  protected readonly table = inject(NG_TABLE);
}
