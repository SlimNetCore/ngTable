import {CommonModule} from '@angular/common';
import {ColumnFilterRendererComponent} from '../column-filter-renderer.component';
import {DynamicFilterHostComponent} from '../dynamic-filter-host.component';
import {NgTableCellFormatComponent} from '../ng-table-cell-format.component';
import {NgTableCheckboxComponent} from '../ng-table-checkbox.component';
import {NgTableIconComponent} from '../ng-table-icon.component';
import {NgTableMenuComponent, NgTableMenuTriggerDirective} from '../ng-table-menu';
import {NgTablePaginatorComponent} from '../ng-table-paginator.component';
import {NgTableSparklineComponent} from '../ng-table-sparkline.component';
import {NgTableTooltipDirective} from '../tooltip.directive';
import {TruncateTooltipDirective} from '../truncate-tooltip.directive';

/** Composants et directives qu'emploie le gabarit de la table. Ses parties importent chacune ce qu'elles emploient. */
export const TABLE_PART_IMPORTS = [
  CommonModule,
  NgTableMenuComponent,
  NgTableMenuTriggerDirective,
  NgTablePaginatorComponent,
  NgTableCheckboxComponent,
  NgTableIconComponent,
  NgTableTooltipDirective,
  ColumnFilterRendererComponent,
  DynamicFilterHostComponent,
  TruncateTooltipDirective,
  NgTableSparklineComponent,
  NgTableCellFormatComponent,
] as const;
