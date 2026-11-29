import {NgTemplateOutlet} from '@angular/common';
import {ChangeDetectionStrategy, Component, inject, ViewEncapsulation} from '@angular/core';
import {NG_TABLE} from './table-host.token';
import {NgTableIconComponent} from '../ng-table-icon.component';
import {NgTableMenuComponent, NgTableMenuTriggerDirective} from '../ng-table-menu';
import {NgTableTooltipDirective} from '../tooltip.directive';

/** Barre d'actions de sélection. Partie du gabarit de `ng-table` : lit la table où elle est posée. */
@Component({
  selector: 'ng-table-selection-bar',
  imports: [NgTemplateOutlet, NgTableIconComponent, NgTableMenuComponent, NgTableMenuTriggerDirective, NgTableTooltipDirective],
  templateUrl: './table-selection-bar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  // Pas de boîte propre : le contenu se place comme s'il était écrit dans le gabarit de la table.
  host: {style: 'display: contents'},
})
export class NgTableSelectionBarComponent {
  protected readonly table = inject(NG_TABLE);
}
