import {ChangeDetectionStrategy, Component, inject, ViewEncapsulation} from '@angular/core';
import {NG_TABLE} from './table-host.token';
import {NgTableIconComponent} from '../ng-table-icon.component';
import {NgTableMenuComponent, NgTableMenuTriggerDirective} from '../ng-table-menu';

/** Panneau de regroupement : puces des niveaux, dépôt de colonnes. Partie du gabarit de `ng-table` : lit la table où elle est posée. */
@Component({
  selector: 'ng-table-group-panel',
  imports: [NgTableIconComponent, NgTableMenuComponent, NgTableMenuTriggerDirective],
  templateUrl: './table-group-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  // Pas de boîte propre : le contenu se place comme s'il était écrit dans le gabarit de la table.
  host: {style: 'display: contents'},
})
export class NgTableGroupPanelComponent {
  protected readonly table = inject(NG_TABLE);
}
