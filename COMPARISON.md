# How ng-table compares

Checked on **19 December 2026** (PrimeUI DataGrid added on 20 December 2026) against the vendors' own pages and the npm registry. Licences and features change: follow the links before deciding, and [open an issue](https://github.com/SlimNetCore/ngTable/issues) if something here is wrong.

## In short

- **Choose ng-table** if you are on Angular 21 or 22 and need grouping, pivot, server-side data or Excel export under the MIT licence.
- **Choose AG Grid** if you need a long track record, commercial support, or an older Angular version.
- **Choose PrimeNG Table** if you want a whole component suite and its licence suits your company.
- **Choose PrimeUI DataGrid** if you already use the Prime ecosystem and want its newer, parts-based grid, and a commercial licence is fine for you.
- **Choose TanStack Table** if you want to write all the markup and styling yourself.

## Licence and compatibility

PrimeTek has two table components for Angular: PrimeNG Table, and PrimeUI DataGrid, which is newer, separate and sold as a PRO component.

| | ng-table | AG Grid | PrimeNG Table | PrimeUI DataGrid | TanStack Table |
|---|---|---|---|---|---|
| Version checked | 6.2.0 | 37.0.0 | 22.1.6 | Alpha | 9.3.2 |
| Licence | MIT | Community: MIT. Enterprise: commercial | PrimeUI licence (free only for eligible small organisations) | Commercial only (PRO component, not in the free Community tier) | MIT |
| Angular required | 21 or 22 | 21 or later | 22.1 or later | 20, 21 or 22 | 19 or later |
| Ready-made UI | Yes | Yes | Yes | Yes (built from parts, or one tag) | No (headless) |

## Features

"Paid" means the feature needs AG Grid Enterprise. For TanStack Table, "Logic" means the library handles the state and you build the interface. For PrimeUI DataGrid, the entries come from its documentation pages only, and "Not checked" means we did not find it there.

| | ng-table | AG Grid | PrimeNG Table | PrimeUI DataGrid | TanStack Table |
|---|---|---|---|---|---|
| Sorting, column filters, pagination | Yes | Free | Yes | Yes | Logic |
| Virtual scrolling | Yes | Free | Yes | Yes, by default, up to a million rows | With TanStack Virtual |
| Server-side row model (grouped, block loading) | Yes | Paid | Not checked | Server data on demand; grouped: not checked | No |
| Row grouping and aggregation | Yes | Paid | Grouping: yes | Yes, with aggregates | Logic |
| Pivot | Yes | Paid | Not in the table docs | Pivot panel listed in the API, not checked | Not listed |
| Range selection, clipboard, fill handle | Yes | Paid | Not checked | Range and cell selection, paste of a block of cells; fill handle: not checked | Cell selection: logic |
| CSV export | Yes | Free | Yes | Yes | Not listed |
| Excel export | Yes | Paid | No (CSV only) | Yes | Not listed |
| Set filter, advanced filter | Yes | Paid | Advanced filter: yes | Not checked | Not listed |
| Tree data, master/detail | Yes | Paid | Not checked | Yes | Logic |
| Charts and sparklines | Basic | Paid (integrated charts need the Enterprise Bundle) | Separate | Trend charts in cells | No |
| Side panel, status bar, context menu | Yes | Paid | Not checked | Status bar and context menu: yes; side panel: not checked | No |

## Where the others are ahead

- **Maturity.** AG Grid, PrimeNG and TanStack Table have many users and years of bug reports behind them. ng-table is new, has very few users so far, and moved through several major versions quickly. PrimeUI DataGrid is also young: its pricing page labels it alpha.
- **Older Angular versions.** ng-table supports Angular 21 and 22 only. PrimeUI DataGrid also supports Angular 20.
- **Support.** AG Grid and PrimeUI sell support. ng-table is maintained on GitHub.
- **Charts.** AG Grid's charting goes much further than ng-table's.
- **Very large data.** PrimeUI DataGrid documents a columnar data source that sorts a million numeric rows in tens of milliseconds, measured by its authors. We have not compared it with ng-table.
- **Bundle size.** ng-table adds about 107 kB compressed to a new application. We have not measured the others the same way.

## Check the performance yourself

The [benchmark page](https://slimnetcore.github.io/ngTable/demo/#/benchmark) of the demo runs ng-table and AG Grid Community on the same data, in your browser.

## Sources

- AG Grid: [licence and pricing](https://www.ag-grid.com/license-pricing/), [Community vs Enterprise](https://www.ag-grid.com/angular-data-grid/community-vs-enterprise/)
- PrimeNG: [table](https://primeng.dev/table), [installation](https://primeng.dev/installation), [PrimeUI pricing](https://primeui.dev/pricing)
- PrimeUI DataGrid: [overview](https://angular.primeuipro.dev/datagrid), [setup](https://angular.primeuipro.dev/datagrid/getting-started/setup), [coming from PrimeNG Table](https://angular.primeuipro.dev/datagrid/coming-from-primeng-table)
- TanStack Table: [overview](https://tanstack.com/table/latest/docs/overview), [Angular quick start](https://tanstack.com/table/latest/docs/framework/angular/quick-start)
