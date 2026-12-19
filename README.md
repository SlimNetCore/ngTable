# @sbourahla/ng-table

[![npm version](https://img.shields.io/npm/v/@sbourahla/ng-table)](https://www.npmjs.com/package/@sbourahla/ng-table)
[![CI](https://github.com/SlimNetCore/ngTable/actions/workflows/ci.yml/badge.svg)](https://github.com/SlimNetCore/ngTable/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@sbourahla/ng-table)](https://github.com/SlimNetCore/ngTable/blob/main/LICENSE)

**The Angular-native data grid for demanding business applications.**

Built with standalone components and signals. Local or server-side data. No Angular Material. MIT licensed, every feature included.

**[Live demo](https://slimnetcore.github.io/ngTable/demo/#/simple)** · **[Documentation](https://slimnetcore.github.io/ngTable/)** (in French) · **[Changelog](https://github.com/SlimNetCore/ngTable/blob/main/CHANGELOG.md)**

![A data grid with inline filters, row selection and pagination](https://raw.githubusercontent.com/SlimNetCore/ngTable/main/captures/overview.png)

## Features

- **Large data sets:** virtual scrolling, web worker processing, and server-side paging, sorting, filtering and grouping (tested with 1,000,000 rows on a Spring Boot backend).
- **Filtering:** per-column filters (text, number, date range, set, boolean, custom), global search, AND/OR filter builder.
- **Analysis:** multi-level grouping with totals, pivot tables, charts, tree data, master/detail.
- **Editing:** cell editing with undo, range selection, copy and paste, fill handle, row drag and drop.
- **Layout:** column pinning, resizing, reordering and visibility, saved views, side panel, card layout on small screens.
- **Export:** CSV and styled Excel files, without a third-party dependency.
- **Accessibility and i18n:** keyboard navigation and screen reader support, five languages, right-to-left.
- **Theming:** CSS variables, light and dark.

**Choosing a grid?** See [how ng-table compares](https://github.com/SlimNetCore/ngTable/blob/main/COMPARISON.md) with AG Grid, PrimeNG and TanStack Table, including where they are ahead.

## Installation

Requires **Angular 21 or 22**.

```bash
ng add @sbourahla/ng-table --locale=en
```

The built-in texts are **French by default**. `--locale=en` (or `es`, `de`, `ar`, `fr`) sets the language for the whole application. To install by hand, keep `@angular/cdk` on the same major version as `@angular/core` (`@angular/cdk@^21` on Angular 21):

```bash
npm install @sbourahla/ng-table @angular/cdk
```

```ts
// app.config.ts
import { NG_TABLE_LOCALES, provideNgTableLabels } from '@sbourahla/ng-table';

export const appConfig = {
  providers: [provideNgTableLabels(() => NG_TABLE_LOCALES['en'])],
};
```

## Quick start

```ts
import { Component, signal } from '@angular/core';
import { NgTableColumn, NgTableComponent } from '@sbourahla/ng-table';

interface User {
  id: string;
  name: string;
  email: string;
  active: boolean;
}

@Component({
  selector: 'app-users',
  imports: [NgTableComponent],
  template: `<ng-table [columns]="columns" [rows]="rows()" [paginator]="true" />`,
})
export class UsersComponent {
  readonly rows = signal<User[]>([
    { id: '1', name: 'Alice', email: 'alice@example.com', active: true },
    { id: '2', name: 'Bob', email: 'bob@example.com', active: false },
  ]);

  readonly columns: NgTableColumn<User>[] = [
    { id: 'name', header: 'Name', valueAccessor: (u) => u.name, sortable: true, filter: { type: 'text' } },
    { id: 'email', header: 'Email', valueAccessor: (u) => u.email, sortable: true },
    { id: 'active', header: 'Active', valueAccessor: (u) => u.active, filter: { type: 'boolean' } },
  ];
}
```

The component makes no network call: you provide the rows. For server-side data, set `dataMode="remote"` and send each sort, filter and page change to your API.

## Bundle size

In a new Angular application, the table adds about 505 kB raw (about 107 kB compressed) to the initial bundle. This is enough to trigger Angular's default 500 kB budget warning, so you may want to raise `budgets` in `angular.json`.

## Contributing and support

Questions and bug reports: [GitHub issues](https://github.com/SlimNetCore/ngTable/issues). Feedback from real projects is very welcome.

## License

[MIT](https://github.com/SlimNetCore/ngTable/blob/main/LICENSE)
