# How ng-table compares

Checked on **19 December 2026** against the vendors' own pages and the npm registry. Licences and features change: follow the links before deciding, and [open an issue](https://github.com/SlimNetCore/ngTable/issues) if something here is wrong.

## In short

- **Choose ng-table** if you are on Angular 21 or 22 and need grouping, pivot, server-side data or Excel export under the MIT licence.
- **Choose AG Grid** if you need a long track record, commercial support, or an older Angular version.
- **Choose PrimeNG** if you want a whole component suite and its licence suits your company.
- **Choose TanStack Table** if you want to write all the markup and styling yourself.

## Licence and compatibility

| | ng-table | AG Grid | PrimeNG | TanStack Table |
|---|---|---|---|---|
| Version checked | 6.2.0 | 37.0.0 | 22.1.6 | 9.3.2 |
| Licence | MIT | Community: MIT. Enterprise: commercial | PrimeUI licence (free only for eligible small organisations) | MIT |
| Angular required | 21 or 22 | 21 or later | 22.1 or later | 19 or later |
| Ready-made UI | Yes | Yes | Yes | No (headless) |

## Features

"Paid" means the feature needs AG Grid Enterprise. For TanStack Table, "Logic" means the library handles the state and you build the interface.

| | ng-table | AG Grid | PrimeNG Table | TanStack Table |
|---|---|---|---|---|
| Sorting, column filters, pagination | Yes | Free | Yes | Logic |
| Virtual scrolling | Yes | Free | Yes | With TanStack Virtual |
| Server-side row model (grouped, block loading) | Yes | Paid | Not checked | No |
| Row grouping and aggregation | Yes | Paid | Grouping: yes | Logic |
| Pivot | Yes | Paid | Not in the table docs | Not listed |
| Range selection, clipboard, fill handle | Yes | Paid | Not checked | Cell selection: logic |
| CSV export | Yes | Free | Yes | Not listed |
| Excel export | Yes | Paid | No (CSV only) | Not listed |
| Set filter, advanced filter | Yes | Paid | Advanced filter: yes | Not listed |
| Tree data, master/detail | Yes | Paid | Not checked | Logic |
| Charts and sparklines | Basic | Paid (integrated charts need the Enterprise Bundle) | Separate | No |
| Side panel, status bar, context menu | Yes | Paid | Not checked | No |

## Where the others are ahead

- **Maturity.** AG Grid, PrimeNG and TanStack Table have many users and years of bug reports behind them. ng-table is new, has very few users so far, and moved through several major versions quickly.
- **Older Angular versions.** ng-table supports Angular 21 and 22 only.
- **Support.** AG Grid and PrimeUI sell support. ng-table is maintained on GitHub.
- **Charts.** AG Grid's charting goes much further than ng-table's.
- **Bundle size.** ng-table adds about 107 kB compressed to a new application. We have not measured the others the same way.

## Check the performance yourself

The [benchmark page](https://slimnetcore.github.io/ngTable/demo/#/benchmark) of the demo runs ng-table and AG Grid Community on the same data, in your browser.

## Sources

- AG Grid: [licence and pricing](https://www.ag-grid.com/license-pricing/), [Community vs Enterprise](https://www.ag-grid.com/angular-data-grid/community-vs-enterprise/)
- PrimeNG: [table](https://primeng.dev/table), [installation](https://primeng.dev/installation), [PrimeUI pricing](https://primeui.dev/pricing)
- TanStack Table: [overview](https://tanstack.com/table/latest/docs/overview), [Angular quick start](https://tanstack.com/table/latest/docs/framework/angular/quick-start)
