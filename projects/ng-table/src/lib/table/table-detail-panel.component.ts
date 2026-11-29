import {NgTemplateOutlet} from '@angular/common';
import {ChangeDetectionStrategy, Component, inject, ViewEncapsulation} from '@angular/core';
import {NG_TABLE} from './table-host.token';
import {NgTableIconComponent} from '../ng-table-icon.component';

/** Détail de ligne en panneau latéral. Partie du gabarit de `ng-table` : lit la table où elle est posée. */
@Component({
  selector: 'ng-table-detail-panel',
  imports: [NgTemplateOutlet, NgTableIconComponent],
  templateUrl: './table-detail-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  // Pas de boîte propre : le contenu se place comme s'il était écrit dans le gabarit de la table.
  host: {style: 'display: contents'},
})
export class NgTableDetailPanelComponent {
  protected readonly table = inject(NG_TABLE);
}
