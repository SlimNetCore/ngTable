# @sbourahla/ng-table

[![npm version](https://img.shields.io/npm/v/@sbourahla/ng-table)](https://www.npmjs.com/package/@sbourahla/ng-table)
[![npm downloads](https://img.shields.io/npm/dm/@sbourahla/ng-table)](https://www.npmjs.com/package/@sbourahla/ng-table)
[![license](https://img.shields.io/npm/l/@sbourahla/ng-table)](https://github.com/SlimNetCore/ngTable)

**A powerful and configurable Angular data table component built for modern Angular applications — no Angular Material required.**

`@sbourahla/ng-table` provides a complete, flexible data-table experience with sorting, filtering, pagination, row selection, expandable detail rows, column resizing and reordering, saved views, context menus, responsive layouts, and local or remote data modes.

Built with **Angular standalone components and signals**, with no business dependency, no mandatory i18n dependency, and no network calls performed by the component.

![ng-table overview](https://raw.githubusercontent.com/SlimNetCore/ngTable/main/captures/img.png)

## 📦 Installation

```bash
npm install @sbourahla/ng-table
```

### Peer dependencies

- `@angular/core`
- `@angular/common`
- `@angular/cdk` (sens de lecture et harnais de test ; la table elle-même est rendue sans `CdkTable` depuis la 6.0)
- `rxjs`

No additional i18n or business dependency is required.

### Installation guidée (`ng add`)

```bash
ng add @sbourahla/ng-table
ng add @sbourahla/ng-table --locale=ar      # fr | en | es | de | ar | none (défaut)
```

Le schéma ajoute `@angular/cdk` (même version majeure qu'`@angular/core`). Avec `--locale`, il enregistre `provideNgTableLabels(() => NG_TABLE_LOCALES['<langue>'])` dans les providers de l'application et pose `lang` (et `dir="rtl"` pour l'arabe) sur `<html>`. Options : `--project`, `--skip-install`. Testé avec `npm run schematics:test`.

## 🚀 Quick Start

```ts
import { Component, signal } from '@angular/core';
import {
  NgTableColumn,
  NgTableComponent
} from '@sbourahla/ng-table';

interface User {
  id: string;
  name: string;
  email: string;
  active: boolean;
}

@Component({
  standalone: true,
  imports: [NgTableComponent],
  template: `
    <ng-table
      [columns]="columns"
      [rows]="rows()"
    />
  `
})
export class UserListComponent {
  readonly rows = signal<User[]>([
    { id: '1', name: 'Alice', email: 'alice@example.com', active: true },
    { id: '2', name: 'Bob', email: 'bob@example.com', active: false }
  ]);

  readonly columns: NgTableColumn<User>[] = [
    {
      id: 'name',
      header: 'Name',
      valueAccessor: user => user.name,
      sortable: true,
      filter: { type: 'text' }
    },
    {
      id: 'email',
      header: 'Email',
      valueAccessor: user => user.email,
      sortable: true
    },
    {
      id: 'active',
      header: 'Active',
      valueAccessor: user => user.active,
      filter: { type: 'boolean' }
    }
  ];
}
```

That's it. Sorting, filtering and rendering work immediately with the default configuration.

## Fonctionnalités

- **Colonnes** : visibilité (menu intégré), ordre (drag-and-drop natif HTML5), largeur (redimensionnable + auto-fit au double-clic), templates de cellule custom
- **Tri** — sur n'importe quelle colonne marquée `sortable`
- **Filtres** par colonne — texte, nombre, date (jour unique), période (plage de dates), énuméré (select), booléen, ou un composant de filtre 100% custom ; en menu ou inline dans l'en-tête ; options chargées à la demande (`optionsLoader`) avec debounce automatique sur les champs texte
- **Sélection de lignes** (case à cocher), interne ou pilotée par le parent
- **Ligne détail** (master/detail), 3 modes (non contrôlé, par prédicat, par clé)
- **Menu contextuel** (clic droit) fourni par le parent
- **Copie rapide** d'une cellule en un clic
- **Vues sauvegardées** : l'utilisateur enregistre/active/supprime des configurations nommées (colonnes, ordre, largeurs, tri, filtres, pagination) — persistées en `localStorage` par défaut, ou déléguées entièrement au parent (API, fichier...)
- **Deux modes de données** :
  - `local` (défaut) : tri/filtre/pagination appliqués côté client, zéro requête après le chargement initial
  - `remote` : le composant affiche `rows()` tel quel et notifie chaque changement de tri/filtre via un événement combiné unique, prêt à devenir une requête serveur
- **Responsive** : bascule automatique en vue mobile condensée sous 760px

Le composant ne fait **aucun appel réseau** : `rows()` est fourni par le parent (déjà chargé, ou paginé côté serveur selon le mode).

![Vue d'ensemble : sélection de lignes, filtres inline, colonne d'actions](https://raw.githubusercontent.com/SlimNetCore/ngTable/main/captures/img_1.png)

## Typage

`NgTableComponent<T>` est générique. Dans un template, Angular infère `T` depuis `[rows]` et `[columns]`, sans rien à écrire. Les événements et les templates sont alors typés avec votre modèle :

```html
<ng-table [rows]="commandes()" [columns]="columns" (rowClick)="ouvrir($event)" />
<!-- $event est une Commande : une faute de propriété est signalée à la compilation -->
```

Pour que l'inférence fonctionne, typez vos colonnes avec votre modèle (`NgTableColumn<Commande>[]`). Côté TypeScript, `viewChild(NgTableComponent)` sans paramètre reste utilisable (`T = any`). Précisez le type pour bénéficier du typage : `viewChild.required<NgTableComponent<Commande>>(NgTableComponent)`.

## Pattern contrôlé / non-contrôlé

Convention utilisée pour plusieurs features (visibilité colonnes, ordre colonnes, filtres, sélection, expansion détail, vues) :

- l'`input()` correspondant accepte `null` comme sentinelle **"non contrôlé"** → le composant gère alors un signal interne.
- si le parent fournit une valeur non-`null`, le composant devient **contrôlé** : il n'écrit plus dans son état interne, il se contente d'émettre l'`output()` correspondant et attend que le parent renvoie la nouvelle valeur via binding.

```html
<ng-table
  [columns]="columns"
  [columnVisibility]="visibleColumns()"
  (columnVisibilityChange)="visibleColumns.set($event)"
  [rows]="rows()"
/>
```

Si `[columnVisibility]` n'est pas bindé (ou reçoit `null`), le composant gère lui-même l'état via son menu "Colonnes", sans rien demander au parent.

## Tutoriel pas à pas — toutes les options en détail

Ce tutoriel construit **progressivement** une même liste (une gestion de commandes) en activant une fonctionnalité à la fois. Chaque étape est autonome (code complet, pas de "voir plus haut"), mais elles s'enchaînent dans un ordre logique — lisez-les dans l'ordre la première fois.

### Étape 0 — Le modèle de données

```ts
export interface LigneCommande {
  produit: string;
  quantite: number;
  prixUnitaire: number;
}

export interface Commande {
  id: string;
  reference: string;
  client: string;
  statut: 'BROUILLON' | 'VALIDEE' | 'EXPEDIEE' | 'ANNULEE';
  montant: number;
  dateCommande: string; // ISO 'YYYY-MM-DD'
  urgent: boolean;
  assigneA: string;
  lignes: LigneCommande[];
}
```

### Étape 1 — Table minimale

Le strict nécessaire : `columns` + `rows`. Aucune autre option n'est obligatoire.

```ts
import {Component, signal} from '@angular/core';
import {NgTableColumn, NgTableComponent} from '@sbourahla/ng-table';

@Component({
  standalone: true,
  imports: [NgTableComponent],
  template: `<ng-table [columns]="columns" [rows]="rows()" />`,
})
export class CommandeListComponent {
  readonly rows = signal<Commande[]>([
    {id: '1', reference: 'CMD-001', client: 'Dupont SA', statut: 'VALIDEE', montant: 1240.5, dateCommande: '2026-01-12', urgent: false, assigneA: 'Alice', lignes: []},
    {id: '2', reference: 'CMD-002', client: 'Martin SARL', statut: 'BROUILLON', montant: 320, dateCommande: '2026-01-14', urgent: true, assigneA: 'Bob', lignes: []},
  ]);

  readonly columns: NgTableColumn<Commande>[] = [
    {id: 'reference', header: 'Référence', valueAccessor: (c) => c.reference},
    {id: 'client', header: 'Client', valueAccessor: (c) => c.client},
    {id: 'montant', header: 'Montant', valueAccessor: (c) => c.montant},
  ];
}
```

À ce stade : un tableau statique, sans tri ni filtre — `valueAccessor` fournit la valeur brute de chaque cellule, affichée telle quelle (`{{ cellValue }}` par défaut).

> **Mettre à jour les données** : passez un nouveau tableau (`this.commandes.set([...])`), avec un nouvel objet pour chaque ligne modifiée. La table calcule filtres, tri, recherche et valeurs affichées une fois par changement de `rows` : une ligne modifiée sur place (même objet, même tableau) n'est pas relue. Les signaux lus dans un `valueAccessor` (langue, format...) sont en revanche suivis.

### Étape 2 — Tri

Ajoutez `sortable: true` sur les colonnes triables. Le clic sur l'en-tête bascule asc → desc → aucun tri, une icône indique l'état.

```ts
readonly columns: NgTableColumn<Commande>[] = [
  {id: 'reference', header: 'Référence', valueAccessor: (c) => c.reference, sortable: true},
  {id: 'client', header: 'Client', valueAccessor: (c) => c.client, sortable: true},
  {id: 'montant', header: 'Montant', valueAccessor: (c) => c.montant, sortable: true},
  {id: 'dateCommande', header: 'Date', valueAccessor: (c) => c.dateCommande, sortable: true},
];
```

Le tri compare directement la valeur de `valueAccessor` (nombres/chaînes/dates/booléens). Si la valeur affichée diffère de la valeur à trier (ex. une date formatée en cellule mais qu'on veut trier sur la date brute), utilisez `sortValueAccessor` :

```ts
{
  id: 'dateCommande',
  header: 'Date',
  valueAccessor: (c) => formatDateFr(c.dateCommande), // affiché : "12/01/2026"
  sortValueAccessor: (c) => new Date(c.dateCommande),  // trié sur la vraie date
  sortable: true,
}
```

Écoutez `(sortChange)` si vous avez besoin de connaître le tri courant en dehors du composant (ex. pour le renvoyer au serveur en mode `remote`, voir plus loin).

**Tri multi-colonnes** : avec `[multiSort]="true"`, Maj+clic sur un en-tête (ou Maj+Entrée au clavier) ajoute la colonne comme niveau de tri supplémentaire. Répéter Maj+clic fait tourner sa direction, puis retire ce niveau. Un clic simple revient à un tri unique. Le rang de chaque niveau s'affiche à côté de la flèche, et il est inclus dans le libellé accessible du bouton (« Trié croissant, priorité 2 »).

```html
<ng-table [multiSort]="true" (sortsChange)="onSorts($event)" ... />
```

- `(sortChange)` continue d'émettre le **tri principal** seul. `(sortsChange)` émet tous les niveaux, par priorité.
- En mode `remote`, `NgTableRemoteQuery.sorts` porte tous les niveaux. `sort` reste le tri principal, pour les backends qui n'en gèrent qu'un.
- Les vues sauvegardées enregistrent tous les niveaux (`NgTableViewState.sorts`).
- Les clés de tri sont calculées une fois par ligne, pas à chaque comparaison. Le tri est stable : à égalité, l'ordre d'origine est conservé. Les cellules vides restent en fin de liste, en tri croissant comme décroissant.

### Étape 3 — Filtres par colonne

Chaque type de filtre s'active via `filter: {type: ...}`.

**Texte** (le plus courant — recherche "contient", insensible à la casse) :

```ts
{id: 'client', header: 'Client', valueAccessor: (c) => c.client, filter: {type: 'text'}}
```

**Énuméré** (`enum`, options statiques — rendu en `<ng-table-select>`, avec recherche) :

```ts
{
  id: 'statut',
  header: 'Statut',
  valueAccessor: (c) => c.statut,
  filter: {
    type: 'enum',
    options: [
      {value: 'BROUILLON', label: 'Brouillon'},
      {value: 'VALIDEE', label: 'Validée'},
      {value: 'EXPEDIEE', label: 'Expédiée'},
      {value: 'ANNULEE', label: 'Annulée'},
    ],
  },
}
```

**Booléen** :

```ts
{id: 'urgent', header: 'Urgent', valueAccessor: (c) => c.urgent, filter: {type: 'boolean'}}
```

**Date** (`type: 'date'` — un **jour unique**, sélecteur de date simple, valeur sérialisée `"YYYY-MM-DD"`) :

```ts
{id: 'dateCommande', header: 'Date', valueAccessor: (c) => c.dateCommande, filter: {type: 'date'}}
```

**Période** (`type: 'range'` — **deux bornes**, sélecteur de plage, valeur sérialisée `"YYYY-MM-DD..YYYY-MM-DD"`) :

```ts
{id: 'dateCommande', header: 'Période', valueAccessor: (c) => c.dateCommande, filter: {type: 'range'}}
```

Les deux sont filtrés nativement par `ng-table` en mode `local`, sans `filterPredicate` à écrire :

- `date` : égalité sur le jour.
- `range` : **bornes incluses**, et chaque borne peut être vide pour une plage ouverte (`"2026-02-01.."` = à partir du 1er février, `"..2026-02-01"` = jusqu'au 1er février).

La valeur de cellule peut être une chaîne ISO (`"2026-01-12"`, `"2026-01-12T08:30:00Z"`), un objet `Date`, ou toute date parsable — elle est ramenée au jour pour la comparaison.

> **Changement de comportement** — avant la séparation des deux types, `type: 'date'` affichait un sélecteur de **plage**. Une colonne qui attendait ce comportement doit désormais déclarer `type: 'range'`. À l'inverse, `type: 'date'` devient ce que son nom annonce : un jour unique.

**Nombre** (`type: 'number'`) : un champ texte (clavier décimal sur mobile) qui accepte une **expression** :

| Saisie | Signification |
|--------|---------------|
| `150` ou `=150` | égal à 150 |
| `!=0` | différent de 0 |
| `>150`, `>=150`, `<20`, `<=20` | comparaisons |
| `100..200` | entre 100 et 200, bornes incluses (`100..` ou `..200` pour une plage ouverte) |

La virgule décimale est acceptée (`>12,5`). Une saisie qui n'est pas une expression numérique retombe sur une recherche texte « contient ».

**Plage numérique** (`type: 'numberRange'`) : deux champs Min / Max, valeur sérialisée `"min..max"` (une borne peut rester vide) :

```ts
{id: 'montant', header: 'Montant', valueAccessor: (c) => c.montant, filter: {type: 'numberRange'}}
```

**Opérateur texte** : les filtres texte font un « contient » insensible à la casse. `operator` change ce comportement :

```ts
{id: 'reference', header: 'Référence', valueAccessor: (c) => c.reference,
 filter: {type: 'text', operator: 'startsWith'}}   // 'contains' (défaut) | 'equals' | 'startsWith' | 'endsWith'
```

**Enum multi-valeurs** : si l'utilisateur coche plusieurs options, une ligne correspond dès qu'elle vaut **l'une** d'elles (valeur sérialisée `"A,B"`).

Sans `filter`, une colonne n'est simplement pas filtrable (pas d'icône, pas de menu).

**Filtrage custom** — si le filtrage "contient/égalité" par défaut ne convient pas (ex. filtrer sur un total calculé, ou sur plusieurs champs à la fois), fournissez `filterPredicate` : il remplace entièrement la logique de filtrage de cette colonne (le `type`/`options` du `filter` restent utilisés pour l'UI, seule la logique de correspondance change) :

```ts
{
  id: 'montant',
  header: 'Montant',
  valueAccessor: (c) => c.montant,
  filter: {type: 'text', placeholder: '> 1000'},
  filterPredicate: (row, filterValue) => {
    const threshold = Number(filterValue.replace('>', '').trim());
    return !Number.isNaN(threshold) && row.montant > threshold;
  },
}
```

### Filtre par ensemble de valeurs (`type: 'set'`)

Pour une colonne qui a peu de valeurs distinctes (statut, client, zone), le filtre `set` affiche une case par valeur, avec son effectif, une recherche et « (Tout sélectionner) » :

```ts
{id: 'client', header: 'Client', valueAccessor: (c) => c.client, filter: {type: 'set'}}
```

- Les valeurs viennent des lignes elles-mêmes (mode local), triées naturellement, **cellules vides comprises** (« (Vides) ») ; une date est représentée par son jour `YYYY-MM-DD`. Au-delà de 10 000 valeurs distinctes la liste est tronquée et la recherche prend le relais (300 cases affichées à la fois).
- Tout cocher revient à ne pas filtrer. La valeur du filtre est un **tableau JSON** des clés cochées (`["Nord","Sud, Est",""]`) : une valeur peut contenir une virgule, contrairement à l'`enum` (CSV). `[]` ne garde aucune ligne.
- La barre des filtres actifs résume le choix (`Dupont SA, Martin SARL, Petit Commerce +2`).
- En mode `remote`, la table n'a qu'une page : fournissez les valeurs par `filter.options` (ou `optionsLoader`) ; elles s'affichent sans effectif, et le serveur reçoit la valeur JSON dans `NgTableRemoteQuery.filters`. Côté Spring, déclarez la colonne `NgTableColumn.of("client").filter(SET)` : `NgTableJpaSearch` lit le tableau JSON (`IN (...)`, plus `IS NULL` pour la valeur vide ; `[]` ne garde rien ; autre chose qu'un tableau de chaînes : 400).
- Pour un filtre sur mesure, `compileSetMatcher`, `parseSetFilter`, `serializeSetFilter` et `distinctSetValues` sont dans `set-filter.ts` ; le composant est exporté (`NgTableSetFilterComponent`).
- Textes : `labels.selectAll`, `labels.blanks`, `labels.setFilterTruncated`.
### Étape 4 — Filtres en ligne (inline) vs en menu

Par défaut, chaque colonne filtrable affiche une icône dans l'en-tête ouvrant un mini-menu. Pour afficher le filtre **directement** dans l'en-tête (pas de clic nécessaire) :

```html
<ng-table [columns]="columns" [rows]="rows()" [inlineFilters]="true" />
```

Pour ne rendre inline que certaines colonnes (les autres restent en mode menu) :

```html
<ng-table [inlineFilters]="true" [inlineFilterColumnIds]="['reference', 'client', 'statut']" ... />
```

### Étape 5 — Options de filtre chargées à la demande

Pour une colonne `enum` dont les options viennent d'une API (ex. la liste des personnes assignables), utilisez `optionsLoader` au lieu de `options` — chargé au premier affichage du filtre (menu ouvert, ou immédiatement si `inlineFilters=true`), avec mémoïsation (un seul chargement par colonne) :

```ts
{
  id: 'assigneA',
  header: 'Assigné à',
  valueAccessor: (c) => c.assigneA,
  filter: {
    type: 'enum',
    optionsLoader: () => this.usersApi.list().pipe(
      map((users) => users.map((u) => ({value: u.id, label: u.nom}))),
    ),
  },
}
```

`optionsLoader` accepte un `Observable` ou une `Promise`. Pendant le chargement, un spinner s'affiche dans le menu ; en cas d'erreur ou de liste vide, un message s'affiche (personnalisable via `labels.refOptionsLoading`/`refOptionsEmpty`/`refOptionsLoadError`, voir l'étape sur la personnalisation des textes).

### Étape 6 — Filtre 100% custom

Pour un filtre dont l'UI ne correspond à aucun `type` standard (ex. un slider de montant, un multi-select spécifique), fournissez `component` : `ng-table` instancie ce composant à la place du renderer standard. Contrat minimal : `@Input() value: string` + `@Output() valueChange: EventEmitter<string>`.

```ts
@Component({
  standalone: true,
  template: `<input type="number" [value]="value" (input)="valueChange.emit($any($event.target).value)" />`,
})
export class MontantMinFilterComponent {
  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();
}
```

```ts
{
  id: 'montant',
  header: 'Montant',
  valueAccessor: (c) => c.montant,
  filter: {component: MontantMinFilterComponent, componentInputs: {step: 50}},
  filterPredicate: (row, value) => !value || row.montant >= Number(value),
}
```

`componentInputs` passe des `@Input()` additionnels au composant custom (ici `step`).

### Étape 6ter — Filtre avancé (conditions ET / OU)

Les filtres de colonnes se combinent tous par « ET ». Pour « (Validée OU Expédiée) ET montant > 5 000 », utilisez le filtre avancé :

```html
<ng-table-filter-builder [columns]="columns" [(filter)]="filtre" />
<ng-table [columns]="columns" [rows]="rows" [(advancedFilter)]="filtre" />
```

```ts
filtre = signal<NgTableFilterGroup | null>({
  operator: 'and',
  children: [
    {operator: 'or', children: [{columnId: 'statut', value: 'Validée'}, {columnId: 'statut', value: 'Expédiée'}]},
    {columnId: 'montant', value: '>5000'},
  ],
});
```

- **Une condition** = une colonne et une saisie, lue **comme le filtre de cette colonne** : `>5000`, `10..50`, `Validée,Annulée`, un texte. `not: true` l'inverse (« sauf »).
- **Un groupe** = `and` (toutes les conditions) ou `or` (au moins une), et peut contenir d'autres groupes. Le constructeur en propose trois niveaux.
- **Ce qui ne contraint rien est ignoré** : saisie vide, colonne inconnue, groupe vide.
- Le filtre avancé **s'ajoute** aux filtres de colonnes et à la recherche globale. « Réinitialiser les filtres » l'efface aussi.
- **Mode `remote`** : il part dans la requête (`query.advancedFilter`, le même objet) ; c'est le serveur qui l'applique.
- **Sans le constructeur** : l'objet est simple et sérialisable, vous pouvez le fabriquer vous-même, l'enregistrer ou le mettre dans une URL. `describeAdvancedFilter(filtre, columns, {and: 'ET', or: 'OU', not: 'SAUF'})` en donne la phrase lisible ; `compileAdvancedFilter(filtre, columns)` le prédicat.
- **Vues, état et URL** : le filtre avancé est enregistré dans les vues, renvoyé par `getQueryState()`, accepté par `applyQueryState({advancedFilter})` (`null` le retire), et écrit dans l'URL par `ngTableUrlState` (paramètre `af`, en JSON). Un filtre relu d'une URL ou d'une vue est validé (`sanitizeFilterGroup`) : mal formé, il est ignoré.
- **Web Worker** : avec `[workerCompute]`, le filtre avancé se calcule dans le worker comme les filtres de colonnes, sauf s'il cite une colonne à `filterPredicate` (une fonction ne se transmet pas à un worker).

### Étape 6bis — Recherche globale

Un champ « Rechercher… » en haut à gauche de la table, qui cherche dans toutes les colonnes visibles :

```html
<ng-table [globalSearchEnabled]="true" ... />
```

- Chaque mot saisi doit apparaître dans la ligne, pas forcément dans la même colonne. Par exemple, `dupont validée` trouve le client Dupont au statut Validée.
- La casse et les accents sont ignorés : `elodie` trouve `Élodie`.
- La saisie est debouncée comme les filtres texte (`[filterDebounceMs]`). Entrée applique la recherche tout de suite ; Échap efface le champ.
- La recherche se combine aux filtres de colonnes. Elle apparaît dans la barre des filtres actifs, et « Réinitialiser les filtres » l'efface aussi.
- Elle est enregistrée dans les vues sauvegardées.

Par défaut, la recherche porte sur la valeur de `valueAccessor`. `searchable` permet de changer ça, colonne par colonne :

```ts
{id: 'actions', header: '', valueAccessor: () => '', searchable: false},          // exclue
{id: 'statut', header: 'Statut', valueAccessor: (c) => c.statut,                   // code brut "VALIDEE"...
 searchable: (c) => STATUT_LABELS[c.statut]},                                      // ...mais on cherche le libellé affiché
```

En mode `remote`, rien n'est filtré côté client. Le texte saisi part dans `remoteQueryChange` (champ `search`), à vous de le transmettre au serveur. En mode contrôlé : `[globalSearch]` et `(globalSearchChange)`.

### Étape 7 — Barre de filtres actifs + reset

Pour donner une vue d'ensemble des filtres actuellement actifs (avec suppression individuelle en un clic) :

```html
<ng-table [showActiveFiltersBar]="true" ... />
```

Le bouton "Réinitialiser les filtres" (global) est affiché par défaut ; pour le masquer :

```html
<ng-table [showResetFilters]="false" ... />
```

### Étape 8 — Rendu de cellule personnalisé

Par défaut, une cellule affiche `{{ valueAccessor(row) }}`. Pour un rendu riche (badge, icône, lien, composant), fournissez `cellTemplate` — un `ng-template` recevant `{$implicit, row, value, column}` :

```html
<ng-table [columns]="columns" [rows]="rows()" />

<ng-template #statutCell let-row>
  <span class="badge" [class.badge-danger]="row.statut === 'ANNULEE'">
    {{ row.statut }}
  </span>
</ng-template>
```

```ts
protected readonly statutCellTemplate = viewChild<TemplateRef<any>>('statutCell');

readonly columns = computed<NgTableColumn<Commande>[]>(() => [
  ...,
  {
    id: 'statut',
    header: 'Statut',
    valueAccessor: (c) => c.statut,
    cellTemplate: this.statutCellTemplate(),
  },
]);
```

(`columns` devient un `computed()` car `viewChild()` n'est disponible qu'après le premier rendu — pattern standard pour toute colonne avec `cellTemplate`.)

### Étape 8ter — Cellules prêtes à l'emploi et mise en forme conditionnelle

Pour les rendus courants, pas besoin de `cellTemplate` : déclarez `cell` sur la colonne.

```ts
columns: NgTableColumn<Commande>[] = [
  {id: 'client', header: 'Client', valueAccessor: (c) => c.client, cell: {type: 'avatar'}},
  {id: 'reference', header: 'Référence', valueAccessor: (c) => c.reference,
   cell: {type: 'link', href: (c) => '/commandes/' + c.reference}},
  {id: 'statut', header: 'Statut', valueAccessor: (c) => c.statut,
   cell: {type: 'badge', tone: {Validée: 'info', Expédiée: 'success', Annulée: 'danger'}}},
  {id: 'montant', header: 'Montant', valueAccessor: (c) => c.montant, cell: {type: 'dataBar'}},
  {id: 'avancement', header: 'Avancement', valueAccessor: (c) => c.avancement, cell: {type: 'progress'}},
  {id: 'note', header: 'Note', valueAccessor: (c) => c.note, cell: {type: 'rating'}},
  {id: 'marge', header: 'Marge', valueAccessor: (c) => c.marge, cell: {type: 'colorScale', diverging: true}},
];
```

| `type`       | Rendu                                                                 | Options                                                                                   |
|--------------|-----------------------------------------------------------------------|-------------------------------------------------------------------------------------------|
| `badge`      | Pastille autour du texte                                              | `tone` : table `{valeur: teinte}` ou fonction `(value, row)` ; `label(value, row)`        |
| `progress`   | Barre de progression et pourcentage                                   | `max` (100), `showValue` (`true`)                                                         |
| `rating`     | Étoiles, demi-étoiles arrondies                                       | `max` (5)                                                                                 |
| `link`       | Le texte devient un lien                                              | `href(row, value)` (`null` : texte simple), `external` (nouvel onglet)                    |
| `avatar`     | Pastille ronde (initiales ou image) suivie du texte                   | `image(row)`                                                                              |
| `dataBar`    | Barre proportionnelle derrière le nombre ; négatifs à gauche de zéro  | `min`, `max`, `tone`                                                                      |
| `colorScale` | Fond d'autant plus soutenu que la valeur est grande                   | `min`, `max`, `diverging` (deux teintes de part et d'autre de zéro)                       |

- **Teintes** : `neutral`, `info`, `success`, `warning`, `danger`, tirées des jetons du thème (`--ngt-primary`, `--ngt-success`, `--ngt-warning`, `--ngt-danger`). Autres réglages : `--ngt-rating-color`, `--ngt-scale-color`, `--ngt-scale-negative-color`.
- **Bornes des barres et des dégradés** : sans `min` / `max`, la table prend le minimum et le maximum de la colonne sur les lignes filtrées (mode local) ou sur les lignes reçues (mode `remote`, donc la page courante). En mode `remote` ou par blocs, donnez `min` et `max` pour que deux pages se comparent. L'axe d'une barre de données est toujours à zéro : une colonne qui va de 100 à 200 ne fait pas paraître 100 comme « vide ».
- **Accessibilité** : le texte ou le nombre reste affiché dans tous les cas ; la couleur ne porte jamais seule l'information. La note a un nom accessible (« 3.5 sur 5 », libellé `ratingLabel`), la progression le rôle `progressbar`, l'avatar est masqué aux lecteurs d'écran (le texte suit).
- **Priorités** : `sparkline` puis `cellTemplate` passent avant `cell`. Tri, filtres, recherche, copie et export continuent de lire `valueAccessor`.
- **Hors d'une table** : `<ng-table-cell-format [format]="{type: 'progress'}" [value]="72" />` (`NgTableCellFormatComponent`).

### Étape 8bis — Débordement du texte de cellule

Quand le texte d'une cellule dépasse la largeur de sa colonne, deux modes au choix via `textOverflow` :

```ts
{id: 'description', header: 'Description', valueAccessor: (c) => c.description, textOverflow: 'wrap'}
// ou, explicitement (c'est déjà le défaut) :
{id: 'reference', header: 'Référence', valueAccessor: (c) => c.reference, textOverflow: 'truncate'}
```

- `'truncate'` (défaut) : une seule ligne, coupée avec "…" ; au survol, une tooltip affiche le texte complet — mais **uniquement si le texte est réellement tronqué** (comparaison `scrollWidth`/`clientWidth`), pas de tooltip superflue sinon.
- `'wrap'` : retour à la ligne normal, la ligne du tableau s'agrandit pour accueillir le texte complet.

S'applique aussi bien à une colonne `cellTemplate` — par défaut `'truncate'`, exactement comme pour `valueAccessor` :

```ts
{id: 'notes', header: 'Notes', valueAccessor: (c) => c.notes, cellTemplate: notesCellTemplate}
// équivaut à textOverflow: 'truncate' — le rendu du template est forcé sur une seule ligne, coupé avec "…"
```

Dans ce cas, la tooltip de troncature n'est pas affichée (le rendu du template n'est pas résumable en texte simple) — seule la coupure visuelle avec "…" s'applique. Si le template doit pouvoir se répartir sur plusieurs lignes (plusieurs badges, icône + texte long...), passez explicitement `textOverflow: 'wrap'`.

**Le libellé d'en-tête aussi** : sans rien configurer, un `header` trop long pour sa colonne est coupé avec "…", avec la même tooltip au survol (même mécanisme, même variables CSS — voir "Tooltip de troncature" plus bas) affichant le titre complet, uniquement si réellement tronqué.

### Étape 9 — Copie de cellule

Affiche un bouton "copier" au survol de la cellule, avec un feedback visuel bref :

```ts
{id: 'reference', header: 'Référence', valueAccessor: (c) => c.reference, copy: true}
// ou, pour copier une valeur différente de celle affichée, avec un tooltip custom :
{id: 'reference', ..., copy: {valueAccessor: (c) => c.reference.toUpperCase(), tooltip: 'Copier la référence'}}
```

Écoutez `(cellCopied)` pour réagir (ex. afficher un snackbar) :

```html
<ng-table (cellCopied)="onCellCopied($event)" ... />
```

```ts
onCellCopied(event: NgTableCopyEvent<Commande>): void {
  this.snackBar.open(`Copié : ${event.value}`, '', {duration: 1500});
}
```

### Étape 10 — Redimensionnement et réordonnancement des colonnes

**Redimensionnement** : `resizable: true` ajoute une poignée sur la bordure droite de la colonne (glisser pour redimensionner, double-clic pour un auto-fit au contenu) :

```ts
{id: 'client', header: 'Client', valueAccessor: (c) => c.client, resizable: true, minWidthPx: 120, maxWidthPx: 400}
```

**Réordonnancement** : disponible sans rien activer — chaque en-tête a une poignée de drag-and-drop native (masquée en vue mobile). En mode non contrôlé, l'ordre est géré en interne. Pour le piloter/persister depuis le parent :

```html
<ng-table [columnOrder]="columnOrder()" (columnOrderChange)="columnOrder.set($event)" ... />
```

```ts
readonly columnOrder = signal<string[]>(['reference', 'client', 'statut', 'montant', 'dateCommande']);
```

### Étape 10bis — En-tête fixe, colonnes épinglées, densité

Pour une longue liste sans pagination, limitez la hauteur et gardez l'en-tête visible :

```html
<ng-table [maxHeight]="'60vh'" [stickyHeader]="true" [density]="'compact'" ... />
```

Pour une table large, épinglez les colonnes clés : elles restent visibles pendant le défilement horizontal.

```ts
{id: 'reference', header: 'Référence', valueAccessor: (c) => c.reference, pinned: 'left'},
{id: 'actions', header: '', valueAccessor: () => '', cellTemplate: actionsTpl, pinned: 'right'},
```

Les colonnes épinglées sont regroupées à leur bord, quel que soit l'ordre choisi par l'utilisateur. Leur ordre relatif reste respecté. Si une colonne est épinglée à gauche, la case de sélection l'est aussi.

**Colonne de référence choisie par l'utilisateur** : avec `[referenceColumnSelectable]="true"`, le menu « Colonnes » affiche une punaise à côté de chaque colonne. Un clic fixe cette colonne à gauche, en première position ; un second clic la libère. La punaise est désactivée pour une colonne masquée.

```html
<ng-table [referenceColumnSelectable]="true" [(referenceColumn)]="colonneFixe" ... />
```

`referenceColumn` vaut :
- `undefined` (défaut) : les `pinned: 'left'` déclarés sur les colonnes s'appliquent ;
- un id de colonne : cette colonne **seule** est fixée à gauche, à la place des `pinned: 'left'` déclarés. Les colonnes `pinned: 'right'` restent à droite ;
- `null` : aucune colonne fixée à gauche.

Le choix est enregistré dans les vues sauvegardées (`NgTableViewState.referenceColumnId`). Sans liaison, le composant le gère seul.

### Étape 10quater — Défilement virtuel (très longues listes)

Sans pagination, une table de 50 000 lignes crée 50 000 lignes dans le DOM : l'affichage et chaque changement deviennent lents. Avec `[virtualScroll]="true"`, seules les lignes visibles sont rendues, plus une marge de 8 lignes de chaque côté (une vingtaine en tout). La barre de défilement garde la hauteur de la liste complète.

```html
<ng-table [virtualScroll]="true" [maxHeight]="'70vh'" [rows]="cinquanteMilleLignes" ... />
```

- **Hauteur** : la zone a une hauteur fixe, `[maxHeight]` (70vh par défaut). L'en-tête y est toujours fixe.
- **Hauteur de ligne** : elle est **mesurée**, ce qui suit la densité compacte ou votre thème. Les lignes peuvent avoir des **hauteurs différentes** (ligne détail dépliée, texte sur plusieurs lignes avec `textOverflow: 'wrap'`, en-tête de groupe) : la table retient la hauteur réelle de chaque ligne qu'elle a rendue, et estime les autres à la hauteur la plus fréquente. La barre de défilement et `scrollToIndex()` en tiennent compte. Trois limites : une ligne jamais affichée n'est qu'estimée, donc la barre peut s'ajuster légèrement quand on la découvre ; les mesures repartent de zéro quand la liste change (tri, filtre, nouvelles données) ; au-delà de 15 millions de pixels de hauteur totale et en modèle par blocs, la table suppose des lignes uniformes.
- **Compatibilité** : filtres, tri, recherche, regroupement, sélection (« tout sélectionner » porte sur toutes les lignes), export et navigation clavier (`cellNavigation`) fonctionnent comme sans défilement virtuel. `displayedRows()` renvoie toujours toutes les lignes.
- **Très longues listes** : au-delà de 15 millions de px de hauteur (environ 290 000 lignes de 52 px), la barre de défilement est comprimée pour que la fin de la liste reste atteignable malgré le plafond des navigateurs (voir Étape 10sexies).

### Étape 10quinquies — Mode live (données temps réel)

Pour des données qui changent en continu (cotations, supervision, suivi de commandes...), la table ne retraite que ce qui a changé. C'est le même principe que les transactions d'AG Grid.

**Transactions.** On envoie seulement les lignes ajoutées, modifiées ou retirées, sans renvoyer tout le tableau. Elles sont retrouvées par leur clé : `rowKeyAccessor`, sinon `id`.

```ts
table = viewChild.required<NgTableComponent<Cotation>>(NgTableComponent);

this.table().applyTransaction({add: [nouvelle], update: [modifiee], remove: [{id: 42}]});

// Flux à haute fréquence : transactions regroupées, un seul recalcul et un seul rendu par lot.
socket.onmessage = (message) => this.table().applyTransactionAsync({update: JSON.parse(message.data)});
```

```html
<ng-table [rows]="cotations" [rowKeyAccessor]="cle" [virtualScroll]="true"
          [flashCells]="true" [asyncTransactionWaitMillis]="50" ... />
```

- **Ce qui est recalculé.** Seules les lignes touchées sont refiltrées. Elles sont replacées dans le résultat déjà trié par recherche dichotomique, au lieu de tout retrier. Changer un filtre, le tri ou les colonnes recalcule tout, comme avant.
- **Suspendre.** `[livePauseButton]="true"` affiche un bouton « Suspendre les mises à jour » dans la barre d'outils : un contenu qui change tout seul doit pouvoir être mis en pause par l'utilisateur (WCAG 2.2.2). `[(liveUpdatesPaused)]` expose le même état, pour le piloter ou couper aussi votre flux. En pause (mode local), un nouveau `[rows]` n'est pas reporté et les transactions attendent (`applyTransaction()` renvoie alors un résultat vide) ; à la reprise, le dernier `[rows]` et les transactions en attente sont appliqués d'un coup. L'édition de cellule reste immédiate.
- **`applyTransactionAsync(transaction, callback?)`** regroupe les transactions reçues pendant `[asyncTransactionWaitMillis]` (50 ms par défaut). `flushAsyncTransactions()` les applique tout de suite, et `(asyncTransactionsFlushed)` signale chaque lot appliqué.
- **Avec `[workerCompute]`.** Sur un grand jeu de données calculé dans le Web Worker, une transaction n'envoie au worker que les lignes modifiées, ajoutées ou retirées : il retouche ses colonnes au lieu de tout recevoir à nouveau. Le tri et le filtre sont ensuite refaits en entier dans le worker, hors du fil principal.
- **Données immuables.** Le mode live marche aussi sans transactions : à chaque nouveau tableau `[rows]`, la table compare clé par clé avec le précédent. Seules les lignes dont l'objet a changé sont retraitées. Les lignes doivent donc être de **nouveaux objets** quand elles changent (`{...ligne, prix}`). Si l'ordre du tableau change, ou qu'une ligne est insérée ailleurs qu'à la fin, tout est recalculé.
- **Surbrillance.** `[flashCells]="true"` surligne les cellules modifiées pendant `[flashDurationMs]` (1 000 ms) : vert si un nombre monte, rouge s'il baisse, bleu sinon. Colonne par colonne : `flashOnChange: true | false`. Les couleurs se règlent avec `--ngt-flash-up-bg`, `--ngt-flash-down-bg` et `--ngt-flash-change-bg`. La cellule porte l'attribut `data-ngt-flash` (`up-0`, `down-1`...) pour un style personnalisé. Si l'utilisateur a demandé moins d'animations (`prefers-reduced-motion`), il n'y a plus de fondu : la teinte et le repère s'affichent d'un coup, tiennent la durée prévue, puis disparaissent.
- **Avec `[rows]`.** Un nouveau tableau `[rows]` redevient la référence : ce qui n'y figure pas est retiré, y compris les lignes ajoutées par transaction.
- **Mode `remote`.** Le serveur est la source : les transactions y sont ignorées.

Combinez le mode live avec le défilement virtuel (`[virtualScroll]`) : seules les lignes visibles sont rendues. La page **Live** de la démo envoie jusqu'à 50 000 mises à jour par seconde sur 100 000 instruments, avec compteurs d'images par seconde et de temps par lot.

### Étape 10sexies — Modèle serveur par blocs (défilement continu sur des millions de lignes)

En mode `remote` avec pagination, l'utilisateur navigue page par page. Avec `[remoteDatasource]`, il fait défiler **toutes** les lignes du serveur d'un seul tenant. La table demande les blocs à afficher au fil du défilement. C'est l'équivalent du « Server-Side / Infinite Row Model » d'AG Grid.

```ts
readonly datasource: NgTableRemoteDatasource<Commande> = {
  // Promesse ou Observable. `request.page` = {index: n° du bloc, size: taille du bloc} :
  // un backend paginé existant (celui de l'Étape 17ter par exemple) convient tel quel.
  getRows: (request) =>
    this.http.post<{rows: Commande[]; total: number}>('/api/commandes', request)
      .pipe(map((page) => ({rows: page.rows, totalCount: page.total}))),
};
```

```html
<ng-table [dataMode]="'remote'" [remoteDatasource]="datasource" [cacheBlockSize]="100" ... />
```

- **Ce qui est chargé.** Seuls les blocs de la zone affichée (plus une marge de 8 lignes) sont demandés. En attendant, des lignes grisées animées prennent leur place. Un défilement rapide ne demande pas les blocs intermédiaires.
- **Le cache.** Il garde `[maxBlocksInCache]` blocs (50 par défaut) et oublie au-delà les moins récemment affichés. Il y a au plus `[maxConcurrentBlockRequests]` requêtes simultanées (2 par défaut).
- **Annulation.** Chaque demande porte `request.signal` (`AbortSignal`). La table le lève quand le bloc ne sert plus : tri ou filtre changé, ou zone quittée par un défilement rapide. Passez-le à `fetch(url, {signal: request.signal})` pour que le navigateur abandonne la requête ; avec une source Observable (`HttpClient`), la table se désabonne elle-même, ce qui annule la requête HTTP. Une demande annulée n'est pas une erreur : ni `(remoteBlockError)`, ni bloc en échec. Ignorer le signal est sans danger.
- **Pagination par clé.** Demander « 100 lignes à partir de la 4 999 900ᵉ » oblige beaucoup de bases à parcourir les lignes précédentes. Quand la table a en mémoire la dernière ligne du bloc précédent, elle la joint à la demande (`request.afterRow`) : le serveur peut répondre par `WHERE (tri, id) > (valeurs de afterRow) ORDER BY tri, id LIMIT 100`, qui utilise l'index. En défilant vers le haut, c'est `request.beforeRow`. Après un saut direct, ni l'une ni l'autre n'est connue : il reste `startRow`.
- **Chargement d'avance.** `[prefetchBlocks]="1"` demande, une fois la zone affichée servie, le bloc suivant dans le sens du défilement : moins de lignes d'attente quand on défile régulièrement. `0` par défaut.
- **Tri, filtres, recherche.** Changer l'un d'eux purge le cache, revient en haut de la liste et redemande les blocs visibles. Une réponse arrivée après ce changement est ignorée. `getRows` reçoit la requête complète (`sort`, `sorts`, `filters`, `search`), plus `startRow` / `endRow`. `(remoteQueryChange)` n'est pas émis dans ce mode.
- **Erreurs.** Un bloc en échec affiche « Chargement impossible » et émet `(remoteBlockError)`. Il n'est pas redemandé en boucle : `refreshRemoteDatasource()` relance le chargement, et sert aussi après une modification des données côté serveur, en gardant la position.
- **Très longues listes.** Les navigateurs plafonnent la hauteur d'un élément (environ 33 millions de px pour Chrome, 17,9 millions pour Firefox) : sans précaution, la fin d'un million de lignes serait inatteignable. Au-delà de 15 millions de px, la barre de défilement est **comprimée**, comme dans AG Grid : sa position est convertie proportionnellement en position réelle. Cela vaut aussi pour `[virtualScroll]` en local. `scrollToIndex(n)` amène la ligne `n` en haut de la zone.
- **Limites.** Pas de paginateur intégré ni de regroupement dans ce mode. La sélection et la navigation clavier portent sur les lignes chargées.

La démo **Expert** (Navigation → « Défilement continu ») le montre sur 1 000 000 de commandes, avec le serveur simulé ou le backend Spring Boot.

### Étape 10septies — Affichage partiel des colonnes (tables très larges)

Avec des dizaines ou des centaines de colonnes, `[virtualColumns]="true"` ne rend que les colonnes de la zone visible, plus 300 px de marge de chaque côté. Les colonnes épinglées sont toujours rendues. Deux colonnes d'espacement donnent sa largeur à la barre de défilement horizontale. Chaque colonne prend une largeur fixe : `widthPx`, sinon `minWidthPx`, sinon 120 px.

```html
<ng-table [virtualColumns]="true" [virtualScroll]="true" [columns]="centColonnes" ... />
```

Le modèle de vue (valeurs, textes) n'est calculé que pour les colonnes rendues. L'export, le menu « Colonnes » et les vues portent toujours sur toutes les colonnes. Limite : la navigation clavier cellule par cellule (`cellNavigation`) ne parcourt que les colonnes rendues.

### Étape 10vicies — Premiers composants sans Angular Material

Le paginateur intégré (`<ng-table-paginator>`) et les cases à cocher (`<ng-table-checkbox>`, un vrai `<input type="checkbox">`) ne sont plus ceux de Material. Conséquences à connaître en migrant :
- **Paginateur** : ses textes viennent de `[labels]` (français par défaut, `NG_TABLE_LABELS_EN` pour l'anglais) et non plus de `MatPaginatorIntl`. `NgTablePaginatorIntl` et `provideNgTablePaginatorIntl()` ont été retirés. `getPaginator()` du harnais renvoie un `NgTablePaginatorHarness`.
- **Cases à cocher** : `(checkedChange)` à la place de `(change)` quand vous utilisez `<ng-table-checkbox>` ; le harnais n'a rien changé (il lit déjà l'`<input>`).
- Les deux composants sont exportés et se thèment par les jetons `--ngt-*`.
- **Icônes** : `<ng-table-icon name="close"/>`, 29 icônes en SVG dessinées au trait, à la couleur du texte (`font-size` et `color` les règlent). Plus besoin de charger la police Material Icons pour la table ; le style est un peu plus « fil de fer » que les glyphes pleins de Material.
- **Boutons** : de simples `<button>` avec l'attribut `ngt-button`, `ngt-stroked-button`, `ngt-flat-button` ou `ngt-icon-button`, habillés par les jetons de thème (`buttons.css`).
- **Info-bulle** : `NgTableTooltipDirective` (`[ngTableTooltip]="'texte'"`), une bulle `role="tooltip"` posée dans `<body>`, ouverte au survol (300 ms) et au focus, fermée à Échap, au défilement et à la destruction ; la bulle de troncature en dérive. Les variables `--ngt-tooltip-*` n'ont pas changé ; la classe `.mat-mdc-tooltip-surface` n'existe plus, la bulle est `.ngt-tooltip`.
- **Liste déroulante** (étape 3) : `<ng-table-select>` remplace `<mat-select>` + `<mat-option>` dans les filtres énumérés et booléens. Sélection simple ou multiple (`[multiple]`), recherche intégrée (`[searchable]`), option « tout » en tête (`[allLabel]`), motif ARIA combobox + listbox (`aria-expanded`, `aria-activedescendant`, `aria-selected`), clavier complet (flèches, Début/Fin, Entrée, Espace, Échap, Tab). Le panneau est posé dans `<body>` (il échappe aux `overflow`), s'ouvre vers le haut quand il manque de place et se ferme au clic extérieur, au défilement et au redimensionnement. Le champ de recherche de `ng-table-select-filter` (basé sur `mat-form-field`) est supprimé : la recherche est dans le panneau. Les classes `.mat-mdc-select-*`, `.column-filter-select-panel` et `.panel-filter-*` n'existent plus ; le déclencheur est `.ngt-select__trigger`, le panneau `.ngt-select__panel`.
- **Menu** (étape 4) : `<ng-table-menu>` + `[ngTableMenuTriggerFor]` remplacent `<mat-menu>` + `[matMenuTriggerFor]` (colonnes, regroupement, vues, export, filtres de colonne, menu contextuel de ligne). Le panneau (`role="menu"`) est posé dans `<body>` et dans la « top layer » du navigateur (API Popover) : il passe au-dessus de tout `z-index`. Il suit son déclencheur, se ferme au clic extérieur, à `Échap`, quand le focus le quitte et quand le déclencheur est détruit ; flèches, Début et Fin parcourent les éléments. Un clic sur un `ngt-menu-item` ferme le menu sauf s'il est arrêté (`$event.stopPropagation()`). Dans vos modèles de **menu contextuel de ligne** (`[rowContextMenu]`), remplacez `mat-menu-item` par `ngt-menu-item` ; l'ancien attribut reste stylé et fonctionnel, mais n'a plus besoin de `MatMenuModule`. L'API du déclencheur reste `openMenu()`, `closeMenu()`, `menuOpen`, `updatePosition()`, `(menuOpened)`, `(menuClosed)` ; `(closed)` sur le menu. Les classes `.mat-mdc-menu-panel` / `.mat-mdc-menu-content` / `.mat-mdc-menu-item` deviennent `.ngt-menu-panel` / `.ngt-menu-content` / `[ngt-menu-item]`. Les panneaux copient l'attribut `data-ngt-theme` de leur tableau : `[theme]="'dark'"` s'applique aussi aux menus et listes.
- **Dates** (étape 5) : les filtres `date` et `range` sont des `<input type="date">` natifs (comme dans AG Grid) : calendrier, clavier et accessibilité du navigateur, format d'affichage de la langue du système, valeur toujours sérialisée `YYYY-MM-DD` / `YYYY-MM-DD..YYYY-MM-DD`. La période s'applique dès qu'une borne change (plus de boutons OK / Annuler) ; deux bornes inversées sont remises dans l'ordre, et `min` / `max` empêchent d'en choisir. Plus besoin de `MatNativeDateModule` ni de `MAT_DATE_LOCALE`. Les libellés `ok` et `cancel` de `NgTableLabels` ne sont plus utilisés par la table.
- **Tableau** (étape 6) : le moteur est le `CdkTable` du CDK (`<table cdk-table>`, `cdkColumnDef`, `cdkRowDef`...) au lieu de `mat-table` : même API, mêmes colonnes figées et en-têtes collants. Les styles de base du tableau (hauteurs de ligne 52 px / en-tête 56 px, bordures, fond) sont désormais ceux de la bibliothèque, en `:where()` pour rester surchargeables. Les classes changent : `mat-mdc-cell` → `cdk-cell`, `mat-mdc-header-cell` → `cdk-header-cell`, `mat-mdc-row` → `cdk-row`, `mat-mdc-header-row` → `cdk-header-row`, `mat-column-<id>` → `cdk-column-<id>`, `mat-mdc-table-sticky` → `cdk-table-sticky`. `@angular/material` n'est plus un peer dependency ; `NgTablePaginatorIntl` et `provideNgTablePaginatorIntl()` sont retirés de l'API publique.
- **Il ne reste aucun composant Angular Material dans la bibliothèque.**

### Étape 10novodecies — Thème : jetons CSS et thème sombre

Tous les styles de la bibliothèque lisent des **jetons de conception** `--ngt-*`. Redéfinissez-en un sur n'importe quel ancêtre (`:root`, un conteneur, l'élément `ng-table` lui-même) et il s'applique, y compris aux menus et filtres qui s'ouvrent en surcouche :

```css
:root {
  --ngt-primary: #7c3aed;        /* accent : tri actif, focus, sélection */
  --ngt-surface: #fffdf8;        /* fond du tableau et des panneaux */
  --ngt-border: rgba(0, 0, 0, .1);
}
```

| Jeton | Rôle | Clair | Sombre |
|-------|------|-------|--------|
| `--ngt-primary` | Accent | `#2f6fa8` | `#7fb4d6` |
| `--ngt-primary-soft`, `--ngt-primary-outline` | Fond léger / contour de l'accent | | |
| `--ngt-text`, `--ngt-text-muted` | Texte principal / secondaire | `#14212b`, `#5f7080` | `#e7edf3`, `#93a4b4` |
| `--ngt-border`, `--ngt-border-strong` | Séparateurs / contours des champs | | |
| `--ngt-surface`, `--ngt-surface-alt`, `--ngt-surface-soft` | Fonds du tableau, des lignes épinglées et totaux, des zones légères | `#ffffff`, `#f4f6f9`, `#f8fafc` | `#11171d`, `#19212a`, `#151c24` |
| `--ngt-hover-surface`, `--ngt-field-bg`, `--ngt-field-hover-bg`, `--ngt-filter-panel-bg` | Survol, champs, panneaux de filtre | | |
| `--ngt-shadow-soft` | Ombre des cartes | | |
| `--ngt-danger` | Erreurs de saisie | `#b3261e` | `#f2b8b5` |
| `--ngt-success`, `--ngt-warning` | Confirmation (vue mise à jour) / favori et avertissement | `#2e7d32`, `#c98a00` | `#7fdba3`, `#f0c15a` |
| `--ngt-on-primary` | Texte sur fond d'accent ou d'erreur (pastilles, bouton plein) | `#ffffff` | `#0b1620` |
| `--ngt-chart-1` … `--ngt-chart-8` | Palette des séries des graphiques (elle tourne sur 8 couleurs) | `#2f6fa8`, `#e07a3f`… | `#7fb4d6`, `#f0955f`… |
| `--ngt-radius-card`, `--ngt-radius-control` | Rayon des cartes et panneaux / des champs, listes et menus | `16px`, `10px` | idem |
| `--ngt-row-height`, `--ngt-header-height` | Hauteur d'une ligne / de la ligne d'en-têtes (la densité compacte remplace la première) | `48px`, `46px` | idem |
| `--ngt-row-height-compact`, `--ngt-header-height-compact` | Mêmes hauteurs en densité compacte | `36px`, `44px` | idem |
| `--ngt-radius-button` | Rayon des boutons et de la recherche (pastille par défaut ; `8px` pour des boutons carrés) | `999px` | idem |
| `--ngt-font-family`, `--ngt-font-size` | Police du tableau et de ses panneaux (celle de la page par défaut) / taille du texte des cellules | `inherit`, `0.84rem` | idem |
| `--ngt-header-font-size`, `--ngt-header-font-weight` | Taille et graisse des en-têtes | `0.8125rem`, `600` | idem |

La liste complète (38 jetons), avec les descriptions, est exportée : `NG_TABLE_TOKENS`. Un jeton défini sur `:root` ou sur un conteneur s'applique partout, y compris aux menus, listes et graphiques ; la forme des boutons, la typographie et les hauteurs de la densité compacte se règlent aussi par jetons. Les anciens noms `--app-*` (et `--mat-sys-error`) restent lus en repli : une application qui les définissait n'a rien à changer.

**Thème sombre**, de trois façons :
- `[theme]="'dark'"` sur `<ng-table>`, `<ng-table-pivot>`, `<ng-table-chart>` ou `<ng-table-sparkline>` ; `'auto'` suit `prefers-color-scheme` ; `'light'` force le clair ; `null` (défaut) ne force rien.
- La classe `ngt-dark` sur `<html>` ou `<body>` : c'est la façon de thémer **toute l'application**, y compris les menus et filtres ouverts en surcouche (ils sont rattachés à `<body>`, pas à la table).
- Appliquer `NG_TABLE_THEME_DARK` (un objet `{'--ngt-primary': '#7fb4d6', ...}`) sur le conteneur de votre choix.

Les composants de la table lisent directement les jetons `--ngt-*`. `NG_TABLE_MATERIAL_BRIDGE` (variables `--mat-sys-*`) ne sert plus qu'aux composants Angular Material de *votre* application placés dans un conteneur sombre.

Les règles du thème sombre sont dans `projects/ng-table/src/lib/theme.css`, **généré** depuis la table de jetons (`npm run theme:css`) ; `npm run theme:check` échoue si le fichier n'est pas à jour.

**Dépendances.** `ng-table` n'a plus besoin d'Angular Material : ni paquet, ni thème, ni police d'icônes. Jusqu'à la 5.x il utilisait le `CdkTable` du CDK Angular comme moteur ; depuis la 6.0 la table est rendue directement, et le CDK ne sert plus qu'au sens de lecture et au harnais de test.

### Étape 10octodecies — Benchmark face à AG Grid Community

La page `/benchmark` de la démo met `ng-table` et AG Grid Community (34.x, installé à part dans `benchmarks/`, il n'est pas livré avec la bibliothèque) côte à côte, dans le **même navigateur**, **une grille à la fois**, sur les **mêmes données** (10 000, 100 000 ou 1 000 000 de lignes) :

```bash
cd benchmarks && npm install        # une fois : installe ag-grid-community
npm start                           # à la racine, puis ouvrez http://localhost:4200/benchmark
```

Opérations mesurées : chargement, tri numérique, tri texte (valeurs distinctes), tri sur deux niveaux, filtre texte, filtre numérique, saut à 90 % de la liste, lot de 1 000 mises à jour. Chaque mesure va de l'appel de l'opération à la **fin de la deuxième image peinte** qui suit : le rendu est compté, pas seulement le calcul. On garde la médiane de 5 passages. Aucun réglage particulier pour l'une ou l'autre grille (défilement virtuel, lignes compactes, pas d'animation), et le bouton « Copier le rapport » produit un tableau Markdown avec le navigateur et le nombre de cœurs.

**Première mesure** — 1 000 000 de lignes, Chrome 153 (Windows, 8 cœurs logiques), médiane de 5 passages, fenêtre au premier plan :

| Opération | ng-table (ms) | AG Grid (ms) | Rapport |
|---|---:|---:|---:|
| Chargement des lignes (premier affichage) | 444 | 1 489 | 3,35 × |
| Tri numérique (montant) | 187 | 5 362 | 28,7 × |
| Tri texte, valeurs distinctes (référence) | 1 434 | 3 406 | 2,37 × |
| Tri sur deux niveaux (client, montant) | 406 | 7 066 | 17,4 × |
| Filtre texte « contient » | 74 | 1 737 | 23,4 × |
| Filtre numérique « > 5 000 » | 189 | 3 161 | 16,8 × |
| Saut à 90 % de la liste | 17 | 14 | 0,82 × |
| 1 000 mises à jour d'un coup (lot) | 35 | 3 715 | 105 × |

À lire avec prudence :
- **Les deux dernières lignes sont à refaire.** Dans cette première version, le filtre numérique du scénario précédent restait actif pendant « saut » et « mises à jour » (dans les deux grilles). Les scénarios remettent maintenant tri et filtres à zéro avant ces deux mesures ; le chiffre de 105 × en particulier n'est pas représentatif tant qu'il n'est pas relancé.
- **Le saut à 90 % est le seul où AG Grid est (très légèrement) devant** : 14 ms contre 17 ms, soit un écart de l'ordre d'une image.
- Ce sont les réglages par défaut d'AG Grid Community. Il offre des options (traitement asynchrone des transactions `applyTransactionAsync`, tampon de lignes...) que ce benchmark n'explore pas ; ng-table de son côté trie par un tri par base spécialisé (étape 10sexdecies). Un écart de 28 × en tri numérique dit surtout que cette voie est très rapide pour des colonnes de nombres, pas que toute la grille est 28 fois plus rapide.
- Une seule machine, Chrome avec l'extension Avast. Relancez la mesure chez vous avant de citer ces chiffres.

À savoir pour des chiffres honnêtes :
- **Gardez la fenêtre au premier plan.** Un onglet masqué ne peint pas d'images et ralentit les minuteurs ; la page détecte ce cas et mesure alors seulement jusqu'à la mise en page (le rapport l'indique), ce qui n'est comparable à rien d'autre.
- Les résultats dépendent de la machine : comparez les deux colonnes entre elles, pas avec un autre poste.
- Ce sont les réglages par défaut de chaque grille. AG Grid propose des options de réglage (tampon de lignes, `suppressAnimationFrame`...) que ce benchmark n'explore pas ; si vous publiez des chiffres, indiquez la version, le navigateur et la machine.

### Étape 10septdecies — Branché sur le backend Spring Boot

Tout ce qui précède se démontre aussi sur un vrai serveur : `examples/spring-boot-backend` (H2 en mémoire, JPA). Lancez-le (`mvnw.cmd spring-boot:run`), puis dans la démo :

| Page | Ce que Spring Boot fournit |
|------|----------------------------|
| **Expert** → *Spring Boot* | Pages et **modèle par blocs** (`POST /api/commandes/search`), export, **édition de cellules** (`PATCH /api/commandes/{id}` : le serveur valide le montant et le statut, la table se recharge avec sa valeur), mini-graphiques (`tendance`), barre d'état, panneau latéral, plage de cellules |
| **Live** → *Spring Boot (SSE)* | Instantané `GET /api/quotes?size=N`, puis flux de transactions en Server-Sent Events `GET /api/quotes/stream?size=N&rate=R` (un paquet toutes les 100 ms), appliquées par `applyTransactionAsync` |
| **Analyse** → *Spring Boot* | **Pivot calculé par la base** (`POST /api/commandes/pivot` : un `GROUP BY` JPA, totaux recombinés), arbre de 5 096 dossiers à plat (`GET /api/dossiers`, `[treeParent]`), commandes avec mini-graphiques |

Le pivot serveur reçoit exactement `PivotServerRequest` (`rows`, `columns`, `values`, `columnSort`, `filters`) : les champs sont désignés par leur identifiant et validés contre une liste blanche (`client`, `statut`, `mois`, `urgent` ; mesure `montant`), jamais utilisés tels quels dans une requête. Les filtres et la recherche de la table restreignent le pivot aux mêmes lignes. Au-delà de 20 000 groupes le serveur répond 400. Détail des classes dans `examples/spring-boot-backend/README.md`.

### Calcul en Web Worker (grands jeux de données)

Au-delà de quelques centaines de milliers de lignes, un tri de texte ou un filtre bloque le fil principal (la saisie et le défilement se figent). `[workerCompute]` déplace le **tri, les filtres et la recherche globale** dans un Web Worker :

```html
<ng-table [columns]="columns" [rows]="rows" [workerCompute]="true" [workerThreshold]="200000"
          (computing)="busy.set($event)"/>
```

- **Pivot** : `<ng-table-pivot [workerCompute]="true">` calcule aussi le tableau croisé dans le worker au-delà de `[workerThreshold]` lignes. Les valeurs des champs partent une fois ; changer d'agrégat ou permuter lignes et colonnes ne renvoie que la configuration.
- **Comment** : un worker ne reçoit pas de fonctions. La table lui envoie les **colonnes de valeurs** (les résultats des accesseurs ; les colonnes numériques partent en `Float64Array`, transférées sans copie), **une seule fois par jeu de données**. Le worker y exécute les mêmes modules que le fil principal (filtres compilés, tri par base, recherche) et renvoie l'ordre des lignes retenues. Les tris et filtres suivants n'envoient plus que quelques réglages.
- **Pendant le calcul**, l'ancien résultat reste affiché sous l'indicateur d'attente (`aria-busy`), la table reste utilisable ; `(computing)` signale le début et la fin. Une demande plus récente remplace celle en cours.
- **S'applique** en mode local, sans données arborescentes, quand le nombre de lignes atteint `[workerThreshold]` (100 000 par défaut). Un filtre à `filterPredicate` (fonction) se calcule sur le fil principal.
- **Données vivantes** : chaque transaction recalcule tout dans le worker. Pour un flux d'écritures fréquentes, gardez le calcul sur le fil principal (pipeline incrémental) : il fusionne 1 000 mises à jour sur 1 000 000 de lignes en quelques millisecondes.
- **Échec** (CSP interdisant les `Blob`, plantage du worker) : la table revient d'elle-même au fil principal, avec un avertissement dans la console. Avec une politique de sécurité stricte, fournissez votre worker par `[computeWorkerFactory]` : il doit exécuter `ng-table.worker` (le fichier est dans les sources de la bibliothèque).
- **Coût sur le fil principal**, mesuré sur 1 000 000 de lignes (Node, machine de développement) : extraire et empaqueter une colonne numérique ~40 ms, une colonne de textes ~155 ms (les textes partent en **un seul tampon** UTF-8 transféré sans copie ; les copier un par un coûtait ~560 ms), puis reconstituer les lignes triées ~20 à 80 ms. Le tri lui-même (0,2 à 2,5 s selon la colonne et le nombre de valeurs distinctes) se fait dans le worker ; un second tri sur une colonne déjà envoyée ne coûte plus que ses ~80 ms. La page `/benchmark` a un banc « Calcul en Web Worker » qui mesure le gel du fil principal avec et sans worker.
- Le worker est livré **empaqueté dans la bibliothèque** (une source JavaScript de 12 Ko chargée dans un `Blob`, générée par `npm run worker:bundle`) : aucune configuration de l'application.
### Étape 10sexdecies — Performances sur de gros volumes

Mesures sur **1 000 000 de lignes** en mémoire (poste de développement ; `PERF_ROWS=1000000 npm run test:ci` les rejoue, 200 000 lignes par défaut). Chaque temps comprend le chargement des lignes dans la table (de 300 à 500 ms à lui seul pour un million) :

| Opération | Avant | Maintenant |
|-----------|------:|-----------:|
| Tri numérique ou date | 2,7 s | 0,35 – 0,65 s |
| Tri sur deux niveaux | 3,1 s | 0,4 – 0,8 s |
| Tri texte, valeurs peu nombreuses (statut) | 1,6 s | 0,3 – 0,4 s |
| Tri texte, un million de valeurs distinctes (références) | 6,4 s | 1,0 – 2,4 s |
| Filtre texte, nombre, liste, période, booléen | 0,5 – 1,1 s | 0,2 – 0,45 s |
| Pivot (2 champs × 1 colonne pivot) | 1,0 s | 0,2 – 0,3 s |
| Graphique de 1 000 000 de points (courbe ou barres) | débordement de la pile | 35 – 70 ms |
| Lot de 1 000 mises à jour live sur 100 000 lignes | 12 ms | 6 – 8 ms |

Ce qui a changé :

- **Tri par base (radix)** : chaque niveau de tri devient une colonne de nombres (valeur, date, booléen, rang du texte), puis les indices sont triés par un tri par base stable, du niveau le moins important au plus important. Pas de comparateur, pas d'objet par ligne. Les mêmes règles qu'avant s'appliquent (vides en dernier dans les deux sens, égalités dans l'ordre d'origine) : un test compare le résultat à l'ancien tri sur des données aléatoires. Un niveau qu'on ne sait pas ranger en nombres (types mêlés, date invalide, `NaN`) retombe sur l'ancien tri par comparaisons.
- **Colonnes de tri en cache** : les clés d'une colonne (deux `Uint32Array`, 8 octets par ligne) sont gardées tant que le tableau de lignes ne change pas, pour 8 colonnes au plus. Le premier tri d'une colonne lit les valeurs ; les suivants (sens inversé, filtre modifié, niveau ajouté, retour à cette colonne) ne font plus que les passes du tri par base. Le sens décroissant lit les mêmes chiffres en complément, les cellules vides mises de côté pour rester en fin de liste. Quand un filtre ne retient qu'une petite part des lignes et que la colonne n'est pas en cache, seules les lignes retenues sont lues. Une transaction ou un nouveau `[rows]` vide le cache.
- **Colonnes en dictionnaire pour les filtres** : une colonne dont les valeurs se répètent (statut, client, pays... jusqu'à 4 096 valeurs distinctes) est gardée comme la liste de ses valeurs distinctes et, pour chaque ligne, le numéro de sa valeur (2 octets). Le filtre est évalué une fois par valeur distincte ; chaque ligne ne coûte plus qu'une lecture dans un tableau. Les colonnes à beaucoup de valeurs distinctes (références, montants) restent filtrées ligne par ligne.
- **Filtre plus strict : on repart du résultat précédent.** Prolonger une saisie de texte (« dup » → « dupo »), ajouter un filtre sur une autre colonne ou ajouter un mot à la recherche globale ne peut que retirer des lignes. La table refiltre alors le résultat précédent, déjà trié, au lieu de toutes les lignes, sans retrier. La reconnaissance est prudente : une saisie lisible comme un nombre (`12`, `>5`) ou un booléen, un opérateur « égal à », un `filterPredicate` ou un filtre raccourci repassent par le calcul complet.
- **Texte** : le rang d'une valeur vient d'un tri des valeurs *distinctes*. Pour les textes ASCII, la table construit des **clés de tri en octets** (chiffres comparés par valeur, casse ignorée) triées elles aussi par base ; ces clés sont **vérifiées contre `Intl.Collator`** sur un corpus avant le premier usage, et abandonnées au moindre écart : le résultat reste celui du collateur. Texte accentué ou non ASCII : le collateur, comme avant.
- **Filtres compilés** : `>5000`, `10..50`, `Validée,Annulée` ou une période sont lus *une fois* par changement de filtre au lieu d'une fois par ligne. Un test compare le prédicat compilé à l'ancien sur plus de 12 000 couples valeur / saisie.
- **Pas de travail inutile** : un recalcul complet ne construit plus ni l'index par clé ni les clés de tri du résultat ; la première fusion live qui suit les construit (une fois). La clé de ligne est lue une fois, pas un signal par ligne.
- **Pivot en une passe** : chaque ligne ne touche qu'un accumulateur par valeur ; totaux de ligne et total général se déduisent ensuite des accumulateurs (une moyenne est recombinée à partir de sommes et de nombres).
- **Graphiques** : minimum et maximum par boucle (plus de `Math.min(...)` qui faisait déborder la pile au-delà de ~100 000 points), réduction à `[maxPoints]` points qui garde pics et creux, zoom en fenêtre.
- **Recherche globale** : le texte normalisé d'une ligne est calculé une fois et mis en cache (premier passage : environ 1,2 s pour un million de lignes sur 6 colonnes, ensuite quelques dizaines de ms par saisie) ; le texte ASCII évite la décomposition Unicode.
- **Rendu** : défilement virtuel (lignes et colonnes) et modèle serveur par blocs ; le temps de rendu d'une page ne dépend pas du nombre total de lignes.

### Étape 10quindecies — Données arborescentes et maître / détail imbriqué

```html
<!-- Lignes à plat : chacune donne la clé de son parent -->
<ng-table [treeData]="true" [treeParent]="(f) => f.parentId" [rowKeyAccessor]="(f) => f.id" [treeDefaultExpanded]="1" ... />

<!-- Lignes imbriquées : [rows] ne contient que les racines -->
<ng-table [treeData]="true" [treeChildren]="(n) => n.children" ... />
```

La première colonne reçoit le retrait (`[treeIndent]`, 20 px par niveau) et un bouton déplier / replier. `[treeDefaultExpanded]` : `true` pour tout, ou un nombre de niveaux. Méthodes : `setTreeExpanded(row, bool)`, `expandAllTree()`, `collapseAllTree()` ; `(treeToggle)` à chaque changement ; Alt + → / Alt + ← sur une cellule (avec `[cellNavigation]`). `aria-level` et `aria-expanded` sont posés sur les lignes.

- **Tri** : entre frères, l'arbre reste intact. **Filtre et recherche** : une ligne reste si elle correspond ou si l'un de ses descendants correspond ; ses ancêtres sont dépliés pour la montrer. **Pagination** : sur les lignes visibles.
- **Transactions** (`applyTransaction`) : prises en compte avec `[treeParent]`. Avec `[treeChildren]` les lignes sont aplaties une fois depuis `[rows]` : modifiez `[rows]` plutôt que de passer par une transaction.
- **Performance** : l'ensemble des lignes à garder est recalculé à chaque changement de filtre ou de données (le pipeline incrémental n'est pas utilisé en mode arbre). L'index parent / enfant se construit en une passe, sans récursion, et supporte des arbres très profonds.
- **Inactif en mode arbre** : regroupement, déplacement de lignes. Un lien vers un parent inconnu fait de la ligne une racine ; un cycle est coupé.
- **Maître / détail imbriqué** : une `ng-table` dans `[detailRowTemplate]` fonctionne telle quelle (test à l'appui) : chaque ligne maître déplie son propre tableau, avec son tri et ses filtres.

### Étape 10quaterdecies — Analyse : pivot, graphiques et mini-graphiques

Trois outils, sans dépendance supplémentaire : tout est calculé dans le navigateur et dessiné en SVG. Démo : page `/analyse`.

**Tableau croisé dynamique** — `<ng-table-pivot>` est une `ng-table` dont les lignes et les colonnes viennent d'un pivot :

```html
<ng-table-pivot [rows]="ventes()" [config]="pivot" />
```
```ts
pivot: PivotConfig<Vente> = {
  rows: [{id: 'region', header: 'Région', accessor: (v) => v.region}],            // une ou plusieurs colonnes
  columns: {id: 'annee', header: 'Année', accessor: (v) => v.annee},                // chaque valeur devient une colonne
  values: [{id: 'montant', header: 'Montant', accessor: (v) => v.montant, aggregate: 'sum'}],  // sum | avg | min | max | count
  // rowTotals, grandTotal (true par défaut), totalLabel, columnSort: 'asc' | 'desc'
};
```

**Plusieurs champs en colonnes** : `columns: [annee, statut]` (ou en glissant plusieurs champs dans « Colonnes ») donne une colonne par combinaison, les valeurs du champ externe coiffant celles du champ interne ; les totaux couvrent toutes les colonnes. Colonnes groupées sous l'en-tête de la colonne pivot, colonne « Total », ligne de total général épinglée en bas. Tri, filtres, recherche, export et `[statusBar]` fonctionnent comme sur toute table. Le pivot se recalcule quand `[rows]` ou `[config]` changent. Les moyennes se calculent sur les lignes, pas sur des moyennes de moyennes. Pour brancher le pivot sur votre propre `ng-table`, `buildPivotModel(rows, config)` renvoie `{columns, rows, pinnedBottom}`; `computePivot` donne le résultat brut.

**Graphiques** — `<ng-table-chart>` dessine barres, courbes, zones, secteurs ou anneau :

```html
<ng-table #table [rangeSelection]="true" ... />
<ng-table-chart [data]="table.rangeChartData()" type="bar" title="Plage sélectionnée" />
```

`rangeChartData()` transforme la plage sélectionnée : les colonnes numériques deviennent des séries, la première colonne de texte les catégories. Vous pouvez aussi fournir vos séries : `{categories: string[], series: {name, values}[]}`. Couleurs par `--ngt-chart-1` à `--ngt-chart-8`. Accessibilité : infobulle sur chaque forme, légende qui estompe les autres séries au survol, et un tableau masqué reprend les données pour les lecteurs d'écran. `[height]` règle la hauteur, la largeur suit le conteneur.

**Mini-graphiques** — une colonne dont `valueAccessor` renvoie une série de nombres :

```ts
{id: 'tendance', header: 'Tendance', valueAccessor: (c) => c.sixDerniersMois,
 sparkline: {type: 'area' /* line | area | bar */, width: 96, height: 24, color: '#3a7ca5'},
 sortValueAccessor: (c) => c.sixDerniersMois.at(-1)}   // pour pouvoir trier
```

`<ng-table-sparkline [values]="…" type="bar" />` s'utilise aussi seul. La dernière valeur d'une courbe est marquée ; les barres négatives sont en rouge.

**Pivot composé par glisser-déposer.** Avec `[configurator]`, l'utilisateur glisse des champs entre « Champs », « Lignes », « Colonnes » et « Valeurs », et choisit l'agrégat de chaque valeur :

```html
<ng-table-pivot [rows]="ventes()" [(config)]="pivot" [dimensions]="dimensions" [measures]="mesures" [configurator]="true" />
```

`dimensions` : les champs qui peuvent être lignes ou colonne ; `measures` : ceux qu'on peut agréger. Une dimension ne va pas dans « Valeurs », une mesure ne va pas en « Lignes » ; « Colonnes » n'accepte qu'un champ ; lâcher un champ sur « Champs » le retire. Au clavier : chaque zone a une liste « + » pour ajouter un champ, « × » pour le retirer. **Depuis la table** : l'en-tête d'une colonne de `ng-table` se glisse directement dans une zone du pivot (son identifiant est celui du champ ; les colonnes qui ne sont pas des champs du pivot sont refusées au survol, une mesure n'entre pas dans « Lignes »). Les règles de composition sont des fonctions pures (`placeInLayout`, `removeFromLayout`, `configFromLayout`).

**Pivot calculé par le serveur.** Pour de gros volumes, c'est la base de données qui agrège :

```ts
pivotServeur: PivotDatasource = (request, {signal}) =>
  fetch('/api/pivot', {method: 'POST', body: JSON.stringify(request), signal}).then((r) => r.json());
// request : {rows: ['region'], columns: ['annee', 'statut'], values: [{id: 'montant', aggregate: 'sum'}], columnSort: 'asc', filters?}
// réponse : {columns?: [['2025', 'Validée'], ['2026', 'Validée']],   // un chemin par colonne
//            rows: [{labels: ['Nord'], cells: {'2025\u001fValidée': {montant: 10}, ...}, totals: {montant: 40}}], grandTotal: {cells, totals}}
// les cellules d'une ligne sont rangées sous chemin.join(PIVOT_PATH_SEPARATOR), soit « \u001f »
```
```html
<ng-table-pivot [datasource]="pivotServeur" [(config)]="pivot" [dimensions]="dimensions" [measures]="mesures" [configurator]="true" [filters]="filtres" />
```

Les champs sont envoyés par leur `id` (les `accessor` ne servent pas). Chaque changement de configuration annule la requête en cours (`AbortSignal`) et ignore sa réponse si elle arrive en retard. Pendant le calcul le tableau affiche son indicateur de chargement ; une erreur s'affiche avec un bouton « Réessayer » et émet `(pivotError)`. `pivotToServerResult(computePivot(...))` fabrique une réponse valide : utile pour un faux serveur de test.

**Zoom.** Barres, courbes et zones se zooment : glissez sur le tracé pour sélectionner une période, ou Ctrl + molette (autour du pointeur), ou les boutons + / − / ◀ / ▶ / Tout, ou le clavier (`+`, `-`, flèches, Origine) ; double-clic pour tout revoir. `(zoomChange)` émet la fenêtre `{start, end}`, `[zoomable]="false"` désactive. L'échelle verticale suit la fenêtre.

**Grandes séries.** Au-delà de `[maxPoints]` (600) points ou barres par série, chaque tranche garde son plus petit et son plus grand point : aucun pic, aucun creux ne disparaît, et le tracé reste fluide avec des centaines de milliers de valeurs. Un « ≈ » signale la réduction ; zoomer montre les points exacts.

**Limites.** Les graphiques ne sont pas interactifs au-delà de l'infobulle, de la légende et du zoom (pas d'export image) ; le pivot composé ne gère qu'une colonne pivot et pas de sous-totaux intermédiaires.

### Étape 10terdecies — Déplacer des lignes (glisser-déposer)

```html
<ng-table [rowDrag]="true" (rowMoved)="rows.set($event.rows)" [rows]="rows()" ... />
```

Une poignée (⋮⋮) en tête de chaque ligne. Glissez-la sur une autre ligne : un trait indique si la ligne sera placée avant (moitié haute) ou après (moitié basse). Au clavier, **Alt + ↑ / ↓** sur la poignée monte ou descend la ligne d'un cran. La zone défile toute seule quand on glisse près de son bord.

- **La table ne réordonne pas vos données.** `(rowMoved)` donne `{row, target, position, fromIndex, toIndex, rows}` : `rows` est la liste complète dans le nouvel ordre, à réinjecter dans `[rows]`. Les éditions de cellules et les transactions déjà appliquées y sont comprises.
- **Actif** en mode local, sans tri ni regroupement (l'ordre est alors celui de `[rows]`). Avec un tri ou un regroupement, les poignées restent visibles mais inactives, et leur info-bulle dit pourquoi (libellés `rowDragBlockedSorted`, `rowDragBlockedGrouped`) ; elles redeviennent actives dès que le tri ou le regroupement est retiré. Avec un filtre, l'ordre complet est calculé par rapport aux lignes visibles. Les lignes épinglées n'ont pas de poignée.
- `moveRow(row, target, 'before' | 'after')` fait la même chose par programme. Un lecteur d'écran annonce la nouvelle position.

### Étape 10duodecies — Barre d'état et panneau latéral

```html
<ng-table [statusBar]="true" [sidePanel]="true" [rangeSelection]="true" ... />
```

- **Barre d'état** : « 1 250 sur 10 000 lignes » (filtrées / total, en mode par blocs le total connu du serveur), lignes sélectionnées, et, pour une plage de cellules, nombre, somme, moyenne, min et max des valeurs numériques.
- **Panneau latéral** : un bouton « Panneau » l'ouvre sur le côté. Onglet *Colonnes* (afficher / masquer) et onglet *Filtres* (filtres actifs, supprimables un par un ou tous). `[(sidePanelOpen)]` pilote l'ouverture, `toggleSidePanel('columns' | 'filters')` aussi. Échap le ferme.

### Étape 10undecies — Édition de cellules

Des cellules modifiables au clavier ou à la souris, avec validation, annuler / rétablir et collage dans les cellules.

```ts
{
  id: 'montant', header: 'Montant', valueAccessor: (c) => c.montant,
  editable: true,                                   // ou (row) => row.statut === 'BROUILLON'
  editor: 'number',                                 // text | number | date | select | checkbox (déduit du filtre sinon)
  // editorOptions: [{value: 'A', label: 'A'}],     // valeurs de l'éditeur « select » ; par défaut, les options du filtre
  valueSetter: (c, value) => ({...c, montant: value as number}),   // renvoie la NOUVELLE ligne
  validate: (value) => (value as number) < 0 ? 'Montant négatif' : null,
}
```

```html
<ng-table [columns]="columns" [rows]="rows" [cellNavigation]="true" [rangeSelection]="true"
          (cellEdited)="log($event)" (cellEditRejected)="warn($event)" />
```

| Geste | Effet |
|-------|-------|
| Double-clic, Entrée ou F2 | Ouvre l'éditeur (Entrée / F2 avec `[cellNavigation]`). |
| Taper un caractère sur une cellule | Ouvre l'éditeur avec ce caractère. |
| Entrée / Tab / Maj+Tab | Valide et passe à la cellule du dessous / de droite / de gauche. |
| Échap | Abandonne. La perte de focus valide ; une saisie invalide est alors abandonnée. |
| Ctrl+Z, Ctrl+Y (ou Ctrl+Maj+Z) | Défait / rétablit, depuis une cellule. |
| Case à cocher éditable | Un clic enregistre la valeur. |
| Ctrl+V sur une plage | Écrit dans les cellules éditables (`[editOnPaste]`), en **un seul lot annulable**. |

- **Données immuables.** `valueSetter` renvoie la nouvelle ligne ; en mode local la table l'applique par `applyTransaction({update})` (tri, filtre et totaux suivent, la ligne reste à sa place si la clé est stable). Sans `valueSetter`, ou en mode distant, seul `(cellEdited)` est émis : l'application enregistre (appel serveur…) et met `[rows]` à jour.
- **Validation.** Nombre (virgule ou point) et date (AAAA-MM-JJ) sont contrôlés par la table, `validate` par vous. Une saisie refusée garde l'éditeur ouvert avec son message (`role="alert"`, `aria-invalid`) et émet `(cellEditRejected)`.
- **Événements.** `(cellEdited)` : `{row, newRow, column, oldValue, newValue, source: 'edit' | 'paste' | 'undo' | 'redo'}`. `(rangePasted)` gagne `applied`, le nombre de cellules modifiées.
- **Méthodes.** `undo()`, `redo()`, `canUndo()`, `canRedo()`, `startEditing(row, columnId)`, `stopEditing(cancel?)`. `[undoRedoLimit]` (100) borne l'historique.
- **Limites.** Les lignes épinglées ne s'éditent pas. L'historique annuler / rétablir ne couvre que le mode local.

### Étape 10decies — Sélection de plage et copier-coller

Comme dans un tableur : sélectionner un rectangle de cellules, le copier vers Excel ou Google Sheets, et recevoir ce qu'on colle.

```html
<ng-table [rangeSelection]="true" [rangeCopyHeaders]="true" [cellNavigation]="true"
          (rangeCopied)="toast($event)" (rangePasted)="appliquer($event)" ... />
```

| Geste | Effet |
|-------|-------|
| Glisser, ou Maj+clic | Sélectionne le rectangle entre deux cellules. |
| Maj+flèches (avec `[cellNavigation]`) | Étend la plage depuis la cellule de départ. Une flèche seule la réduit à la cellule atteinte. |
| Ctrl+C (Cmd+C) | Copie la plage en texte tabulé, collable dans Excel et Google Sheets. |
| Ctrl+A | Sélectionne toutes les cellules de la page affichée. |
| Échap | Efface la plage. |
| Ctrl+V | Émet `(rangePasted)` avec les cellules cibles. |

- **Texte copié.** Colonnes séparées par une tabulation, lignes par un saut de ligne. Une valeur qui contient une tabulation, un saut de ligne ou un guillemet est entourée de guillemets. La valeur est celle de `exportValueAccessor`, sinon de `valueAccessor`. `[rangeCopyHeaders]` ajoute la ligne des en-têtes. Le copier passe par l'API du presse-papiers, avec un repli (`execCommand`) quand le navigateur la refuse.
- **Collage.** La table **ne modifie pas vos données** : `(rangePasted)` donne `assignments` (`{row, column, value}`, déjà limités à la grille) et le texte brut découpé en `values`. Le texte est posé à partir de la cellule en haut à gauche de la plage. Une valeur unique collée sur une plage remplit toutes ses cellules, comme dans Excel. À vous d'appliquer les valeurs (pour une colonne éditable, voir l'édition de cellules).
- **Ce qui est sélectionnable.** Les cellules de données de la page affichée : pas la colonne de cases à cocher, ni les lignes épinglées, ni les boutons des cellules (ils gardent leur clic). Un tri, un filtre, une recherche, un changement de page ou de colonnes efface la plage ; les transactions du mode live la laissent en place.
- **Méthodes.** `getSelectedRange()` (lignes, colonnes, texte), `copySelectedRange()`, `pasteIntoRange(texte)`, `selectAllCells()`, `clearRangeSelection()`.
- **Accessibilité.** Avec `[cellNavigation]`, les cellules de la plage portent `aria-selected="true"`. Sans lui, la plage se fait à la souris seulement.
- **Limites.** Pas avec `[remoteDatasource]` (les lignes ne sont chargées que par blocs). Pas de défilement automatique en glissant au bord de la zone : utilisez Maj+clic ou Maj+flèches pour une plage plus longue.

**Poignée de recopie.** Avec `[fillHandle]="true"` (en plus de `[rangeSelection]` et de colonnes éditables), un petit carré apparaît au coin de la plage. Tirez-le vers le bas, le haut, la droite ou la gauche : les valeurs de la plage sont recopiées dans l'ordre dans les cellules traversées. Si la plage contient, dans le sens de la recopie, des nombres à pas constant (`10, 20`), la suite est prolongée (`30, 40`) ; sinon les valeurs se répètent. Chaque valeur passe par `validate` (une valeur refusée laisse la cellule intacte et émet `(cellEditRejected)`), et toute la recopie forme un seul lot annulable. Au clavier : sélectionnez une plage (Maj+flèches), puis **Ctrl+D** recopie sa première ligne vers le bas et **Ctrl+R** sa première colonne vers la droite. `(cellEdited)` porte `source: 'fill'`.

### Étape 10nonies — En-têtes de colonnes groupés

Un libellé commun au-dessus de plusieurs colonnes, sur un ou plusieurs niveaux, comme les « column groups » d'AG Grid.

```ts
{id: 'nom',    header: 'Nom',    valueAccessor: (c) => c.nom,    headerGroup: ['Client', 'Identité']},
{id: 'prenom', header: 'Prénom', valueAccessor: (c) => c.prenom, headerGroup: ['Client', 'Identité']},
{id: 'mail',   header: 'E-mail', valueAccessor: (c) => c.mail,   headerGroup: ['Client', 'Contact']},
{id: 'ca',     header: 'CA',     valueAccessor: (c) => c.ca,     headerGroup: 'Finance'},   // un seul niveau
```

- `headerGroup` est un libellé, ou un chemin du plus externe au plus interne. Une ligne d'en-tête est ajoutée **par niveau**, au-dessus de celle des colonnes.
- Les colonnes **voisines** qui partagent un groupe sont fusionnées en une cellule (`colspan`). Deux groupes de même nom sous des parents différents restent distincts, et un groupe séparé par une autre colonne donne deux cellules.
- Les cellules suivent la table : colonne masquée (le groupe rétrécit, ou disparaît), colonne déplacée par glisser-déposer, colonne de sélection (cellule vide), virtualisation horizontale.
- Un groupe **ne traverse jamais** la limite des colonnes épinglées : la partie épinglée est une cellule à part, épinglée comme sa colonne, qui répète le libellé.
- Avec `[stickyHeader]` ou `[virtualScroll]`, toutes les lignes d'en-tête restent visibles. Les lignes épinglées se placent sous leur total.
- Sans `headerGroup` sur aucune colonne, la table n'ajoute aucune ligne. Limites : l'export (CSV, Excel) n'inclut pas ces lignes, et un groupe ne se déplace pas d'un bloc (les colonnes se déplacent une à une).

### Étape 10octies — Lignes épinglées en haut et en bas

Des lignes qui restent visibles pendant le défilement vertical, sous l'en-tête ou au-dessus du bas de la zone : synthèse, favoris, ligne « nouvelle saisie »...

```html
<ng-table [pinnedTopRows]="[prioritaire]" [pinnedBottomRows]="[total]" [maxHeight]="'60vh'" ... />
```

- Ce sont de vraies lignes rendues par les mêmes cellules (`cellTemplate`, `rowClassFn`, copie...). Elles sont **hors de `[rows]`** : ni filtrées, ni triées, ni paginées, ni comptées par `(filteredCountChange)`, et leur clé doit différer de celles de `[rows]`.
- Elles ne sont pas sélectionnables (pas de case à cocher), sans ligne détail, et non exportées.
- Elles s'appuient sur une zone de défilement à hauteur limitée : `[maxHeight]`, `[stickyHeader]` ou `[virtualScroll]` (70vh par défaut). Sans cela, la table n'a pas de défilement propre et elles restent à leur place naturelle.
- Le décalage sous l'en-tête et au-dessus de la ligne de totaux (`[showTotals]`) vient des hauteurs réellement mesurées : densité, thème et police sont suivis.
- Avec `[virtualScroll]` ou `[remoteDatasource]`, elles encadrent la tranche rendue et ne comptent pas dans la hauteur de la liste.
- Une ligne épinglée modifiée (un total en direct, par exemple) se met à jour en passant un nouveau tableau ou de nouveaux objets.

### Étape 10ter — Regroupement et totaux

Les lignes peuvent être regroupées par la valeur d'une colonne (mode `local`), avec un en-tête par groupe : libellé, nombre de lignes et agrégats.

```html
<ng-table [groupingEnabled]="true" [showTotals]="true" [(groupBy)]="regroupement" ... />
```

```ts
{id: 'montant', header: 'Montant', valueAccessor: (c) => c.montant, aggregate: 'sum'},     // 'sum' | 'avg' | 'min' | 'max' | 'count'
{id: 'urgent', header: 'Urgent', valueAccessor: (c) => c.urgent ? 'Oui' : 'Non',
 aggregate: (rows) => `${rows.filter((c) => c.urgent).length} urgente(s)`},              // agrégat personnalisé
{id: 'actions', header: '', valueAccessor: () => '', groupable: false},                   // absente du menu « Grouper »
```

- **Le bouton « Grouper »** propose les colonnes triables ou filtrables (`groupable` pour forcer l'un ou l'autre), plus « Tout déplier » / « Tout replier ». Le choix s'enregistre dans les vues ; `[(groupBy)]` permet de le piloter depuis le parent.
- **Le libellé d'un groupe** reprend le libellé de l'option du filtre quand il y en a une (« Validée » plutôt que `VALIDEE`). Un groupe sans valeur s'appelle « (vide) » et vient en dernier.
- **Ordre** : les groupes suivent l'ordre de leur valeur, décroissant si la table est triée à l'envers sur cette colonne. Dans un groupe, les lignes gardent le tri courant.
- **Replier un groupe** : un clic sur son en-tête, ou Entrée / Espace au clavier. L'en-tête porte `aria-expanded`.
- **Pagination** (mode local) : elle porte sur les lignes, et un groupe replié compte pour une ligne. Un groupe coupé entre deux pages garde son en-tête sur chaque page. Ses agrégats portent toujours sur **tout** le groupe. `(filteredCountChange)` suit ce même compte, pour un paginateur externe.
- **Ligne de totaux** : `[showTotals]` affiche en bas de la table les agrégats sur toutes les lignes filtrées, avec ou sans regroupement. En mode live, les sommes et moyennes sont tenues par différence à chaque lot, sans relire toutes les lignes.
- **En mode `remote`**, la table n'a qu'une page de lignes. Regrouper cette page seule donnerait des groupes coupés et des totaux faux. Le travail est donc partagé avec le serveur :
  1. `groupBy` part dans `NgTableRemoteQuery.groupBy`. Le serveur renvoie les lignes triées **d'abord** par cette colonne, puis par `sorts`.
  2. La table dessine un en-tête à chaque changement de valeur dans la page reçue. Un groupe à cheval sur deux pages a son en-tête sur chacune.
  3. `[groupSummaries]` donne **tous** les groupes, dans leur ordre, avec le nombre de lignes et les agrégats calculés sur tout le groupe. `key` est la valeur de la colonne en texte (jour `YYYY-MM-DD` pour une date, `''` si vide). Sans cette liste, l'en-tête n'affiche que le libellé (un compte limité à la page serait trompeur) et les groupes ne se replient pas.
  4. Avec `[groupSummaries]`, les groupes se replient. Replier ou déplier relance `remoteQueryChange` sur la même page, avec `collapsedGroups` (les clés repliées). Le serveur **exclut** les lignes de ces groupes : un groupe replié n'occupe aucune ligne de la pagination, et `totalCount` ne compte que les lignes des groupes dépliés. La table place l'en-tête d'un groupe replié à sa position dans la liste complète, grâce à l'ordre et aux comptes de `[groupSummaries]` (sur la dernière page s'il est en fin de liste). `count` reste le nombre total de lignes du groupe, affiché dans son en-tête.

  ```ts
  load(query: NgTableRemoteQuery) {
    this.api.commandes(query).subscribe((page) => {
      this.rows.set(page.rows);                     // triées par query.groupBy, puis par query.sorts, sans les groupes query.collapsedGroups
      this.total.set(page.total);                   // lignes des groupes dépliés seulement
      this.groupSummaries.set(page.groupSummaries); // [{key: 'VALIDEE', count: 480, aggregates: {montant: 125000}}, ...] : tous les groupes, dans l'ordre
    });
  }
  ```
  ```html
  <ng-table [dataMode]="'remote'" [groupingEnabled]="true" [groupSummaries]="groupSummaries()" (remoteQueryChange)="load($event)" ... />
  ```

### Regroupement sur plusieurs niveaux et panneau de regroupement

`[groupBy]` est le premier niveau de regroupement ; `[groupLevels]` ajoute les niveaux suivants (sous-groupes), en mode local comme en mode `remote` :

```html
<ng-table [columns]="columns" [rows]="rows" [groupingEnabled]="true" [groupPanel]="true"
          [(groupBy)]="groupBy" [(groupLevels)]="groupLevels"/>
```

- **Panneau** (`[groupPanel]`, avec `[groupingEnabled]`) : une barre au-dessus du tableau. On y **dépose un en-tête de colonne** (glisser-déposer) ou on choisit une colonne par le bouton « + » ; chaque niveau est une puce que l'on retire par sa croix et que l'on **réordonne en la glissant** sur une autre. L'ordre des puces est l'ordre des niveaux.
- Les en-têtes de sous-groupe sont **en retrait** (20 px par niveau), avec leur effectif et leurs agrégats (`NgTableColumn.aggregate`). Replier un groupe masque ses sous-groupes ; replier un sous-groupe garde son parent déplié. La pagination compte un groupe replié pour une ligne, à tous les niveaux.
- Le menu « Grouper » coche plusieurs colonnes : chacune devient un niveau, dans l'ordre où on les coche, et sa case porte le numéro de son niveau. Décocher une colonne retire son niveau ; « Aucun regroupement » les retire tous. Le bouton rappelle les niveaux en place (« Statut › Client »). `groupLevels` est enregistré dans les vues et dans `getQueryState()` / `applyQueryState()` ; il n'est pas dans l'URL de `ngTableUrlState`.
- **En mode `remote`**, les sous-groupes sont calculés par le serveur, comme le premier niveau :
  1. La requête porte `groupLevels` (les niveaux après `groupBy`, dans l'ordre). Le serveur trie par `groupBy`, puis par chaque niveau, puis par `sorts`.
  2. Chaque résumé de `[groupSummaries]` porte ses sous-groupes dans `children`, dans l'ordre, avec leur compte et leurs agrégats ; `key` y est la valeur du sous-groupe à son niveau. Le serveur peut omettre les `children` d'un groupe replié.
  3. Replier un groupe ou un sous-groupe envoie `collapsedGroupPaths` : un chemin par groupe replié, une valeur par niveau (`["VALIDEE"]` pour tout le groupe, `["VALIDEE", "Dupont SA"]` pour ce seul sous-groupe). Le serveur exclut les lignes de ces chemins de la page et du total.
  4. Avec un seul niveau, rien ne change : ni `groupLevels` ni `collapsedGroupPaths` ne sont envoyés, et `collapsedGroups` garde les valeurs repliées. Un serveur écrit pour un niveau continue de fonctionner tant que vous n'ajoutez pas de sous-niveau.

  ```json
  {"groupBy": "statut", "groupLevels": ["client"], "collapsedGroupPaths": [["VALIDEE", "Dupont SA"], ["ANNULEE"]], "page": {"index": 0, "size": 50}, ...}
  ```
  ```json
  {"rows": [...], "total": 412, "groupSummaries": [
    {"key": "ANNULEE", "count": 120, "aggregates": {"montant": 5400}, "children": null},
    {"key": "VALIDEE", "count": 480, "aggregates": {"montant": 125000}, "children": [
      {"key": "Dupont SA", "count": 68, "aggregates": {"montant": 17300}},
      {"key": "Martin SARL", "count": 412, "aggregates": {"montant": 107700}}
    ]}
  ]}
  ```
  L'exemple Spring Boot (`examples/spring-boot-backend`, Étape 17ter) le fait en JPA : un `GROUP BY` par niveau. La page Expert de la démo le montre, avec le serveur simulé ou avec Spring.
- **En défilement continu** (`[remoteDatasource]`, modèle par blocs), le regroupement fonctionne aussi, sur un ou plusieurs niveaux. La table n'a que des blocs de lignes : c'est avec les résumés de groupes qu'elle place les en-têtes dans la liste.
  1. Chaque demande de bloc porte `groupBy`, `groupLevels` et les groupes repliés, comme une requête paginée. Le serveur renvoie les lignes des groupes dépliés, triées par groupe ; `startRow` et `endRow` comptent ces lignes-là, sans les en-têtes.
  2. La demande qui porte `groupSummariesNeeded: true` (la première après un changement de tri, de filtre, de niveaux ou de groupes repliés) doit renvoyer `groupSummaries` dans `NgTableBlockResult`, au même format que `[groupSummaries]`. Sur les autres blocs, omettez-les : la table garde ceux qu'elle a, et le serveur s'épargne les `GROUP BY`.
  3. Replier ou déplier un groupe vide le cache de blocs sans quitter l'endroit affiché, et redemande les blocs visibles avec les nouveaux groupes repliés.

  ```ts
  datasource: NgTableRemoteDatasource<Commande> = {
    getRows: async (request) => {
      const page = await this.api.search(request);   // même endpoint qu'en mode paginé : page.index / page.size = le bloc
      return {rows: page.rows, totalCount: page.total, groupSummaries: request.groupSummariesNeeded ? page.groupSummaries : undefined};
    },
  };
  ```
  Une ligne détail dépliée compte dans la hauteur à faire défiler, comme en défilement virtuel local. Au-delà de 15 000 000 px (312 500 lignes de 48 px), la barre de défilement est comprimée : sa hauteur ne change plus avec le nombre de lignes, et replier un groupe ne la modifie que si la liste repasse sous ce seuil (le nombre de lignes affiché sous la table, lui, suit toujours). La molette, le doigt et le clavier y font défiler pixel pour pixel, de sorte qu'un détail déplié se parcourt en entier ; seul le curseur de la barre avance en proportion de la liste.
  Les en-têtes de groupe collants (`[stickyGroupHeaders]`) fonctionnent aussi dans ce modèle. Sans `groupSummaries`, la table ne peut pas placer les en-têtes : les lignes s'affichent triées par groupe, sans en-tête, et un avertissement est écrit dans la console en mode développement.
- **Performance du regroupement côté serveur.** Les résumés de groupes ne dépendent ni de la page, ni des groupes repliés : la table ne les redemande que s'ils ont pu changer.
  - `groupSummariesNeeded` (dans `remoteQueryChange` comme dans les demandes de blocs) vaut `false` quand on change de page, qu'on charge un bloc, ou qu'on replie ou déplie un groupe dont les sous-groupes sont connus. Le serveur peut alors ne pas les calculer ; de votre côté, gardez les résumés précédents : `if (query.groupSummariesNeeded !== false) this.groupSummaries.set(page.groupSummaries);`. Un serveur qui ignore ce drapeau et renvoie toujours les résumés reste correct.
  - Côté serveur, l'exemple Spring calcule l'arbre des groupes par **un seul** `GROUP BY` (au niveau le plus fin, les niveaux supérieurs par addition) et le garde en mémoire tant que les données ne changent pas. Le total, les résumés et la page elle-même se lisent d'après cet arbre : il dit quels groupes la page traverse, et seules leurs lignes sont lues, au lieu de trier toute la table pour en sauter le début. Un index `(colonne de regroupement, id)` par colonne regroupable évite de trier un grand groupe.
  - Côté table, composer une page ne parcourt pas tous les résumés (seulement les chemins qui mènent à un groupe replié), et les agrégats ne sont mis en forme que pour les en-têtes affichés. Mesuré avec 60 620 groupes du serveur : page composée en 0,1 ms ; disposition d'un défilement continu en 30 ms environ, refaite à chaque repli seulement.
- **Limite** : un regroupement fin sur beaucoup de lignes renvoie beaucoup de sous-groupes (un par combinaison de valeurs) : gardez les niveaux les plus fins pour la fin, ou repliez les groupes.
- Le panneau se règle par les jetons `--ngt-*` (rayon `--ngt-radius-control`, accent). Textes : `labels.groupPanelLabel`, `groupPanelHint`, `groupRemove`, `groupAdd`.
### Étape 11 — Visibilité des colonnes

Un bouton "Colonnes" (menu à cases à cocher) est présent par défaut — rien à activer. Il affiche le nombre de colonnes montrées sur le total (« Colonnes 8/10 »). En tête du menu, la case « Toutes les colonnes » les affiche toutes ou les masque toutes sauf une ; à côté de chaque colonne affichée, deux chevrons la déplacent vers le début ou la fin, et un bouton ajuste sa largeur à son contenu si elle est redimensionnable. Pour le masquer (par exemple si vous pilotez la visibilité autrement, ou ne voulez pas laisser l'utilisateur y toucher) :

```html
<ng-table [columnsMenuEnabled]="false" ... />
```

Ça ne masque QUE le bouton/menu : le mécanisme de visibilité lui-même (`visible: false` sur une colonne, ou `[columnVisibility]`/`(columnVisibilityChange)` en mode contrôlé, voir ci-dessous) continue de fonctionner normalement — utile si vous pilotez la visibilité depuis votre propre UI.

En mode non contrôlé, l'état de visibilité est géré en interne (toutes visibles par défaut, sauf `visible: false` explicite sur une colonne). Pour le piloter depuis le parent (ex. sauvegarder la préférence utilisateur) :

```html
<ng-table [columnVisibility]="visibleColumns()" (columnVisibilityChange)="visibleColumns.set($event)" ... />
```

```ts
readonly visibleColumns = signal<Record<string, boolean>>({
  reference: true,
  client: true,
  statut: true,
  montant: true,
  dateCommande: false, // masquée par défaut, activable via le menu "Colonnes"
});
```

### Étape 12 — Sélection de lignes et actions groupées

```html
<ng-table [rowSelectionEnabled]="true" (selectionChange)="onSelectionChange($event)" [rowKeyAccessor]="(row) => row.id" ... />

<button [disabled]="selectedCount() === 0" (click)="validateSelected()">
  Valider la sélection ({{ selectedCount() }})
</button>
```

```ts
readonly selectedRows = signal<Commande[]>([]);
readonly selectedCount = computed(() => this.selectedRows().length);

onSelectionChange(event: NgTableSelectionChangeEvent<Commande>): void {
  this.selectedRows.set(event.selectedRows);
}
```

`rowKeyAccessor` est recommandé dès que la sélection est utilisée, pour une clé de ligne fiable (ici `row.id`, mais utile si votre backend n'expose pas toujours un `id` stable). Mode contrôlé disponible via `[selectedRowKeys]`, symétrique au pattern de la visibilité des colonnes.

### Barre d'actions flottante sur la sélection

Quand l'utilisateur coche des lignes, une **barre flottante** apparaît en bas du tableau avec le nombre de lignes et les actions possibles. Elle s'active **seule ou avec le menu contextuel** (étape 14) : ce sont deux manières indépendantes d'agir sur les lignes (`[selectionBar]` et `[rowContextMenuEnabled]`).

```html
<ng-table [columns]="columns" [rows]="rows" [rowSelectionEnabled]="true"
          [selectionBar]="true" [selectionActions]="actions" (selectionAction)="onAction($event)"/>
```

```ts
actions: NgTableSelectionAction<Commande>[] = [
  {id: 'valider', label: 'Valider', icon: 'check', appearance: 'primary',
   when: (rows) => rows.every((c) => c.statut === 'BROUILLON'),                 // règle métier sur la sélection
   otherwise: 'disable', disabledReason: 'Seules les commandes en brouillon peuvent être validées',
   run: (rows) => this.api.valider(rows)},                                      // exécutée au clic
  {id: 'exporter', label: 'Exporter', icon: 'download'},                         // toujours possible
  {id: 'modifier', label: 'Modifier', icon: 'content_copy', maxRows: 1},         // une seule ligne : sinon masquée
  {id: 'annuler', label: 'Annuler', icon: 'close', appearance: 'danger',
   when: (rows) => rows.every((c) => c.statut !== 'EXPEDIEE')},
];
```

- **Règles métier par action** : `when(rows)` (prédicat sur les lignes sélectionnées), `minRows` (défaut 1) et `maxRows`. Une règle non respectée **masque** l'action (défaut) ou, avec `otherwise: 'disable'`, la **grise** et affiche `disabledReason` (texte ou fonction de la sélection) en info-bulle. Une règle qui lève une exception compte comme non respectée.
- **Règle d'affichage de la barre** : `[selectionBarWhen]="(rows) => rows.every(...)"` : la barre n'apparaît que si la sélection la satisfait (sinon dès qu'une ligne est cochée).
- **Apparence** : pastille « inversée » (sombre en thème clair, claire en thème sombre) qui flotte au bas de la fenêtre tant que le bas du tableau n'est pas visible, sans décaler les lignes. `appearance: 'primary'` donne un bouton plein, `'danger'` une action destructrice. Elle se règle par les jetons `--ngt-*` (rayon, accent, texte, surface) ; `prefers-reduced-motion` coupe l'animation.
- **Dans la barre** : le compteur, ✕ « Tout désélectionner » (aussi la touche Échap dans la barre), « Tout sélectionner (N) » (toutes les lignes filtrées, mode local), puis les actions. Au-delà de `[selectionBarMaxActions]` (4 par défaut), les suivantes passent dans le menu « Autres actions ». `[selectionBarTemplate]` ajoute du contenu libre (contexte : `rows`, `count`, `clear()`).
- **Place** : la barre flotte au bas de la fenêtre, par-dessus les lignes, tant que le bas de la table n'est pas à l'écran. Quand il y arrive, elle se pose sous le paginateur et ne couvre plus rien : ni la dernière ligne, ni la barre de défilement horizontale. Dans une table qui tient entière dans la fenêtre (zone de défilement propre avec `[maxHeight]` ou `[stickyHeader]`), elle est donc toujours sous le paginateur. La table grandit de la hauteur de la barre à la première sélection.
- **Retour** : `(selectionAction)` émet `{action, rows}` ; `clearSelection()` et `selectAllFiltered()` sont publiques. `icon` est un nom de `ng-table-icon` (`check`, `download`, `delete`, `close`, `file_upload`, `content_copy`...).
- **Menu contextuel** : le gabarit reçoit aussi `selectedRows` (`let-row` + `let-selectedRows="selectedRows"`) pour une action « sur la sélection ».
- **Mode distant** : les lignes sélectionnées sont celles de la page courante plus celles déjà vues quand elles ont été cochées ; une clé fournie en `[selectedRowKeys]` mais jamais affichée n'a pas de ligne associée.
- Accessibilité : `role="toolbar"` nommé, compteur annoncé (`aria-live`), action grisée en `aria-disabled` avec sa raison en info-bulle. Textes : `labels.selectionBarLabel`, `selectionCountOne`, `selectionCountMany`, `selectionClear`, `selectionSelectAll`, `selectionMore`.
### Étape 13 — Ligne détail (master/detail)

Affichez le détail d'une commande (ses lignes) sous sa ligne. Dès qu'un `[detailRowTemplate]` est fourni, la table ajoute **d'elle-même** une colonne étroite en tête, avec un bouton chevron par ligne pour déplier et replier : rien à écrire. Le clic sur la ligne bascule aussi le détail. Mode non contrôlé, le plus simple :

```html
<ng-table
  [columns]="columns"
  [rows]="rows()"
  [detailRowTemplate]="detailTpl"
  [detailRowAccordion]="true"
/>

<ng-template #detailTpl let-row>
  <table class="lignes-commande">
    @for (ligne of row.lignes; track ligne.produit) {
      <tr>
        <td>{{ ligne.produit }}</td>
        <td>{{ ligne.quantite }} × {{ ligne.prixUnitaire }} €</td>
      </tr>
    }
  </table>
</ng-template>
```

- **Bouton natif** : un chevron par ligne, qui tourne vers le bas quand le détail est ouvert. Il se manie au clavier (Tab, puis Entrée ou Espace), porte `aria-expanded` et un libellé qui suit l'état (« Afficher le détail » / « Masquer le détail », traduits dans les cinq langues ; labels `detailExpand`, `detailCollapse`, `detailColumn`). La colonne se place avant la case de sélection et reste figée avec les colonnes épinglées à gauche.
- `[detailRowToggleButton]="false"` : retire le bouton natif, si vous préférez le vôtre (appelez `toggleDetail(row)` via un `viewChild` du composant) ou le seul clic sur la ligne.
- `[detailRowAccordion]="true"` : une seule ligne dépliée à la fois.
- `[detailRowMode]="'panel'"` : le détail s'affiche dans un panneau à droite de la table plutôt que sous la ligne ; le gabarit est le même. Le panneau parcourt les lignes avec ses boutons précédent et suivant.
  Précédent et suivant amènent la ligne en vue dans la grille et passent d'une page à l'autre ; un compteur donne la position (« Ligne 3 / 120 »). Le bord du panneau se tire pour le redimensionner, et un bouton l'agrandit par-dessus la grille.
  En mode distant, `(detailPanelChange)` émet `{row, index, total}` à chaque changement de ligne : demandez alors le détail au serveur, et posez `[detailPanelLoading]` le temps de la réponse.

  ```html
  <ng-table [rows]="rows()" [columns]="columns" dataMode="remote" [paginator]="true" [totalCount]="total()"
            [detailRowTemplate]="detail" detailRowMode="panel" [detailPanelLoading]="detailLoading()"
            (remoteQueryChange)="loadPage($event)" (detailPanelChange)="loadDetail($event.row)" />
  ```
- `[detailRowToggleOnRowClick]="false"` : désactive le clic sur la ligne ; le bouton natif reste le moyen de déplier.
- `[detailRowCanExpand]="(row) => row.lignes.length > 0"` : empêche de déplier une commande sans lignes ; ces lignes n'ont pas de bouton.
- **Mode contrôlé** (`detailRowWhen` ou `expandedRowKeys`, ci-dessous) : le bouton n'écrit aucun état. Il émet `(detailToggle)` avec l'état demandé et, pour `expandedRowKeys`, la liste de clés à appliquer (`event.expandedKeys`).

Pour piloter l'expansion depuis le parent (persistance, navigation) :

```html
[rowKeyAccessor]="(row) => row.id" [expandedRowKeys]="expandedIds()" (detailToggle)="expandedIds.set($event.expandedKeys)"
```

Le bouton natif émet `(detailToggle)` avec les clés à appliquer : la ligne ci-dessus suffit.

```ts
readonly expandedIds = signal<string[]>([]);
onDetailToggle(event: NgTableDetailToggleEvent<Commande>): void {
  this.expandedIds.set(event.expandedKeys as string[]);
}
```

### Étape 14 — Menu contextuel (clic droit)

```html
<ng-table [rowContextMenuEnabled]="true" [rowContextMenuTemplate]="rowMenu" (rowContextMenu)="onRowContextMenu($event)" ... />

<ng-template #rowMenu let-row>
  <button ngt-menu-item (click)="viewOrder(row)">
    <ng-table-icon name="visibility"/><span>Voir</span>
  </button>
  <button ngt-menu-item (click)="duplicateOrder(row)">
    <ng-table-icon name="content_copy"/><span>Dupliquer</span>
  </button>
  <button ngt-menu-item [disabled]="row.statut === 'ANNULEE'" (click)="cancelOrder(row)">
    <ng-table-icon name="cancel"/><span>Annuler</span>
  </button>
</ng-template>
```

Le menu s'ouvre exactement au point de clic. `(rowContextMenu)` est émis en plus, si vous avez besoin de connaître la ligne/position en dehors du template (analytics, par exemple).

### Étape 15 — Colonne d'action mobile et responsive

Sous 760px, la table bascule automatiquement en vue condensée : toutes les colonnes disparaissent sauf celle marquée `mobileRowActions: true`, affichée pleine largeur :

```ts
{
  id: 'actions',
  header: 'Actions',
  valueAccessor: () => '',
  mobileRowActions: true,
  cellTemplate: this.actionsCellTemplate(),
}
```

Le même `cellTemplate` sert pour la cellule desktop (dans sa colonne normale) et pour la ligne d'actions mobile — pensez donc à un contenu qui reste lisible en pleine largeur (boutons empilables/`flex-wrap`).

### Étape 16 — Mode local complet, avec pagination interne

Toutes les commandes sont chargées une fois ; filtre/tri/pagination se font en mémoire, aucune requête ensuite.

**Le plus simple : le paginateur intégré.** Il n'y a rien à relier : le composant tient la page courante, revient en page 1 après un filtre, recule si les données rétrécissent, et restaure la pagination des vues.

```html
<ng-table [paginator]="true" [pageSize]="25" [pageSizeOptions]="[25, 50, 100]" [columns]="columns" [rows]="allCommandes()" />
```

Pour lire ou piloter la page depuis le parent : `[(pageIndex)]="page"` et `[(pageSize)]="taille"` (liaison bidirectionnelle).

**Avec votre propre `<mat-paginator>`** (placé ailleurs dans la page, par exemple) :

```html
<ng-table
  [dataMode]="'local'"
  [pageTrackingEnabled]="true"
  [pageIndex]="pageIndex()"
  [pageSize]="pageSize()"
  [columns]="columns"
  [rows]="allCommandes()"
  (filteredCountChange)="filteredTotal.set($event)"
  (pageIndexChange)="pageIndex.set($event)"
/>
<mat-paginator
  [length]="filteredTotal()"
  [pageIndex]="pageIndex()"
  [pageSize]="pageSize()"
  (page)="pageIndex.set($event.pageIndex); pageSize.set($event.pageSize)"
/>
```

```ts
readonly allCommandes = signal<Commande[]>([]); // chargé une fois, ex. dans ngOnInit / un effect
readonly pageIndex = signal(0);
readonly pageSize = signal(10);
readonly filteredTotal = signal(0); // toujours le total APRÈS filtrage, fourni par ng-table
```

`filteredTotal` — et non `allCommandes().length` — car ng-table est seul à connaître le nombre de lignes après filtrage.

### Étape 17 — Mode remote complet, avec un backend

Chaque changement de filtre/tri **et** chaque navigation de page déclenchent un seul appel serveur, via une méthode unique :

```html
<ng-table
  [dataMode]="'remote'"
  [pageTrackingEnabled]="true"
  [pageIndex]="pageIndex()"
  [pageSize]="pageSize()"
  [columns]="columns"
  [rows]="serverRows()"
  [filters]="columnFilters()"
  (remoteQueryChange)="fetch($event)"
/>
<mat-paginator
  [length]="total()"
  [pageIndex]="pageIndex()"
  [pageSize]="pageSize()"
  (page)="fetch({sort: currentSort(), filters: columnFilters(), page: {index: $event.pageIndex, size: $event.pageSize}})"
/>
```

```ts
readonly serverRows = signal<Commande[]>([]);
readonly total = signal(0);
readonly pageIndex = signal(0);
readonly pageSize = signal(10);
readonly columnFilters = signal<Record<string, string>>({});
readonly currentSort = signal<NgTableSortChange>({columnId: '', direction: ''});

fetch(query: NgTableRemoteQuery): void {
  this.pageIndex.set(query.page.index);
  this.pageSize.set(query.page.size || this.pageSize());
  this.columnFilters.set(query.filters);
  this.currentSort.set(query.sort);

  this.api.searchCommandes(query).subscribe((res) => {
    this.serverRows.set(res.items);
    this.total.set(res.total);
  });
}
```

Point important : `ng-table` n'applique **plus aucun** filtrage/tri local dans ce mode — `serverRows()` doit déjà être exactement la page voulue, sinon la table affichera des résultats incohérents avec les filtres visibles.

### Étape 17ter — Backend Spring Boot (JPA)

Un backend complet pour le mode `remote` : filtres, recherche globale, tri multi-colonnes, regroupement avec groupes repliés, pagination et résumés de groupes. JPA Criteria uniquement (pas de SQL écrit à la main, pas d'API Spring Data propre à une version) : testé avec **Spring Boot 3.5 et 4.1**, sur H2.

**Projet prêt à lancer** : [`examples/spring-boot-backend`](https://github.com/SlimNetCore/ngTable/tree/main/examples/spring-boot-backend) contient ce code, 100 000 commandes de démonstration et ses tests (`./mvnw spring-boot:run`, ou `mvnw.cmd` sous Windows). Avec le backend lancé, `npm start` puis http://localhost:4200/expert, **Serveur → Spring Boot**, branche la démo dessus.

#### Ce que le serveur reçoit

Branchez le serveur sur **`(remoteQueryChange)`**, pas sur `(queryStateChange)`. Les deux portent le même état, mais `remoteQueryChange` est fait pour une requête HTTP : il est émis quand il faut recharger (y compris quand on replie un groupe), et la page y est un objet.

| | `(queryStateChange)` | `(remoteQueryChange)` → serveur |
|---|---|---|
| Page | `pageIndex`, `pageSize` | `page: {index, size}` |
| Tri | `sorts` | `sorts` (+ `sort`, le premier niveau) |
| Usage | Afficher ou sauvegarder l'état (URL, store...) | Charger les données |

Exemple de corps envoyé (regroupement par statut, deux groupes repliés, trois niveaux de tri) :

```json
{
  "sort": {"columnId": "statut", "direction": "asc"},
  "sorts": [
    {"columnId": "statut", "direction": "asc"},
    {"columnId": "montant", "direction": "asc"},
    {"columnId": "dateCommande", "direction": "asc"}
  ],
  "filters": {"client": "Dupont SA,Martin SARL", "montant": ">=100", "dateCommande": "2026-01-01..2026-03-31"},
  "search": "",
  "page": {"index": 0, "size": 50},
  "groupBy": "statut",
  "collapsedGroups": ["ANNULEE", "BROUILLON"]
}
```

#### Ce que le serveur doit faire

1. **Filtrer** : `filters` associe un id de colonne à une valeur texte, dont le format dépend du `filter.type` de la colonne :

   | `filter.type` | Valeur reçue | Signification |
   |---|---|---|
   | `text`, `search`... | `dupont` | contient (ou `filter.operator` : `equals`, `startsWith`, `endsWith`), sans tenir compte de la casse |
   | `enum` / `select` | `VALIDEE,EXPEDIEE` | une des valeurs (séparées par des virgules) |
   | `set` | `["Nord","Sud, Est",""]` | une des valeurs : tableau JSON de clés (`[]` : aucune ; `""` : cellules vides) |
   | `boolean` | `true` / `false` | égalité |
   | `number` | `42`, `>100`, `<=50`, `!=0`, `10..50` | comparaison ou plage (bornes incluses, virgule décimale acceptée) |
   | `numberRange` | `10..50`, `10..`, `..50` | plage, une borne peut être vide |
   | `date` | `2026-03-15` | ce jour-là |
   | `range` | `2026-01-01..2026-03-31` | période, bornes incluses, une borne peut être vide |

2. **Chercher** : `search` est découpé en mots. Chaque mot doit apparaître dans au moins une colonne cherchable. Un `LIKE '%mot%'` ne peut pas s'appuyer sur un index ordinaire : sur une grande table, déclarez les colonnes qui prennent peu de valeurs différentes (`fewValues()` dans l'exemple : le serveur retrouve d'abord les valeurs qui contiennent le mot, puis les lignes par `IN`), comptez le total une seule fois par recherche, et donnez un index de texte à la base pour les colonnes presque uniques (trigrammes de PostgreSQL, par exemple). `[highlightSearch]` surligne le mot dans les cellules en mode `remote` comme en local : il lit le texte saisi, pas les données.
3. **Trier** : d'abord par `groupBy`, puis par chaque colonne de `groupLevels` s'il y en a (chacune dans le sens de son niveau de tri si elle est triée, croissant sinon), puis par les autres niveaux de `sorts`, puis par un identifiant unique. Sans ce dernier critère, deux lignes à égalité peuvent changer de page d'une requête à l'autre.
4. **Exclure les groupes repliés** (`collapsedGroups`, ou `collapsedGroupPaths` quand il y a plusieurs niveaux : un chemin par groupe replié) de la page **et** du total : un groupe replié n'occupe aucune ligne de la pagination.
5. **Paginer** : `page.index` (à partir de 0) et `page.size`.
6. **Résumer les groupes** (si `groupBy`) : **tous** les groupes, repliés compris, **dans l'ordre des lignes**, avec leur nombre de lignes et leurs agrégats ; avec `groupLevels`, chaque groupe porte ses sous-groupes dans `children` (voir « Regroupement sur plusieurs niveaux »). C'est ce qui permet à la table de placer l'en-tête d'un groupe replié à sa place et d'afficher son compte.

Réponse attendue :

```json
{
  "rows": [{"id": 12, "reference": "CMD-0012", "statut": "EXPEDIEE", "montant": 42.5, "dateCommande": "2026-01-12", ...}],
  "total": 1500,
  "groupSummaries": [
    {"key": "ANNULEE", "count": 500, "aggregates": {"montant": 2498450}},
    {"key": "BROUILLON", "count": 500, "aggregates": {"montant": 2500600}},
    {"key": "EXPEDIEE", "count": 500, "aggregates": {"montant": 2492500}},
    {"key": "VALIDEE", "count": 500, "aggregates": {"montant": 2496550}}
  ]
}
```

`total` ne compte que les lignes des groupes dépliés. `count` est le nombre total de lignes du groupe, affiché dans son en-tête même replié.

> **La clé d'un groupe doit être celle que calcule la table.** La table regroupe les lignes reçues d'après la valeur renvoyée par le `valueAccessor` de la colonne, et la cherche dans `groupSummaries[].key`. Il s'agit du nom de l'enum pour un enum, de `YYYY-MM-DD` pour un `LocalDate`, de `true` / `false` pour un booléen, et de `""` pour une valeur vide (NULL). Pour une colonne regroupable, le `valueAccessor` doit donc renvoyer la valeur brute du JSON (`c => c.statut`), pas un libellé (`c => c.urgent ? 'Oui' : 'Non'`). Le libellé affiché dans l'en-tête vient des `filter.options` de la colonne.

#### Côté Angular

```ts
readonly rows = signal<Commande[]>([]);
readonly total = signal(0);
readonly groupSummaries = signal<NgTableGroupSummary[] | null>(null);
readonly loading = signal(false);

private readonly http = inject(HttpClient);
private readonly queries = new Subject<NgTableRemoteQuery>();

constructor() {
  this.queries
    .pipe(
      tap(() => this.loading.set(true)),
      switchMap((query) => this.http.post<CommandesPage>('/api/commandes/search', query)), // réponse obsolète annulée
      takeUntilDestroyed(),
    )
    .subscribe((page) => {
      this.rows.set(page.rows);
      this.total.set(page.total);
      this.groupSummaries.set(page.groupSummaries);
      this.loading.set(false);
    });

  // La table n'émet remoteQueryChange qu'au premier changement : premier chargement ici.
  this.load({sort: {columnId: '', direction: ''}, sorts: [], filters: {}, search: '', page: {index: 0, size: 50}});
}

load(query: NgTableRemoteQuery): void {
  this.queries.next(query);
}
```

```ts
interface CommandesPage {
  rows: Commande[];
  total: number;
  groupSummaries: NgTableGroupSummary[] | null;
}
```

```html
<ng-table
  [dataMode]="'remote'"
  [columns]="columns"
  [rows]="rows()"
  [loading]="loading()"
  [multiSort]="true"
  [globalSearchEnabled]="true"
  [groupingEnabled]="true"
  [groupSummaries]="groupSummaries()"
  [paginator]="true"
  [pageSize]="50"
  [totalCount]="total()"
  (remoteQueryChange)="load($event)"
/>
```

#### Côté Spring Boot

Quatre classes génériques, réutilisables pour toutes vos tables (paquet `com.example.ngtable`), puis quelques lignes par écran. La quatrième, `NgTableExporter`, sert à l'export (voir plus bas).

<details>
<summary><code>NgTable.java</code> : le contrat JSON (requête, réponse)</summary>

```java
package com.example.ngtable;

import java.util.List;
import java.util.Map;

/** Contrat JSON de @sbourahla/ng-table en mode remote. */
public final class NgTable {

  private NgTable() {
  }

  /** Corps de la requête : exactement ce qu'émet {@code (remoteQueryChange)}. */
  public record Query(
      Sort sort,
      List<Sort> sorts,
      Map<String, String> filters,
      Page page,
      String search,
      String groupBy,
      List<String> groupLevels,
      List<String> collapsedGroups,
      List<List<String>> collapsedGroupPaths,
      Boolean groupSummariesNeeded) {

    public Query {
      // `sorts` porte tous les niveaux ; `sort` seul vient d'une ancienne version du client.
      List<Sort> levels = sorts != null ? sorts : sort != null ? List.of(sort) : List.of();
      sorts = levels.stream().filter(Sort::isActive).toList();
      filters = filters != null ? filters : Map.of();
      page = page != null ? page : new Page(0, 0);
      search = search != null ? search.trim() : "";
      groupBy = groupBy != null && !groupBy.isBlank() ? groupBy : null;
      // Sous-niveaux de regroupement : sans premier niveau, ils ne veulent rien dire.
      groupLevels = groupBy != null && groupLevels != null ? groupLevels : List.of();
      collapsedGroups = collapsedGroups != null ? collapsedGroups : List.of();
      collapsedGroupPaths = collapsedGroupPaths != null ? collapsedGroupPaths : List.of();
    }

    /** Requête à un seul niveau de regroupement (ou sans regroupement). */
    public Query(Sort sort, List<Sort> sorts, Map<String, String> filters, Page page, String search, String groupBy,
        List<String> collapsedGroups) {
      this(sort, sorts, filters, page, search, groupBy, null, collapsedGroups, null, null);
    }

    /** Requête paginée sur plusieurs niveaux de regroupement : les résumés de groupes sont toujours calculés. */
    public Query(Sort sort, List<Sort> sorts, Map<String, String> filters, Page page, String search, String groupBy,
        List<String> groupLevels, List<String> collapsedGroups, List<List<String>> collapsedGroupPaths) {
      this(sort, sorts, filters, page, search, groupBy, groupLevels, collapsedGroups, collapsedGroupPaths, null);
    }

    /**
     * Faut-il calculer les résumés de groupes ? Toujours en mode paginé. En défilement continu
     * ({@code [remoteDatasource]}), la table ne les demande qu'avec le premier bloc d'une requête
     * ({@code groupSummariesNeeded: true}) : les autres blocs s'épargnent les {@code GROUP BY}.
     */
    public boolean wantsGroupSummaries() {
      return !Boolean.FALSE.equals(groupSummariesNeeded);
    }

    /** Toutes les colonnes de regroupement, du premier niveau au dernier ; vide sans regroupement. */
    public List<String> groupColumns() {
      if (groupBy == null) {
        return List.of();
      }
      List<String> all = new java.util.ArrayList<>(List.of(groupBy));
      groupLevels.stream().filter(level -> level != null && !level.isBlank() && !all.contains(level)).forEach(all::add);
      return all;
    }

    /**
     * Chemin de chaque groupe replié, une valeur par niveau depuis le premier. Avec un seul niveau, la table
     * n'envoie que {@code collapsedGroups} (les valeurs) : chaque valeur est alors un chemin d'un élément.
     */
    public List<List<String>> collapsedPaths() {
      return !collapsedGroupPaths.isEmpty() ? collapsedGroupPaths : collapsedGroups.stream().map(List::of).toList();
    }
  }

  /** Un niveau de tri. {@code direction} vaut {@code "asc"}, {@code "desc"} ou {@code ""} (aucun tri). */
  public record Sort(String columnId, String direction) {

    boolean isActive() {
      return columnId != null && !columnId.isEmpty() && direction != null && !direction.isEmpty();
    }

    public boolean descending() {
      return "desc".equalsIgnoreCase(direction);
    }
  }

  /** {@code size = 0} : pagination désactivée côté client (toutes les lignes). */
  public record Page(int index, int size) {
  }

  /**
   * Résumé d'un groupe, calculé sur tout le groupe (repliés compris).
   *
   * @param key      valeur du groupe à son niveau
   * @param children sous-groupes (niveau suivant), dans l'ordre d'affichage ; {@code null} sur le dernier niveau
   *                 et sous un groupe replié (la table ne les affiche pas)
   */
  public record GroupSummary(String key, long count, Map<String, Object> aggregates, List<GroupSummary> children) {

    public GroupSummary(String key, long count, Map<String, Object> aggregates) {
      this(key, count, aggregates, null);
    }
  }

  /**
   * Réponse : la page de lignes, le total (groupes repliés exclus) et, si un regroupement
   * est demandé, les groupes du premier niveau dans l'ordre d'affichage, chacun avec ses sous-groupes.
   */
  public record Result<T>(List<T> rows, long total, List<GroupSummary> groupSummaries) {
  }

  /** Une colonne à exporter, telle qu'affichée par la table. */
  public record ExportColumn(String id, String header) {
  }

  /**
   * Corps de l'export : exactement ce qu'émet {@code (remoteExportRequested)}, c'est-à-dire la
   * requête courante plus les colonnes affichées (dans l'ordre), le format et le nom de fichier.
   */
  public record ExportRequest(
      Sort sort,
      List<Sort> sorts,
      Map<String, String> filters,
      Page page,
      String search,
      String groupBy,
      List<String> groupLevels,
      List<String> collapsedGroups,
      List<List<String>> collapsedGroupPaths,
      List<ExportColumn> columns,
      String format,
      String filename) {

    public ExportRequest {
      columns = columns != null ? columns : List.of();
      format = format != null ? format : "csv";
      filename = filename != null ? filename : "export";
    }

    /** Export d'une requête à un seul niveau de regroupement (ou sans regroupement). */
    public ExportRequest(Sort sort, List<Sort> sorts, Map<String, String> filters, Page page, String search, String groupBy,
        List<String> collapsedGroups, List<ExportColumn> columns, String format, String filename) {
      this(sort, sorts, filters, page, search, groupBy, null, collapsedGroups, null, columns, format, filename);
    }

    /** La requête de la table (filtres, recherche, tri, regroupement). */
    public Query query() {
      return new Query(sort, sorts, filters, page, search, groupBy, groupLevels, collapsedGroups, collapsedGroupPaths, null);
    }
  }
}
```

</details>

<details>
<summary><code>NgTableColumn.java</code> : ce que le serveur autorise, colonne par colonne</summary>

```java
package com.example.ngtable;

/**
 * Ce que le serveur autorise pour une colonne de la table. Seules les colonnes déclarées
 * peuvent être triées, filtrées, cherchées ou regroupées : les identifiants envoyés par
 * le navigateur ne sont jamais utilisés tels quels dans une requête.
 */
public final class NgTableColumn {

  /** Doit correspondre au {@code filter.type} de la colonne côté Angular. */
  public enum Filter {
    NONE,
    /** {@code text}, {@code search}, {@code email}... : comparaison insensible à la casse. */
    TEXT,
    /** {@code enum} (valeurs séparées par des virgules) ou {@code select} (une valeur). */
    ENUM,
    /**
     * {@code set} : tableau JSON des valeurs cochées ({@code ["Nord","Sud, Est",""]}) ; la chaîne vide désigne les valeurs
     * vides (NULL). Une valeur peut contenir une virgule, contrairement à {@link #ENUM}.
     */
    SET,
    /** {@code boolean} : {@code "true"} / {@code "false"}. */
    BOOLEAN,
    /** {@code number} ({@code 42}, {@code >100}, {@code <=50}, {@code !=0}, {@code 10..50}) ou {@code numberRange} ({@code min..max}). */
    NUMBER,
    /** {@code date} ({@code YYYY-MM-DD}) ou {@code range} ({@code YYYY-MM-DD..YYYY-MM-DD}, une borne peut être vide). */
    DATE
  }

  /** Doit correspondre au {@code filter.operator} de la colonne côté Angular (défaut : CONTAINS). */
  public enum TextOperator { CONTAINS, EQUALS, STARTS_WITH, ENDS_WITH }

  /** Agrégat affiché dans les en-têtes de groupe (même valeur que {@code aggregate} côté Angular). */
  public enum Aggregate { SUM, AVG, MIN, MAX, COUNT }

  final String id;
  final String attribute;
  Filter filter = Filter.NONE;
  TextOperator textOperator = TextOperator.CONTAINS;
  boolean sortable;
  boolean searchable;
  boolean fewValues;
  boolean groupable;
  Aggregate aggregate;

  private NgTableColumn(String id, String attribute) {
    this.id = id;
    this.attribute = attribute;
  }

  /** Colonne dont l'id Angular est aussi le nom de l'attribut JPA. */
  public static NgTableColumn of(String id) {
    return new NgTableColumn(id, id);
  }

  /** Colonne mappée sur un autre attribut, éventuellement imbriqué ({@code "client.nom"}). */
  public static NgTableColumn of(String id, String attribute) {
    return new NgTableColumn(id, attribute);
  }

  public NgTableColumn filter(Filter filter) {
    this.filter = filter;
    return this;
  }

  public NgTableColumn text(TextOperator operator) {
    this.filter = Filter.TEXT;
    this.textOperator = operator;
    return this;
  }

  public NgTableColumn sortable() {
    this.sortable = true;
    return this;
  }

  /** Incluse dans la recherche globale ({@code column.searchable} côté Angular). */
  public NgTableColumn searchable() {
    this.searchable = true;
    return this;
  }

  /**
   * Colonne cherchable qui ne prend que peu de valeurs différentes (un client parmi quelques centaines, un libellé
   * parmi dix) : la recherche globale retrouve d'abord les valeurs qui contiennent le mot, puis cherche les lignes
   * par {@code IN}, au lieu d'appliquer un {@code LIKE '%mot%'} à chaque ligne. À ne pas mettre sur une colonne
   * presque unique (référence, description libre).
   */
  public NgTableColumn fewValues() {
    this.searchable = true;
    this.fewValues = true;
    return this;
  }

  /** Proposée dans le menu « Grouper ». Réservez-le aux enums, textes, booléens et {@code LocalDate}. */
  public NgTableColumn groupable() {
    this.groupable = true;
    return this;
  }

  public NgTableColumn aggregate(Aggregate aggregate) {
    this.aggregate = aggregate;
    return this;
  }
}
```

</details>

<details>
<summary><code>NgTableJpaSearch.java</code> : filtres, recherche, tri, groupes repliés, pagination et résumés en JPA Criteria</summary>

```java
package com.example.ngtable;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Tuple;
import jakarta.persistence.TypedQuery;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Order;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Selection;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Exécute une {@link NgTable.Query} sur une entité JPA : filtres, recherche globale, tri,
 * regroupement sur un ou plusieurs niveaux (groupes repliés exclus), pagination et résumés de groupes. JPA Criteria
 * uniquement : fonctionne avec Spring Boot 3 et 4, quelle que soit la base.
 *
 * @param <E> entité
 */
public class NgTableJpaSearch<E> {

  private static final Pattern NUMBER_COMPARISON = Pattern.compile("^(>=|<=|!=|>|<|=)?\\s*(.+)$");

  private final EntityManager em;
  private final Class<E> entity;
  private final String idAttribute;
  private final Map<String, NgTableColumn> columns = new LinkedHashMap<>();
  private int maxPageSize = 500;
  /** Au-delà, l'arbre des groupes n'est pas gardé en mémoire. */
  private static final int MAX_CACHED_GROUPS = 50_000;
  private Duration groupCacheDuration = Duration.ofSeconds(30);
  private Supplier<Object> dataVersion;
  private Object lastVersion;
  private long versionReadAt;
  /** Au-delà de ce nombre de valeurs distinctes, une colonne « à peu de valeurs » est cherchée par LIKE. */
  private static final int MAX_SEARCH_VALUES = 2_000;
  private final Map<TotalKey, Cached<Long>> totalCache = new LinkedHashMap<>(16, 0.75f, true) {
    @Override
    protected boolean removeEldestEntry(Map.Entry<TotalKey, Cached<Long>> eldest) {
      return size() > 64;
    }
  };
  private final Map<String, Cached<List<Object>>> valueCache = new LinkedHashMap<>();
  /** Arbres de groupes des dernières requêtes (le plus ancien sort au-delà de 32). */
  private final Map<GroupCacheKey, CachedGroups> groupCache = new LinkedHashMap<>(16, 0.75f, true) {
    @Override
    protected boolean removeEldestEntry(Map.Entry<GroupCacheKey, CachedGroups> eldest) {
      return size() > 32;
    }
  };

  /**
   * @param idAttribute attribut unique ajouté en dernier critère de tri : sans lui, deux
   *                    lignes à égalité peuvent changer de page d'une requête à l'autre
   */
  public NgTableJpaSearch(EntityManager em, Class<E> entity, String idAttribute, List<NgTableColumn> columns) {
    this.em = em;
    this.entity = entity;
    this.idAttribute = idAttribute;
    columns.forEach(column -> this.columns.put(column.id, column));
  }

  /** Taille de page maximale acceptée (500 par défaut). */
  public NgTableJpaSearch<E> maxPageSize(int maxPageSize) {
    this.maxPageSize = maxPageSize;
    return this;
  }

  public NgTable.Result<E> search(NgTable.Query query) {
    NgTable.Page page = query.page();
    if (page.size() <= 0 || page.size() > maxPageSize || page.index() < 0) {
      throw new IllegalArgumentException(
          "Taille de page attendue entre 1 et " + maxPageSize + " (activez la pagination côté Angular)");
    }
    List<NgTableColumn> groups = groupColumns(query);

    if (groups.isEmpty()) {
      long offset = (long) page.index() * page.size();
      List<E> rows = rowsQuery(query, groups, true)
          .setFirstResult((int) offset)
          .setMaxResults(page.size())
          .getResultList();
      // Page incomplète : le total se déduit, sans compter. Sinon il est compté une fois par requête (filtres et
      // recherche) et gardé : changer de page, de bloc ou de tri ne recompte pas.
      boolean lastPage = rows.size() < page.size() && (!rows.isEmpty() || offset == 0);
      return new NgTable.Result<>(rows, lastPage ? offset + rows.size() : total(query), null);
    }

    // 1. Les groupes : l'arbre complet (tous les niveaux, repliés compris), calculé par UN seul GROUP BY et gardé
    //    en mémoire. Changer de page, charger un bloc, replier ou déplier un groupe ne relit donc pas la table.
    GroupNode tree = groupTree(query, groups);
    List<List<String>> collapsed = query.collapsedPaths();
    collapsed.forEach(path -> checkCollapsedPath(path, groups));

    // 2. La page : l'arbre dit quels groupes elle traverse et où elle commence dans le premier. On ne lit que
    //    les lignes de ces groupes-là, au lieu de trier toute la table pour en sauter le début.
    List<E> rows = groupedPage(query, groups, tree, collapsed, (long) page.index() * page.size(), page.size());

    // 3. Le total (lignes des groupes dépliés : ce que pagine la table) et les résumés se lisent dans cet arbre.
    long total = tree.expandedRows(collapsed, new ArrayList<>());
    List<NgTable.GroupSummary> summaries = query.wantsGroupSummaries()
        ? tree.summaries(collapsed, new ArrayList<>(), groups.size())
        : null; // défilement continu ou changement de page : la table garde ceux qu'elle a
    return new NgTable.Result<>(rows, total, summaries);
  }

  /**
   * Nombre de lignes qu'exporterait {@link #streamAll} : filtres et recherche appliqués,
   * toutes pages confondues, groupes repliés compris.
   */
  public long countAll(NgTable.Query query) {
    return count(query, groupColumns(query), false);
  }

  /**
   * Toutes les lignes de la requête, dans l'ordre de la table, sans pagination et groupes
   * repliés compris (replier un groupe change l'affichage, pas les données exportées).
   * Lues au fil de l'eau : à consommer dans une transaction, puis à fermer.
   */
  public Stream<E> streamAll(NgTable.Query query) {
    return rowsQuery(query, groupColumns(query), false)
        .setHint("org.hibernate.fetchSize", 500)
        .getResultStream();
  }

  private TypedQuery<E> rowsQuery(NgTable.Query query, List<NgTableColumn> groups, boolean excludeCollapsed) {
    CriteriaBuilder cb = em.getCriteriaBuilder();
    CriteriaQuery<E> cq = cb.createQuery(entity);
    Root<E> root = cq.from(entity);
    cq.where(where(query, groups, excludeCollapsed ? Integer.MAX_VALUE : 0, cb, root));
    List<Order> orders = new ArrayList<>();
    for (NgTableColumn group : groups) {
      orders.add(order(cb, path(root, group.attribute), groupSort(query, group).descending()));
    }
    for (NgTable.Sort sort : query.sorts()) {
      if (groups.stream().noneMatch(group -> group.id.equals(sort.columnId()))) {
        NgTableColumn column = column(sort.columnId(), c -> c.sortable, "triable");
        orders.add(order(cb, path(root, column.attribute), sort.descending()));
      }
    }
    orders.add(cb.asc(root.get(idAttribute)));
    cq.orderBy(orders);
    return em.createQuery(cq);
  }

  /** Ce qui détermine le nombre de lignes d'une requête sans regroupement : ni la page, ni le tri. */
  private record TotalKey(Map<String, String> filters, String search) {
  }

  private record Cached<V>(V value, long expiresAt, Object version) {
  }

  /** Nombre de lignes de la requête, gardé en mémoire comme l'arbre des groupes (même durée, même version des données). */
  private long total(NgTable.Query query) {
    return cached(totalCache, new TotalKey(Map.copyOf(query.filters()), query.search()), () -> count(query, List.of(), false));
  }

  /** Valeur gardée tant que sa durée court et que la version des données n'a pas changé ; recalculée sinon. */
  private <K, V> V cached(Map<K, Cached<V>> cache, K key, Supplier<V> compute) {
    long now = System.nanoTime();
    Object version = currentVersion();
    synchronized (cache) {
      Cached<V> hit = cache.get(key);
      if (hit != null && hit.expiresAt() - now > 0 && Objects.equals(hit.version(), version)) {
        return hit.value();
      }
    }
    V value = compute.get();
    if (!groupCacheDuration.isZero()) {
      synchronized (cache) {
        cache.put(key, new Cached<>(value, now + groupCacheDuration.toNanos(), version));
      }
    }
    return value;
  }

  /** Version des données, relue au plus cinq fois par seconde : une recherche consulte plusieurs caches. */
  private Object currentVersion() {
    if (dataVersion == null) {
      return null;
    }
    long now = System.nanoTime();
    synchronized (this) {
      if (versionReadAt == 0 || now - versionReadAt > 200_000_000L) {
        lastVersion = dataVersion.get();
        versionReadAt = now;
      }
      return lastVersion;
    }
  }

  /**
   * Valeurs d'une colonne « à peu de valeurs » qui contiennent le mot cherché, ou {@code null} si la colonne en
   * prend trop pour que ce détour vaille la peine (la recherche retombe alors sur un {@code LIKE}).
   */
  private List<Object> matchingValues(NgTableColumn column, String term) {
    List<Object> values = cached(valueCache, column.id, () -> {
      CriteriaBuilder cb = em.getCriteriaBuilder();
      CriteriaQuery<Object> cq = cb.createQuery(Object.class);
      Root<E> root = cq.from(entity);
      Path<Object> value = path(root, column.attribute);
      cq.select(value).distinct(true).where(cb.isNotNull(value));
      List<Object> distinct = em.createQuery(cq).setMaxResults(MAX_SEARCH_VALUES + 1).getResultList();
      return distinct.size() > MAX_SEARCH_VALUES ? null : distinct;
    });
    return values == null ? null
        : values.stream().filter(value -> value.toString().toLowerCase(Locale.ROOT).contains(term)).toList();
  }

  private long count(NgTable.Query query, List<NgTableColumn> groups, boolean excludeCollapsed) {
    CriteriaBuilder cb = em.getCriteriaBuilder();
    CriteriaQuery<Long> cq = cb.createQuery(Long.class);
    Root<E> root = cq.from(entity);
    cq.select(cb.count(root)).where(where(query, groups, excludeCollapsed ? Integer.MAX_VALUE : 0, cb, root));
    return em.createQuery(cq).getSingleResult();
  }

  /** Colonnes de regroupement, du premier niveau au dernier : {@code groupBy}, puis {@code groupLevels}. */
  private List<NgTableColumn> groupColumns(NgTable.Query query) {
    return query.groupColumns().stream().map(id -> column(id, c -> c.groupable, "regroupable")).toList();
  }

  /** Sens de tri d'une colonne de regroupement : celui de son niveau de tri s'il existe, croissant sinon. */
  private static NgTable.Sort groupSort(NgTable.Query query, NgTableColumn group) {
    return query.sorts().stream()
        .filter(sort -> sort.columnId().equals(group.id))
        .findFirst()
        .orElse(new NgTable.Sort(group.id, "asc"));
  }

  /** Un groupe du dernier niveau que la page traverse : son chemin et son nombre de lignes. */
  private record Leaf(List<String> path, long count) {
  }

  /** Au-delà de ce nombre de groupes traversés par une page, une seule requête les lit tous. */
  private static final int LEAVES_READ_ONE_BY_ONE = 4;
  /** Au-delà, la page est lue par la requête générale (tri de toute la table). */
  private static final int MAX_LEAVES_PER_PAGE = 200;

  /**
   * Lignes {@code [offset, offset + size)} de la liste regroupée, groupes repliés exclus. L'arbre donne, dans
   * l'ordre, le nombre de lignes de chaque groupe du dernier niveau : la page se réduit à quelques groupes, et son
   * début à un décalage dans le premier. Le coût ne dépend plus de la profondeur de la page dans la liste.
   */
  private List<E> groupedPage(NgTable.Query query, List<NgTableColumn> groups, GroupNode tree, List<List<String>> collapsed,
      long offset, int size) {
    List<Leaf> leaves = new ArrayList<>();
    long[] firstOffset = {0};
    boolean complete = tree.leavesIn(collapsed, new ArrayList<>(), offset, offset + size, new long[] {0}, leaves, firstOffset,
        MAX_LEAVES_PER_PAGE);
    if (!complete) {
      // Des centaines de petits groupes dans une page : la requête générale reste la plus simple.
      return rowsQuery(query, groups, true).setFirstResult((int) offset).setMaxResults(size).getResultList();
    }
    if (leaves.isEmpty()) {
      return List.of();
    }
    if (leaves.size() > LEAVES_READ_ONE_BY_ONE) {
      return leafRows(query, groups, leaves, (int) firstOffset[0], size);
    }
    List<E> rows = new ArrayList<>(size);
    for (int i = 0; i < leaves.size() && rows.size() < size; i++) {
      rows.addAll(leafRows(query, groups, List.of(leaves.get(i)), i == 0 ? (int) firstOffset[0] : 0, size - rows.size()));
    }
    return rows;
  }

  /** Lignes des groupes donnés (consécutifs dans la liste), dans l'ordre de la table. */
  private List<E> leafRows(NgTable.Query query, List<NgTableColumn> groups, List<Leaf> leaves, int offset, int size) {
    CriteriaBuilder cb = em.getCriteriaBuilder();
    CriteriaQuery<E> cq = cb.createQuery(entity);
    Root<E> root = cq.from(entity);
    Predicate inLeaves = cb.or(leaves.stream().map(leaf -> inGroup(leaf.path(), groups, cb, root)).toArray(Predicate[]::new));
    cq.where(cb.and(where(query, groups, 0, cb, root), inLeaves));
    List<Order> orders = new ArrayList<>();
    if (leaves.size() > 1) {
      // Plusieurs groupes : leur ordre compte. Un seul : ses colonnes de regroupement sont constantes.
      for (NgTableColumn group : groups) {
        orders.add(order(cb, path(root, group.attribute), groupSort(query, group).descending()));
      }
    }
    for (NgTable.Sort sort : query.sorts()) {
      if (groups.stream().noneMatch(group -> group.id.equals(sort.columnId()))) {
        NgTableColumn column = column(sort.columnId(), c -> c.sortable, "triable");
        orders.add(order(cb, path(root, column.attribute), sort.descending()));
      }
    }
    orders.add(cb.asc(root.get(idAttribute)));
    cq.orderBy(orders);
    return em.createQuery(cq).setFirstResult(offset).setMaxResults(size).getResultList();
  }

  private static void checkCollapsedPath(List<String> collapsedPath, List<NgTableColumn> groups) {
    if (collapsedPath.isEmpty() || collapsedPath.size() > groups.size()) {
      throw new IllegalArgumentException("Chemin de groupe replié invalide : " + collapsedPath);
    }
  }

  /**
   * Durée pendant laquelle l'arbre des groupes d'une requête est gardé en mémoire (30 secondes par défaut ;
   * {@link Duration#ZERO} pour le recalculer à chaque fois). Il ne dépend ni de la page ni des groupes repliés :
   * seuls les filtres, la recherche et les colonnes de regroupement le changent. Appelez
   * {@link #invalidateGroups()} quand les données changent.
   */
  public NgTableJpaSearch<E> cacheGroups(Duration duration) {
    this.groupCacheDuration = duration;
    invalidateGroups();
    return this;
  }

  /**
   * Version des données : une valeur qui change quand la table change (par exemple {@code count(*)} et
   * {@code max(modifieLe)}). Lue à chaque requête, donc à garder peu coûteuse. Un arbre de groupes gardé en mémoire
   * n'est réutilisé que si elle n'a pas changé : les écritures faites par d'autres programmes sont alors vues
   * aussitôt, sans attendre la fin de la durée de {@link #cacheGroups}.
   */
  public NgTableJpaSearch<E> dataVersion(Supplier<Object> version) {
    this.dataVersion = version;
    return this;
  }

  /**
   * Oublie ce qui est gardé en mémoire (arbres de groupes, totaux, valeurs des colonnes cherchées) : à appeler après
   * toute écriture sur l'entité.
   */
  public void invalidateGroups() {
    synchronized (groupCache) {
      groupCache.clear();
    }
    synchronized (totalCache) {
      totalCache.clear();
    }
    synchronized (valueCache) {
      valueCache.clear();
    }
    synchronized (this) {
      versionReadAt = 0;
    }
  }

  /** Ce qui détermine l'arbre des groupes : ni la page, ni les groupes repliés, ni les tris des autres colonnes. */
  private record GroupCacheKey(Map<String, String> filters, String search, List<String> groups, List<Boolean> descending) {
  }

  private record CachedGroups(GroupNode tree, long expiresAt, Object version) {
  }

  private GroupNode groupTree(NgTable.Query query, List<NgTableColumn> groups) {
    GroupCacheKey key = new GroupCacheKey(Map.copyOf(query.filters()), query.search(),
        groups.stream().map(group -> group.id).toList(),
        groups.stream().map(group -> groupSort(query, group).descending()).toList());
    long now = System.nanoTime();
    Object version = dataVersion == null ? null : dataVersion.get();
    synchronized (groupCache) {
      CachedGroups cached = groupCache.get(key);
      if (cached != null && cached.expiresAt() - now > 0 && Objects.equals(cached.version(), version)) {
        return cached.tree();
      }
    }
    GroupNode tree = loadGroupTree(query, groups);
    if (!groupCacheDuration.isZero() && tree.size <= MAX_CACHED_GROUPS) {
      synchronized (groupCache) {
        groupCache.put(key, new CachedGroups(tree, now + groupCacheDuration.toNanos(), version));
      }
    }
    return tree;
  }

  /**
   * L'arbre des groupes en une requête : un {@code GROUP BY} sur toutes les colonnes de regroupement (le niveau le
   * plus fin), trié comme les lignes ; les niveaux supérieurs s'obtiennent en additionnant, sans relire la table.
   * Une moyenne ne s'additionne pas : on cumule sa somme et son effectif.
   */
  private GroupNode loadGroupTree(NgTable.Query query, List<NgTableColumn> groups) {
    List<NgTableColumn> aggregated = columns.values().stream().filter(c -> c.aggregate != null).toList();
    CriteriaBuilder cb = em.getCriteriaBuilder();
    CriteriaQuery<Tuple> cq = cb.createTupleQuery();
    Root<E> root = cq.from(entity);
    List<Expression<?>> keys = new ArrayList<>();
    List<Order> orders = new ArrayList<>();
    for (NgTableColumn group : groups) {
      Path<Object> key = path(root, group.attribute);
      keys.add(key);
      orders.add(order(cb, key, groupSort(query, group).descending()));
    }
    List<Selection<?>> selections = new ArrayList<>(keys);
    selections.add(cb.count(root));
    for (NgTableColumn column : aggregated) {
      Path<Object> value = path(root, column.attribute);
      // Pour chaque colonne : de quoi recomposer son agrégat à tous les niveaux.
      selections.add(aggregate(cb, value, column.aggregate == NgTableColumn.Aggregate.AVG ? NgTableColumn.Aggregate.SUM : column.aggregate));
      selections.add(cb.count(value));
    }
    cq.select(cb.tuple(selections.toArray(Selection<?>[]::new)))
        .where(where(query, groups, 0, cb, root))
        .groupBy(keys)
        .orderBy(orders);

    GroupNode tree = new GroupNode("", aggregated);
    int levels = groups.size();
    for (Tuple tuple : em.createQuery(cq).getResultList()) {
      long count = tuple.get(levels, Long.class);
      GroupNode node = tree;
      node.add(count, tuple, levels + 1);
      for (int level = 0; level < levels; level++) {
        String key = groupKey(tuple.get(level));
        GroupNode child = node.children.get(key);
        if (child == null) {
          child = new GroupNode(key, aggregated);
          node.children.put(key, child);
          tree.size++;
        }
        child.add(count, tuple, levels + 1);
        node = child;
      }
    }
    return tree;
  }

  /** Un groupe de l'arbre : son effectif, ses agrégats, ses sous-groupes dans l'ordre d'affichage. */
  private static final class GroupNode {
    final String key;
    final List<NgTableColumn> aggregated;
    final Map<String, GroupNode> children = new LinkedHashMap<>();
    /** Par colonne agrégée : somme, minimum ou maximum cumulé, et nombre de valeurs non vides. */
    final Object[] values;
    final long[] valueCounts;
    long count;
    /** Nombre de groupes sous ce nœud (tenu sur la racine seulement). */
    int size;

    GroupNode(String key, List<NgTableColumn> aggregated) {
      this.key = key;
      this.aggregated = aggregated;
      this.values = new Object[aggregated.size()];
      this.valueCounts = new long[aggregated.size()];
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    void add(long rows, Tuple tuple, int firstAggregate) {
      count += rows;
      for (int i = 0; i < aggregated.size(); i++) {
        Object value = tuple.get(firstAggregate + 2 * i);
        valueCounts[i] += tuple.get(firstAggregate + 2 * i + 1, Long.class);
        if (value == null) {
          continue;
        }
        Object current = values[i];
        values[i] = switch (aggregated.get(i).aggregate) {
          case SUM, AVG -> current == null ? decimal(value) : ((BigDecimal) current).add(decimal(value));
          case MIN -> current == null || ((Comparable) value).compareTo(current) < 0 ? value : current;
          case MAX -> current == null || ((Comparable) value).compareTo(current) > 0 ? value : current;
          case COUNT -> null; // l'effectif des valeurs non vides suffit
        };
      }
    }

    private static BigDecimal decimal(Object value) {
      return value instanceof BigDecimal number ? number : new BigDecimal(value.toString());
    }

    Map<String, Object> aggregates() {
      Map<String, Object> result = new LinkedHashMap<>();
      for (int i = 0; i < aggregated.size(); i++) {
        NgTableColumn column = aggregated.get(i);
        result.put(column.id, switch (column.aggregate) {
          case COUNT -> valueCounts[i];
          case AVG -> values[i] == null || valueCounts[i] == 0 ? null
              : ((BigDecimal) values[i]).divide(BigDecimal.valueOf(valueCounts[i]), java.math.MathContext.DECIMAL64).doubleValue();
          default -> values[i];
        });
      }
      return result;
    }

    /** Lignes des groupes dépliés sous ce nœud. {@code path} : le chemin du nœud, modifié puis remis en l'état. */
    long expandedRows(List<List<String>> collapsed, List<String> path) {
      if (children.isEmpty()) {
        return count;
      }
      long rows = 0;
      for (GroupNode child : children.values()) {
        path.add(child.key);
        if (!collapsed.contains(path)) {
          rows += child.expandedRows(collapsed, path);
        }
        path.remove(path.size() - 1);
      }
      return rows;
    }

    /**
     * Groupes du dernier niveau, dépliés, qui portent les lignes {@code [from, to)} de la liste. {@code position}
     * avance au fil du parcours ; {@code firstOffset} reçoit le décalage de {@code from} dans le premier groupe.
     * Renvoie {@code false} s'il y en a plus de {@code max} : l'appelant lit alors la page autrement.
     */
    boolean leavesIn(List<List<String>> collapsed, List<String> path, long from, long to, long[] position, List<Leaf> leaves,
        long[] firstOffset, int max) {
      for (GroupNode child : children.values()) {
        if (position[0] >= to) {
          return true;
        }
        path.add(child.key);
        try {
          if (collapsed.contains(path)) {
            continue;
          }
          if (!child.children.isEmpty()) {
            // Aucun groupe replié dessous et tout le groupe avant la page : on le saute d'un bloc.
            if (position[0] + child.count <= from && collapsed.stream().noneMatch(c -> c.size() > path.size() && c.subList(0, path.size()).equals(path))) {
              position[0] += child.count;
            } else if (!child.leavesIn(collapsed, path, from, to, position, leaves, firstOffset, max)) {
              return false;
            }
            continue;
          }
          if (position[0] + child.count > from) {
            if (leaves.isEmpty()) {
              firstOffset[0] = from - position[0];
            }
            if (leaves.size() == max) {
              return false;
            }
            leaves.add(new Leaf(List.copyOf(path), child.count));
          }
          position[0] += child.count;
        } finally {
          path.remove(path.size() - 1);
        }
      }
      return true;
    }

    /** Résumés des sous-groupes, dans l'ordre ; ceux d'un groupe replié ne sont pas détaillés. */
    List<NgTable.GroupSummary> summaries(List<List<String>> collapsed, List<String> path, int levels) {
      List<NgTable.GroupSummary> summaries = new ArrayList<>(children.size());
      for (GroupNode child : children.values()) {
        path.add(child.key);
        boolean detailed = path.size() < levels && !collapsed.contains(path);
        summaries.add(new NgTable.GroupSummary(child.key, child.count, child.aggregates(),
            detailed ? child.summaries(collapsed, path, levels) : null));
        path.remove(path.size() - 1);
      }
      return summaries;
    }
  }

  /**
   * Filtres et recherche globale d'une requête, sans regroupement ni pagination : de quoi restreindre
   * une autre requête (le pivot) aux lignes que la table affiche.
   */
  public Predicate filterPredicate(NgTable.Query query, CriteriaBuilder cb, Root<E> root) {
    return where(query, List.of(), 0, cb, root);
  }

  /**
   * @param collapsedDepth longueur maximale des chemins repliés à exclure : 0 pour n'en exclure aucun,
   *                       {@code Integer.MAX_VALUE} pour les exclure tous (la page et son total), {@code d} pour
   *                       ne garder que les lignes dont aucun des {@code d} premiers niveaux n'est replié
   */
  private Predicate where(NgTable.Query query, List<NgTableColumn> groups, int collapsedDepth, CriteriaBuilder cb, Root<E> root) {
    List<Predicate> predicates = new ArrayList<>();
    query.filters().forEach((columnId, value) -> {
      if (value != null && !value.isBlank()) {
        NgTableColumn column = column(columnId, c -> c.filter != NgTableColumn.Filter.NONE, "filtrable");
        predicates.add(filter(column, value.trim(), cb, path(root, column.attribute)));
      }
    });

    // Recherche globale : chaque mot doit apparaître dans au moins une colonne cherchable.
    List<NgTableColumn> searchable = columns.values().stream().filter(c -> c.searchable).toList();
    for (String term : query.search().toLowerCase(Locale.ROOT).split("\\s+")) {
      if (!term.isEmpty() && !searchable.isEmpty()) {
        String pattern = "%" + escapeLike(term) + "%";
        List<Predicate> anyColumn = new ArrayList<>();
        for (NgTableColumn c : searchable) {
          Path<Object> value = path(root, c.attribute);
          // Colonne à peu de valeurs : on sait déjà lesquelles contiennent le mot ; aucune, et elle ne peut rien trouver.
          List<Object> matching = c.fewValues ? matchingValues(c, term) : null;
          if (matching == null) {
            anyColumn.add(cb.like(cb.lower(value.as(String.class)), pattern, '\\'));
          } else if (!matching.isEmpty()) {
            anyColumn.add(value.in(matching));
          }
        }
        predicates.add(anyColumn.isEmpty() ? cb.disjunction() : cb.or(anyColumn.toArray(Predicate[]::new)));
      }
    }

    if (collapsedDepth > 0 && !groups.isEmpty()) {
      // Premier niveau : une seule liste `NOT IN`. Sous-groupes : une condition par chemin replié.
      List<String> firstLevel = new ArrayList<>();
      for (List<String> collapsedPath : query.collapsedPaths()) {
        if (collapsedPath.isEmpty() || collapsedPath.size() > groups.size()) {
          throw new IllegalArgumentException("Chemin de groupe replié invalide : " + collapsedPath);
        }
        if (collapsedPath.size() > collapsedDepth) {
          continue;
        }
        if (collapsedPath.size() == 1) {
          firstLevel.add(collapsedPath.get(0));
        } else {
          predicates.add(cb.not(inGroup(collapsedPath, groups, cb, root)));
        }
      }
      if (!firstLevel.isEmpty()) {
        predicates.add(notCollapsed(firstLevel, cb, path(root, groups.get(0).attribute)));
      }
    }
    return cb.and(predicates.toArray(Predicate[]::new));
  }

  /**
   * La ligne appartient au groupe de ce chemin : chaque niveau a la valeur attendue. Jamais « inconnu » au sens
   * SQL (une colonne NULL donne faux, pas NULL), pour que {@code NOT} garde bien les lignes des autres groupes.
   */
  private Predicate inGroup(List<String> groupPath, List<NgTableColumn> groups, CriteriaBuilder cb, Root<E> root) {
    List<Predicate> levels = new ArrayList<>();
    for (int depth = 0; depth < groupPath.size(); depth++) {
      Path<Object> column = path(root, groups.get(depth).attribute);
      String key = groupPath.get(depth);
      levels.add(key == null || key.isEmpty()
          ? cb.isNull(column)
          : cb.and(cb.isNotNull(column), cb.equal(column, convert(column.getJavaType(), key))));
    }
    return cb.and(levels.toArray(Predicate[]::new));
  }

  /** Exclut les groupes repliés. La clé {@code ""} désigne le groupe des valeurs vides (NULL). */
  private Predicate notCollapsed(List<String> keys, CriteriaBuilder cb, Path<Object> path) {
    boolean emptyCollapsed = keys.contains("");
    List<Object> values = keys.stream().filter(key -> !key.isEmpty()).map(key -> convert(path.getJavaType(), key)).toList();
    // `NOT IN` écarterait aussi les NULL : on les garde ou on les écarte explicitement.
    Predicate notIn = values.isEmpty() ? cb.conjunction() : cb.not(path.in(values));
    return emptyCollapsed ? cb.and(cb.isNotNull(path), notIn) : cb.or(cb.isNull(path), notIn);
  }

  @SuppressWarnings("unchecked")
  private Predicate filter(NgTableColumn column, String value, CriteriaBuilder cb, Path<Object> path) {
    return switch (column.filter) {
      case TEXT -> {
        String escaped = escapeLike(value.toLowerCase(Locale.ROOT));
        String pattern = switch (column.textOperator) {
          case EQUALS -> escaped;
          case STARTS_WITH -> escaped + "%";
          case ENDS_WITH -> "%" + escaped;
          case CONTAINS -> "%" + escaped + "%";
        };
        yield cb.like(cb.lower(path.as(String.class)), pattern, '\\');
      }
      case ENUM -> path.in(Arrays.stream(value.split(","))
          .map(String::trim)
          .filter(part -> !part.isEmpty())
          .map(part -> convert(path.getJavaType(), part))
          .toList());
      case SET -> setFilter(value, cb, path);
      case BOOLEAN -> cb.equal(path, "true".equalsIgnoreCase(value) || "1".equals(value));
      case NUMBER -> numberFilter(value, cb, (Expression<? extends Number>) (Expression<?>) path, path);
      case DATE -> dateFilter(value, cb, path);
      case NONE -> cb.conjunction();
    };
  }

  /**
   * Filtre « ensemble de valeurs » : {@code path IN (...)}, plus {@code IS NULL} quand la valeur vide est cochée. Aucune
   * valeur cochée ({@code []}) ne garde aucune ligne.
   */
  private Predicate setFilter(String json, CriteriaBuilder cb, Path<Object> path) {
    List<String> keys = parseStringArray(json);
    boolean blank = keys.contains("");
    List<Object> values = keys.stream().filter(key -> !key.isEmpty()).distinct().map(key -> convert(path.getJavaType(), key)).toList();
    Predicate in = values.isEmpty() ? cb.disjunction() : path.in(values);
    return blank ? cb.or(in, cb.isNull(path)) : in;
  }

  /** Tableau JSON de chaînes, sans dépendance : {@code ["a","b\"c"]}. Toute autre forme est refusée (400 côté contrôleur). */
  public static List<String> parseStringArray(String json) {
    String text = json.trim();
    if (!text.startsWith("[") || !text.endsWith("]")) {
      throw new IllegalArgumentException("Un filtre « set » est un tableau JSON de chaînes : " + json);
    }
    List<String> values = new ArrayList<>();
    int i = 1;
    int end = text.length() - 1;
    while (i < end) {
      char c = text.charAt(i);
      if (c == ' ' || c == ',' || c == '\n' || c == '\t' || c == '\r') {
        i++;
      } else if (c == '"') {
        StringBuilder value = new StringBuilder();
        i++;
        while (true) {
          if (i >= end + 1) {
            throw new IllegalArgumentException("Chaîne JSON non terminée : " + json);
          }
          char d = text.charAt(i++);
          if (d == '"') {
            break;
          }
          if (d != '\\') {
            value.append(d);
            continue;
          }
          char escaped = text.charAt(i++);
          switch (escaped) {
            case 'n' -> value.append('\n');
            case 't' -> value.append('\t');
            case 'r' -> value.append('\r');
            case 'b' -> value.append('\b');
            case 'f' -> value.append('\f');
            case 'u' -> {
              value.append((char) Integer.parseInt(text.substring(i, i + 4), 16));
              i += 4;
            }
            default -> value.append(escaped); // \" \\ \/
          }
        }
        values.add(value.toString());
      } else {
        throw new IllegalArgumentException("Un filtre « set » ne contient que des chaînes : " + json);
      }
    }
    return values;
  }
  /** {@code 42}, {@code =42}, {@code !=42}, {@code >42}, {@code >=42}, {@code <42}, {@code <=42}, {@code 10..50}. */
  private Predicate numberFilter(String value, CriteriaBuilder cb, Expression<? extends Number> number, Path<Object> path) {
    if (value.contains("..")) {
      String[] bounds = value.split("\\.\\.", 2);
      BigDecimal min = parseNumber(bounds[0]);
      BigDecimal max = bounds.length > 1 ? parseNumber(bounds[1]) : null;
      List<Predicate> predicates = new ArrayList<>();
      if (min != null) {
        predicates.add(cb.ge(number, min));
      }
      if (max != null) {
        predicates.add(cb.le(number, max));
      }
      return cb.and(predicates.toArray(Predicate[]::new));
    }
    Matcher matcher = NUMBER_COMPARISON.matcher(value);
    BigDecimal expected = matcher.matches() ? parseNumber(matcher.group(2)) : null;
    if (expected == null) {
      // Saisie qui n'est pas un nombre : recherche textuelle, comme la table en mode local.
      return cb.like(cb.lower(path.as(String.class)), "%" + escapeLike(value.toLowerCase(Locale.ROOT)) + "%", '\\');
    }
    String operator = matcher.group(1) == null ? "=" : matcher.group(1);
    return switch (operator) {
      case ">" -> cb.gt(number, expected);
      case ">=" -> cb.ge(number, expected);
      case "<" -> cb.lt(number, expected);
      case "<=" -> cb.le(number, expected);
      case "!=" -> cb.or(cb.lt(number, expected), cb.gt(number, expected));
      default -> cb.and(cb.ge(number, expected), cb.le(number, expected));
    };
  }

  /** {@code YYYY-MM-DD} (un jour) ou {@code YYYY-MM-DD..YYYY-MM-DD} (bornes incluses, une borne peut être vide). */
  @SuppressWarnings("unchecked")
  private Predicate dateFilter(String value, CriteriaBuilder cb, Path<Object> path) {
    String[] bounds = value.contains("..") ? value.split("\\.\\.", 2) : new String[] {value, value};
    LocalDate from = bounds[0].isBlank() ? null : LocalDate.parse(bounds[0].trim());
    LocalDate to = bounds.length < 2 || bounds[1].isBlank() ? null : LocalDate.parse(bounds[1].trim());
    List<Predicate> predicates = new ArrayList<>();
    if (LocalDateTime.class.equals(path.getJavaType())) {
      // Colonne date-heure : toute la journée de chaque borne.
      Expression<LocalDateTime> dateTime = (Expression<LocalDateTime>) (Expression<?>) path;
      if (from != null) {
        predicates.add(cb.greaterThanOrEqualTo(dateTime, from.atStartOfDay()));
      }
      if (to != null) {
        predicates.add(cb.lessThan(dateTime, to.plusDays(1).atStartOfDay()));
      }
    } else {
      Expression<LocalDate> date = (Expression<LocalDate>) (Expression<?>) path;
      if (from != null) {
        predicates.add(cb.greaterThanOrEqualTo(date, from));
      }
      if (to != null) {
        predicates.add(cb.lessThanOrEqualTo(date, to));
      }
    }
    return cb.and(predicates.toArray(Predicate[]::new));
  }

  @SuppressWarnings("unchecked")
  private static Expression<?> aggregate(CriteriaBuilder cb, Path<Object> path, NgTableColumn.Aggregate aggregate) {
    Expression<Number> number = (Expression<Number>) (Expression<?>) path;
    return switch (aggregate) {
      case SUM -> cb.sum(number);
      case AVG -> cb.avg(number);
      case MIN -> cb.min(number);
      case MAX -> cb.max(number);
      case COUNT -> cb.count(path);
    };
  }

  /**
   * Clé d'un groupe, identique à celle que calcule la table depuis le JSON de la ligne :
   * nom de l'enum, {@code YYYY-MM-DD} pour une date, {@code ""} pour une valeur vide.
   */
  static String groupKey(Object value) {
    if (value == null) {
      return "";
    }
    if (value instanceof Enum<?> e) {
      return e.name();
    }
    if (value instanceof BigDecimal number) {
      return number.stripTrailingZeros().toPlainString(); // 12.50 -> "12.5", comme en JavaScript
    }
    return value.toString();
  }

  @SuppressWarnings({"unchecked", "rawtypes"})
  private static Object convert(Class<?> type, String value) {
    if (type == String.class) {
      return value;
    }
    if (type.isEnum()) {
      return Enum.valueOf((Class<? extends Enum>) type, value);
    }
    if (type == Boolean.class || type == boolean.class) {
      return Boolean.valueOf(value);
    }
    if (type == LocalDate.class) {
      return LocalDate.parse(value);
    }
    if (type == Integer.class || type == int.class) {
      return Integer.valueOf(value);
    }
    if (type == Long.class || type == long.class) {
      return Long.valueOf(value);
    }
    if (type == BigDecimal.class) {
      return new BigDecimal(value);
    }
    if (type == UUID.class) {
      return UUID.fromString(value);
    }
    throw new IllegalArgumentException("Type non géré pour une valeur de filtre ou de groupe : " + type.getSimpleName());
  }

  private static BigDecimal parseNumber(String text) {
    String normalized = text.trim().replace(',', '.');
    if (normalized.isEmpty()) {
      return null;
    }
    try {
      return new BigDecimal(normalized);
    } catch (NumberFormatException e) {
      return null;
    }
  }

  private static String escapeLike(String text) {
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
  }

  private static Order order(CriteriaBuilder cb, Expression<?> expression, boolean descending) {
    return descending ? cb.desc(expression) : cb.asc(expression);
  }

  /** Attribut, éventuellement imbriqué ({@code "client.nom"} : jointure implicite, donc interne). */
  private static Path<Object> path(Root<?> root, String attribute) {
    Path<Object> path = null;
    for (String part : attribute.split("\\.")) {
      path = path == null ? root.get(part) : path.get(part);
    }
    return path;
  }

  private NgTableColumn column(String id, java.util.function.Predicate<NgTableColumn> allowed, String what) {
    NgTableColumn column = columns.get(id);
    if (column == null || !allowed.test(column)) {
      throw new IllegalArgumentException("Colonne non " + what + " : " + id);
    }
    return column;
  }
}
```

</details>

Pour un écran, on déclare les colonnes (mêmes ids qu'en Angular, même type de filtre), puis on expose un `POST` :

```java
package com.example.commandes;

import static com.example.ngtable.NgTableColumn.Aggregate.SUM;
import static com.example.ngtable.NgTableColumn.Filter.BOOLEAN;
import static com.example.ngtable.NgTableColumn.Filter.DATE;
import static com.example.ngtable.NgTableColumn.Filter.ENUM;
import static com.example.ngtable.NgTableColumn.Filter.NUMBER;
import static com.example.ngtable.NgTableColumn.Filter.TEXT;

import com.example.ngtable.NgTable;
import com.example.ngtable.NgTableColumn;
import com.example.ngtable.NgTableExporter;
import com.example.ngtable.NgTableJpaSearch;
import jakarta.persistence.EntityManager;
import java.io.IOException;
import java.io.OutputStream;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CommandeSearchService {

  private final EntityManager em;
  private final NgTableJpaSearch<Commande> search;

  /** Valeur écrite dans le fichier pour chaque colonne : ce que la table affiche. */
  private final NgTableExporter<Commande> exporter = new NgTableExporter<Commande>()
      .column("reference", Commande::getReference)
      .column("client", Commande::getClient)
      .column("statut", c -> c.getStatut() == null ? null : c.getStatut().label())
      .column("montant", Commande::getMontant)
      .column("dateCommande", Commande::getDateCommande)
      .column("urgent", c -> c.isUrgent() ? "Oui" : "Non")
      .column("description", Commande::getDescription);

  public CommandeSearchService(EntityManager em) {
    this.em = em;
    // Une entrée par colonne Angular : même id, et même type de filtre que `filter.type`.
    this.search = new NgTableJpaSearch<>(em, Commande.class, "id", List.of(
        NgTableColumn.of("reference").filter(TEXT).sortable().searchable(),
        NgTableColumn.of("client").filter(ENUM).sortable().searchable().groupable(),
        NgTableColumn.of("statut").filter(ENUM).sortable().groupable(),
        NgTableColumn.of("montant").filter(NUMBER).sortable().aggregate(SUM),
        NgTableColumn.of("dateCommande").filter(DATE).sortable().groupable(),
        NgTableColumn.of("urgent").filter(BOOLEAN).sortable().groupable(),
        NgTableColumn.of("description").searchable()));
  }

  @Transactional(readOnly = true)
  public NgTable.Result<CommandeDto> search(NgTable.Query query) {
    NgTable.Result<Commande> result = search.search(query);
    return new NgTable.Result<>(
        result.rows().stream().map(CommandeDto::from).toList(), result.total(), result.groupSummaries());
  }

  /** Valide la demande d'export et compte les lignes, avant tout envoi au navigateur. */
  @Transactional(readOnly = true)
  public NgTableExporter.Download prepareExport(NgTable.ExportRequest request) {
    return exporter.prepare(request, search.countAll(request.query()));
  }

  /** Écrit le fichier : les lignes sont lues et écrites au fil de l'eau. */
  @Transactional(readOnly = true)
  public void export(NgTable.ExportRequest request, NgTableExporter.Download download, OutputStream out) throws IOException {
    try (Stream<Commande> rows = search.streamAll(request.query())) {
      // Détachées une à une : le contexte de persistance ne grossit pas avec l'export.
      exporter.write(download, request.columns(), rows.peek(em::detach), out);
    }
  }
}
```

```java
package com.example.commandes;

import com.example.ngtable.NgTable;
import com.example.ngtable.NgTableExporter;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeParseException;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/commandes")
public class CommandeController {

  private final CommandeSearchService service;

  public CommandeController(CommandeSearchService service) {
    this.service = service;
  }

  /** POST plutôt que GET : les filtres (un objet) passent mal en paramètres d'URL. */
  @PostMapping("/search")
  public NgTable.Result<CommandeDto> search(@RequestBody NgTable.Query query) {
    return service.search(query);
  }

  /**
   * Export de toutes les lignes de la requête (pas seulement la page), avec les colonnes
   * affichées : le corps est ce qu'émet {@code (remoteExportRequested)}.
   */
  @PostMapping("/export")
  public void export(@RequestBody NgTable.ExportRequest request, HttpServletResponse response) throws IOException {
    // Validation d'abord : une erreur ici donne un 400, pas un fichier tronqué.
    NgTableExporter.Download download = service.prepareExport(request);
    response.setContentType(download.contentType());
    response.setHeader(HttpHeaders.CONTENT_DISPOSITION,
        ContentDisposition.attachment().filename(download.filename(), StandardCharsets.UTF_8).build().toString());
    response.setHeader("X-Export-Rows", Long.toString(download.rowCount()));
    service.export(request, download, response.getOutputStream());
  }

  /** Colonne inconnue, valeur de filtre invalide, page trop grande : 400 plutôt que 500. */
  @ExceptionHandler({IllegalArgumentException.class, DateTimeParseException.class})
  public ResponseEntity<String> badRequest(RuntimeException e) {
    return ResponseEntity.badRequest().body(e.getMessage());
  }
}
```

<details>
<summary>L'entité et le DTO de l'exemple</summary>

```java
package com.example.commandes;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
// Index sur les colonnes filtrées, triées et regroupées.
@Table(indexes = {
    @Index(columnList = "statut"),
    @Index(columnList = "client"),
    @Index(columnList = "montant"),
    @Index(columnList = "date_commande"),
})
public class Commande {

  @Id
  @GeneratedValue
  private Long id;
  private String reference;
  private String client;
  @Enumerated(EnumType.STRING)
  private CommandeStatut statut;
  private BigDecimal montant;
  private LocalDate dateCommande;
  private boolean urgent;
  private String description;

  protected Commande() {
  }

  public Commande(String reference, String client, CommandeStatut statut, BigDecimal montant,
                  LocalDate dateCommande, boolean urgent, String description) {
    this.reference = reference;
    this.client = client;
    this.statut = statut;
    this.montant = montant;
    this.dateCommande = dateCommande;
    this.urgent = urgent;
    this.description = description;
  }

  public Long getId() { return id; }
  public String getReference() { return reference; }
  public String getClient() { return client; }
  public CommandeStatut getStatut() { return statut; }
  public BigDecimal getMontant() { return montant; }
  public LocalDate getDateCommande() { return dateCommande; }
  public boolean isUrgent() { return urgent; }
  public String getDescription() { return description; }
}
```

```java
package com.example.commandes;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Une ligne de la table : les noms des champs sont ceux lus par les `valueAccessor` Angular. */
public record CommandeDto(String id, String reference, String client, CommandeStatut statut, BigDecimal montant,
                          LocalDate dateCommande, boolean urgent, String description) {

  static CommandeDto from(Commande c) {
    return new CommandeDto(String.valueOf(c.getId()), c.getReference(), c.getClient(), c.getStatut(), c.getMontant(),
        c.getDateCommande(), c.isUrgent(), c.getDescription());
  }
}
```

```java
package com.example.commandes;

public enum CommandeStatut {
  BROUILLON("Brouillon"),
  VALIDEE("Validée"),
  EXPEDIEE("Expédiée"),
  ANNULEE("Annulée");

  /** Libellé affiché (celui des options du filtre côté Angular), utilisé dans les exports. */
  private final String label;

  CommandeStatut(String label) {
    this.label = label;
  }

  public String label() {
    return label;
  }
}
```

</details>

#### Export généré par le serveur

Avec `[exportMode]="'remote'"`, le bouton « Exporter » émet `(remoteExportRequested)`. Le serveur y trouve la requête courante, plus les colonnes affichées (`columns`), le format (`format`) et le nom de fichier (`filename`). Il renvoie le fichier de **toutes** les lignes de la requête, pas seulement la page affichée. Les groupes repliés sont inclus : replier change l'affichage, pas les données.

```html
<ng-table [exportEnabled]="true" [exportMode]="'remote'" [exportFormat]="'xlsx'" [exportFilename]="'commandes'"
          (remoteExportRequested)="exporter($event)" ... />
```

```ts
exporter(request: NgTableRemoteExportRequest): void {
  this.http.post('/api/commandes/export', request, {observe: 'response', responseType: 'blob'}).subscribe((response) => {
    const filename = /filename="?([^";]+)"?/.exec(response.headers.get('Content-Disposition') ?? '')?.[1] ?? 'export';
    const url = URL.createObjectURL(response.body!);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  });
}
```

Côté Spring, `NgTableExporter` écrit le fichier au fil de l'eau : les lignes sont lues en flux (`NgTableJpaSearch.streamAll`), puis détachées une à une. Aucune n'est gardée en mémoire.

- **CSV** : même format que l'export local de la table, avec le séparateur `;`, un BOM UTF-8 et des guillemets si nécessaire.
- **XLSX** (Apache POI, SXSSF) : nombres et dates typés (sommables et triables dans Excel), en-têtes en gras et figés.

La demande est validée **avant** d'écrire le fichier (colonnes connues, format, nombre de lignes). Une erreur donne donc un 400, et jamais un fichier tronqué.

<details>
<summary><code>NgTableExporter.java</code> : écriture CSV et XLSX en continu</summary>

```java
package com.example.ngtable;

import java.io.BufferedWriter;
import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Stream;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xssf.streaming.SXSSFSheet;
import org.apache.poi.xssf.streaming.SXSSFWorkbook;

/**
 * Écrit l'export demandé par {@code (remoteExportRequested)} : les colonnes affichées, dans
 * l'ordre et avec les libellés de la table, en CSV (comme l'export local : séparateur
 * {@code ;}, UTF-8 avec BOM) ou en XLSX (nombres, dates et booléens typés, en-têtes figés).
 * Les lignes sont écrites au fil de l'eau : rien n'est chargé en entier en mémoire.
 *
 * @param <E> type des lignes
 */
public class NgTableExporter<E> {

  public enum Format { CSV, XLSX }

  /** Ce que le contrôleur met dans les en-têtes HTTP, avant d'écrire le fichier. */
  public record Download(Format format, String filename, String contentType, long rowCount) {
  }

  private final Map<String, Function<? super E, ?>> values = new LinkedHashMap<>();
  private int maxRows = 200_000;

  /**
   * Colonne exportable : id de la colonne Angular, et valeur écrite dans le fichier
   * (texte affiché, nombre, {@code LocalDate}, booléen...).
   */
  public NgTableExporter<E> column(String id, Function<? super E, ?> value) {
    values.put(id, value);
    return this;
  }

  /** Nombre maximal de lignes exportées (200 000 par défaut). */
  public NgTableExporter<E> maxRows(int maxRows) {
    this.maxRows = maxRows;
    return this;
  }

  /**
   * Vérifie la demande AVANT d'écrire quoi que ce soit : une erreur au milieu d'un fichier
   * déjà envoyé donnerait un téléchargement tronqué au lieu d'une erreur 400.
   */
  public Download prepare(NgTable.ExportRequest request, long rowCount) {
    Format format = switch (request.format().toLowerCase(Locale.ROOT)) {
      case "csv" -> Format.CSV;
      case "xlsx" -> Format.XLSX;
      default -> throw new IllegalArgumentException("Format d'export inconnu : " + request.format());
    };
    if (request.columns().isEmpty()) {
      throw new IllegalArgumentException("Aucune colonne à exporter");
    }
    for (NgTable.ExportColumn column : request.columns()) {
      if (!values.containsKey(column.id())) {
        throw new IllegalArgumentException("Colonne non exportable : " + column.id());
      }
    }
    if (rowCount > maxRows) {
      throw new IllegalArgumentException(
          "Export limité à " + maxRows + " lignes (" + rowCount + " demandées) : affinez les filtres");
    }
    String base = request.filename().replaceAll("[^\\p{L}\\p{N}._ -]", "").strip();
    String filename = (base.isEmpty() ? "export" : base) + (format == Format.XLSX ? ".xlsx" : ".csv");
    String contentType = format == Format.XLSX
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "text/csv;charset=UTF-8";
    return new Download(format, filename, contentType, rowCount);
  }

  public void write(Download download, List<NgTable.ExportColumn> columns, Stream<? extends E> rows, OutputStream out)
      throws IOException {
    List<Function<? super E, ?>> accessors = columns.stream().<Function<? super E, ?>>map(c -> values.get(c.id())).toList();
    if (download.format() == Format.XLSX) {
      writeXlsx(columns, accessors, rows.iterator(), out);
    } else {
      writeCsv(columns, accessors, rows.iterator(), out);
    }
  }

  private void writeCsv(List<NgTable.ExportColumn> columns, List<Function<? super E, ?>> accessors,
                        Iterator<? extends E> rows, OutputStream out) throws IOException {
    Writer writer = new BufferedWriter(new OutputStreamWriter(out, StandardCharsets.UTF_8));
    // BOM UTF-8 : sans lui, Excel lit le CSV en Latin-1 et corrompt les accents.
    writer.write('﻿');
    writeCsvLine(writer, columns.stream().map(NgTable.ExportColumn::header).toList());
    while (rows.hasNext()) {
      E row = rows.next();
      writer.write("\r\n");
      writeCsvLine(writer, accessors.stream().map(accessor -> text(accessor.apply(row))).toList());
    }
    writer.flush();
  }

  private static void writeCsvLine(Writer writer, List<String> cells) throws IOException {
    for (int i = 0; i < cells.size(); i++) {
      if (i > 0) {
        writer.write(';');
      }
      String cell = cells.get(i);
      boolean quote = cell.indexOf('"') >= 0 || cell.indexOf(';') >= 0 || cell.indexOf('\n') >= 0 || cell.indexOf('\r') >= 0;
      writer.write(quote ? '"' + cell.replace("\"", "\"\"") + '"' : cell);
    }
  }

  private void writeXlsx(List<NgTable.ExportColumn> columns, List<Function<? super E, ?>> accessors,
                         Iterator<? extends E> rows, OutputStream out) throws IOException {
    // 100 lignes en mémoire au plus : les autres sont écrites dans un fichier temporaire.
    SXSSFWorkbook workbook = new SXSSFWorkbook(100);
    try {
      SXSSFSheet sheet = workbook.createSheet("Export");
      Font bold = workbook.createFont();
      bold.setBold(true);
      CellStyle headerStyle = workbook.createCellStyle();
      headerStyle.setFont(bold);
      CellStyle dateStyle = workbook.createCellStyle();
      dateStyle.setDataFormat(workbook.getCreationHelper().createDataFormat().getFormat("dd/mm/yyyy"));
      CellStyle dateTimeStyle = workbook.createCellStyle();
      dateTimeStyle.setDataFormat(workbook.getCreationHelper().createDataFormat().getFormat("dd/mm/yyyy hh:mm"));

      Row header = sheet.createRow(0);
      for (int i = 0; i < columns.size(); i++) {
        Cell cell = header.createCell(i);
        cell.setCellValue(columns.get(i).header());
        cell.setCellStyle(headerStyle);
        sheet.setColumnWidth(i, Math.min(60, Math.max(12, columns.get(i).header().length() + 4)) * 256);
      }
      sheet.createFreezePane(0, 1);

      int rowIndex = 1;
      while (rows.hasNext()) {
        E row = rows.next();
        Row line = sheet.createRow(rowIndex++);
        for (int i = 0; i < accessors.size(); i++) {
          Object value = accessors.get(i).apply(row);
          if (value == null) {
            continue;
          }
          Cell cell = line.createCell(i);
          switch (value) {
            case Number number -> cell.setCellValue(number.doubleValue());
            case Boolean bool -> cell.setCellValue(bool);
            case LocalDate date -> {
              cell.setCellValue(date);
              cell.setCellStyle(dateStyle);
            }
            case LocalDateTime dateTime -> {
              cell.setCellValue(dateTime);
              cell.setCellStyle(dateTimeStyle);
            }
            default -> cell.setCellValue(text(value));
          }
        }
      }
      workbook.write(out);
    } finally {
      workbook.close(); // supprime aussi les fichiers temporaires (POI 5)
    }
  }

  private static String text(Object value) {
    if (value == null) {
      return "";
    }
    if (value instanceof BigDecimal number) {
      // 97.80 (échelle de la colonne SQL) -> "97.8", comme l'export local de la table.
      return number.stripTrailingZeros().toPlainString();
    }
    return value.toString();
  }
}
```

</details>

Dépendance à ajouter pour le XLSX :

```xml
<dependency>
  <groupId>org.apache.poi</groupId>
  <artifactId>poi-ooxml</artifactId>
  <version>5.5.1</version>
</dependency>
```

#### Points d'attention

- **Sécurité** : seules les colonnes déclarées dans `NgTableColumn` peuvent être triées, filtrées, cherchées ou regroupées. Un id inconnu donne une erreur 400, et ne sert jamais à construire la requête. La taille de page est plafonnée (`maxPageSize`, 500 par défaut).
- **Pagination obligatoire** : `page.size = 0` (pagination désactivée côté Angular) est refusé, pour ne jamais renvoyer une table entière. Activez `[paginator]` ou `[pageTrackingEnabled]`.
- **Groupe vide (NULL)** : sa place suit la base (en fin de liste en croissant sous PostgreSQL, en tête sous H2 ou MySQL). La table suit l'ordre reçu, et lignes et résumés utilisent le même `ORDER BY` : l'affichage reste cohérent.
- **Colonnes regroupables** : réservez `groupable()` aux enums, textes, booléens et `LocalDate`. Pour un `LocalDateTime`, la clé du serveur (`2026-01-12T08:30`) ne correspondrait pas toujours au JSON (`2026-01-12T08:30:00`). Regroupez plutôt sur une colonne `LocalDate`.
- **Accents** : la recherche ignore la casse, pas les accents. Sous PostgreSQL, l'extension `unaccent` (via `cb.function("unaccent", ...)`) fait comme la table en mode local.
- **Performances** : trois requêtes par chargement (page, total, résumés). Indexez les colonnes filtrées, triées et regroupées. Une recherche `LIKE '%mot%'` n'utilise pas d'index B-tree : sur de gros volumes, préférez un index trigramme (`pg_trgm`) ou une recherche plein texte.
- **Associations** : un attribut imbriqué (`NgTableColumn.of("client", "client.nom")`) passe par une jointure implicite, donc interne. Les lignes sans client disparaissent : déclarez une jointure externe si besoin.

### Étape 17bis — Pagination et traduction

Le paginateur intégré (`[paginator]="true"`) tire ses textes de `[labels]` : rien d'autre à traduire. `NgTablePaginatorIntl` et `provideNgTablePaginatorIntl()` ont été retirés avec la dépendance à Angular Material ; si vous utilisez votre propre `<mat-paginator>` ailleurs, fournissez votre `MatPaginatorIntl`.

### Étape 18 — Vues sauvegardées

Ajoutez un système "vues nommées" (colonnes/ordre/largeurs/tri/filtres/pagination), persistées automatiquement :

```html
<ng-table
  [viewsEnabled]="true"
  [viewsStorageKey]="'commandes-list'"
  [columnVisibility]="visibleColumns()"
  (columnVisibilityChange)="visibleColumns.set($event)"
  (viewActivated)="onViewActivated($event)"
  [pageTrackingEnabled]="true"
  [pageIndex]="pageIndex()"
  [pageSize]="pageSize()"
  (pageIndexChange)="pageIndex.set($event)"
  (viewPaginationRestore)="pageIndex.set($event.pageIndex); pageSize.set($event.pageSize)"
  ...
/>
```

```ts
// Nécessaire UNIQUEMENT parce que columnVisibility est ici contrôlé (voir Étape 11) —
// sans ça, activer une vue ne resynchroniserait pas le signal du parent.
onViewActivated(view: NgTableView | null): void {
  if (!view) return;
  this.visibleColumns.set({...view.state.columnVisibility});
}
```

ℹ️ Avec le paginateur intégré (`[paginator]="true"`), ce qui suit ne vous concerne pas : la pagination d'une vue est réappliquée automatiquement.

⚠️ **Piège fréquent** (paginateur externe) : `[pageIndex]`/`[pageSize]` sont **entièrement contrôlés** — comme `column­Visibility`, `sort`, `filters`... sauf qu'ici il n'y a pas de mode "non contrôlé" de secours (contrairement à `columnVisibility` qui gère un état interne si vous ne le bindez pas). Sans le binding `(viewPaginationRestore)` ci-dessus, la page/taille de page sauvegardées dans une vue ne sont **jamais réappliquées** à l'activation : ng-table les calcule et les émet, mais ne peut pas écrire lui-même dans vos propres signaux `pageIndex`/`pageSize`. C'est la cause la plus courante d'un "la taille de page ne se restaure pas en changeant de vue".

Pour persister ailleurs qu'en `localStorage` (backend, fichier...), passez en mode contrôlé :

```html
<ng-table [viewsEnabled]="true" [viewsStore]="viewsStore()" (viewsStoreChange)="onViewsStoreChange($event)" ... />
```

```ts
onViewsStoreChange(store: NgTableViewsStore): void {
  this.viewsStore.set(store);
  this.viewsApi.save(store).subscribe();
}
```

### Étape 18bis — Export (CSV / Excel local ou génération serveur)

Un bouton "Exporter" dans la barre d'actions, avec deux modes au choix via `exportMode` :

**Mode `local`** (défaut) — `ng-table` génère lui-même le fichier, aucune requête réseau :

```html
<ng-table [exportEnabled]="true" [exportFilename]="'commandes'" ... />

<!-- Excel (.xlsx) plutôt que CSV -->
<ng-table [exportEnabled]="true" [exportFormat]="'xlsx'" [exportFilename]="'commandes'" ... />
```

Le `.xlsx` est produit par la lib elle-même, **sans dépendance**. Les nombres et booléens restent typés, donc Excel peut les additionner et les trier. La ligne d'en-tête est en gras et figée. Une `Date` est exportée au format ISO (`2026-01-12`). Le CSV utilise `;` comme séparateur et un BOM UTF-8, pour qu'Excel en français l'ouvre correctement.

Au clic, si les données locales tiennent sur plusieurs pages (`pageTrackingEnabled=true` avec plus d'une page), une boîte de dialogue demande la plage à exporter ("de la page 1 à la page X", X = le nombre total de pages après filtrage) ; sinon le fichier est généré immédiatement avec toutes les lignes filtrées/triées. Colonnes exportées : celles actuellement visibles, dans leur ordre courant.

```ts
{
  id: 'montant',
  header: 'Montant',
  valueAccessor: (c) => `${c.montant} €`,       // affiché en cellule
  exportValueAccessor: (c) => c.montant,        // exporté en CSV : valeur numérique brute
}
{id: 'actions', header: 'Actions', valueAccessor: () => '', cellTemplate: actionsTpl, exportable: false}
```

**Mode `remote`** — le back génère l'export (fichier volumineux, job asynchrone...) ; `ng-table` ne fait qu'émettre une demande, à vous de construire la requête et de gérer le résultat :

```html
<ng-table [exportEnabled]="true" [exportMode]="'remote'" (remoteExportRequested)="onExportRequested($event)" ... />
```

```ts
onExportRequested(request: NgTableRemoteExportRequest): void {
  // Ajoutez vos propres paramètres (ex. depuis un store applicatif) avant l'appel :
  this.exportApi.generate({...request, locale: this.currentLocale()}).subscribe((res) => {
    window.open(res.downloadUrl, '_blank');
  });
}
```

`NgTableRemoteExportRequest` reprend la requête courante, comme `remoteQueryChange` (`{sort, sorts, filters, page, search, groupBy, collapsedGroups}`). Elle ajoute ce qu'il faut au serveur pour produire le même fichier que l'export local :

- `columns` : les colonnes visibles, dans l'ordre affiché (colonne de référence et colonnes épinglées comprises), sans celles marquées `exportable: false`. Chacune est donnée par `{id, header}`, avec le libellé déjà traduit.
- `format` : `[exportFormat]` (`'csv'` ou `'xlsx'`).
- `filename` : `[exportFilename]`, sans extension.

Un backend Spring Boot qui génère ce fichier est décrit à l'Étape 17ter. Aucun appel serveur n'est fait par `ng-table` : c'est le seul mode qui a du sens pour un export portant sur des données que le composant n'a pas (le grid affiche peut-être une page, mais l'export porte sur l'ensemble des lignes correspondant aux filtres côté back).

### Export Excel mis en forme (`exportFormat: 'xlsx'`)

Avec `[exportFormat]="'xlsx'"`, le classeur est **mis en forme** par défaut, sans aucune dépendance (le fichier est écrit à la main, vérifié dans Excel) :

- **En-têtes** colorés (l'accent `--ngt-primary` du thème, texte blanc ou foncé selon le contraste), texte en gras, ligne figée et **répétée à l'impression**, **filtre automatique** sur la ligne d'en-têtes.
- **Lignes alternées**, filets fins, quadrillage masqué, largeurs de colonnes ajustées au contenu (8 à 60 caractères), mise en page paysage sur une page de large.
- **Vrais types Excel** : les `Date` deviennent de vraies dates (`jj/mm/aaaa`, ou avec l'heure s'il y en a une), les nombres décimaux sont à 2 chiffres avec séparateur de milliers, les entiers de 100 000 et plus ont le séparateur, les booléens sont centrés.

```ts
{id: 'montant', header: 'Montant', valueAccessor: (c) => c.montant,
 excel: {numFmt: '#,##0.00 "€"', width: 16, align: 'right'}}
```

`NgTableColumn.excel` règle une colonne (format de nombre ou de date Excel, largeur, alignement). Côté tableau : `[exportXlsxOptions]="{headerFill: '#7c3aed', zebra: '#f5f3ff', autoFilter: true, sheetName: 'Commandes'}"`. `[exportXlsxStyle]="'plain'"` rend l'ancien classeur brut (en-têtes en gras). La fonction `toStyledXlsx(matrix, options)` est exportée pour produire un classeur de la même façon hors du composant. Le CSV est inchangé.
### Étape 18ter — Indicateur de chargement

`[loading]="true"` affiche un overlay centré au milieu de la table (bloque l'interaction avec les lignes tant qu'il est visible) — c'est au parent de le piloter, `ng-table` ne sait pas lui-même qu'une requête est en cours :

```html
<ng-table [loading]="isLoading()" [columns]="columns" [rows]="rows()" />
```

```ts
readonly isLoading = signal(false);

fetch(query: NgTableRemoteQuery): void {
  this.isLoading.set(true);
  this.api.search(query).subscribe({
    next: (res) => { this.serverRows.set(res.items); this.total.set(res.total); },
    complete: () => this.isLoading.set(false),
  });
}
```

Sans rien fournir de plus, un spinner par défaut s'affiche (CSS pur, aucune dépendance). Pour un rendu custom (logo animé, barre de progression...), fournissez `[loadingTemplate]` :

```html
<ng-table [loading]="isLoading()" [loadingTemplate]="myLoader()" ... />
<ng-template #myLoader>
  <div class="mon-loader"><mat-spinner diameter="40" /></div>
</ng-template>
```

```ts
protected readonly myLoader = viewChild<TemplateRef<unknown>>('myLoader');
```

### Étape 19 — Personnaliser les textes et l'internationalisation

Sans rien faire, tous les textes sont en français. Pour surcharger ponctuellement :

```html
<ng-table [labels]="{resetFiltersButton: 'Effacer', noData: 'Aucune commande'}" ... />
```

Pour une vraie prise en charge multilingue (ex. avec `@ngx-translate/core`), calculez `labels` dans un `computed()` qui se recalcule au changement de langue, et traduisez `header`/`filter.label`/`copy.tooltip` de la même façon :

```ts
private readonly langTick = signal(0);

constructor() {
  this.translate.onLangChange.subscribe(() => this.langTick.update((v) => v + 1));
}

readonly tableLabels = computed<Partial<NgTableLabels>>(() => {
  this.langTick();
  return {
    columnsButton: this.translate.instant('COMMANDES.COLUMNS_BUTTON'),
    resetFiltersButton: this.translate.instant('COMMANDES.RESET_FILTERS'),
    filterBy: this.translate.instant('COMMON.FILTER_BY', {field: '{field}'}), // {field} : jeton propre à ng-table
    noData: this.translate.instant('COMMANDES.EMPTY'),
    // ... les autres clés de NgTableLabels selon vos besoins
  };
});

readonly columns = computed<NgTableColumn<Commande>[]>(() => {
  this.langTick();
  return [
    {id: 'reference', header: this.translate.instant('COMMANDES.COL_REFERENCE'), valueAccessor: (c) => c.reference},
    // ...
  ];
});
```

```html
<ng-table [labels]="tableLabels()" [columns]="columns()" ... />
```

### Étape 20 — Personnaliser le style

Sans rien faire, le composant a un style neutre par défaut. Pour l'adapter à votre charte (ex. une seule couleur d'accent) :

```css
:root {
  --app-primary: #7c3aed;
  --app-primary-soft: rgba(124, 58, 237, 0.16);
  --app-primary-outline: rgba(124, 58, 237, 0.34);
}
```

Liste complète des 14 variables (bordures, fonds, texte, ombre...) : voir "Personnaliser le style" plus bas.

### Étape 21 — Exemple complet "tout-en-un"

Récapitulatif combinant tout ce qui précède sur un seul écran (mode `remote`, vues, sélection, détail, menu contextuel) :

```html
<ng-table
  (cellCopied)="onCellCopied($event)"
  (columnVisibilityChange)="visibleColumns.set($event)"
  (detailToggle)="onDetailToggle($event)"
  (remoteQueryChange)="fetch($event)"
  (rowContextMenu)="onRowContextMenu($event)"
  (selectionChange)="onSelectionChange($event)"
  (viewActivated)="onViewActivated($event)"
  [columns]="columns()"
  [columnVisibility]="visibleColumns()"
  [dataMode]="'remote'"
  [detailRowTemplate]="detailTpl"
  [inlineFilterColumnIds]="['reference', 'client', 'statut']"
  [inlineFilters]="true"
  [labels]="tableLabels()"
  [pageIndex]="pageIndex()"
  [pageSize]="pageSize()"
  [pageTrackingEnabled]="true"
  [rowContextMenuEnabled]="true"
  [rowContextMenuTemplate]="rowMenu"
  [rowKeyAccessor]="(row) => row.id"
  [rowSelectionEnabled]="true"
  [rows]="serverRows()"
  [showActiveFiltersBar]="true"
  [viewsEnabled]="true"
  [viewsStorageKey]="'commandes-list'"
/>
<mat-paginator [length]="total()" [pageIndex]="pageIndex()" [pageSize]="pageSize()" (page)="onPageChange($event)" />

<ng-template #detailTpl let-row> ... </ng-template>
<ng-template #rowMenu let-row> ... </ng-template>
```

Chaque option activée ici a été introduite isolément dans les étapes précédentes — revenez-y pour le détail de son fonctionnement.

## Référence API

> La référence **générée depuis le code** (TypeDoc : classes, entrées, sorties, types, commentaires) fait foi : `npm run docs:api` la produit dans `dist/docs/api`, et le site de documentation la publie sous `api/`. Les tableaux ci-dessous sont écrits à la main et peuvent avoir un retard sur le code.

### `NgTableColumn<T>`

| Champ                                      | Type                                                                   | Description                                                                                                                                    |
|--------------------------------------------|------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------|
| `id`                                       | `string`                                                               | Identifiant unique (visibilité, ordre, tri, filtres, vues).                                                                                    |
| `header`                                   | `string`                                                               | Libellé d'en-tête, affiché **tel quel** (texte déjà résolu — pas de clé i18n).                                                                 |
| `valueAccessor`                            | `(row: T) => unknown`                                                  | Valeur brute de la cellule (affichée si pas de `cellTemplate`).                                                                                |
| `visible?`                                 | `boolean`                                                              | Visibilité par défaut (mode non contrôlé), `true` si omis.                                                                                     |
| `sortable?`                                | `boolean`                                                              | Active le tri sur cette colonne.                                                                                                               |
| `resizable?`                               | `boolean`                                                              | Active le redimensionnement (drag sur la bordure du `<th>`, double-clic = auto-fit).                                                           |
| `widthPx?` / `minWidthPx?` / `maxWidthPx?` | `number`                                                               | Contraintes de largeur.                                                                                                                        |
| `cellTemplate?`                            | `TemplateRef<{$implicit: T; row: T; value: unknown; column}>`          | Template custom de cellule.                                                                                                                    |
| `align?`                                   | `'start' \| 'center' \| 'end'`                                        | Alignement de l'en-tête, des cellules et du total. Par défaut : `'end'` pour une colonne de nombres (filtre numérique, ou valeurs de type `number` sans gabarit ni mise en forme), `'start'` sinon. |
| `numberFormat?`                            | `boolean \| Intl.NumberFormatOptions`                                  | Affiche les nombres au format de la langue du navigateur (« 989 810,5 »). `true` : deux décimales au plus. L'affichage seul change : tri, filtres, export et copie lisent la valeur. À éviter sur un identifiant numérique (année, code postal). |
| `dateFormat?`                              | `boolean \| Intl.DateTimeFormatOptions`                                | Affiche les dates (`Date`, texte ISO, millisecondes) au format de la langue. `true` : date courte. |
| `textOverflow?`                            | `'truncate' \| 'wrap'`                                                 | Comportement du texte quand il dépasse la colonne, `valueAccessor` ou `cellTemplate` (`'truncate'` par défaut dans les deux cas ; tooltip au survol si réellement tronqué, sauf pour `cellTemplate`). |
| `revealOnHover?`                           | `boolean`                                                              | Ne montre le contenu de la cellule qu'au survol de la ligne, quand le focus y est ou quand elle est sélectionnée. Pour une colonne de boutons d'action. Toujours visible sur écran tactile et en cartes. |
| `sortValueAccessor?`                       | `(row: T) => string \| number \| boolean \| Date \| null \| undefined` | Valeur utilisée pour le tri si différente de `valueAccessor`.                                                                                  |
| `filter?`                                  | `NgTableFilterConfig`                                                  | Configuration du filtre (voir plus bas).                                                                                                       |
| `filterPredicate?`                         | `(row: T, filterValue: string) => boolean`                             | Logique de filtrage custom (remplace le filtrage par défaut).                                                                                  |
| `mobileRowActions?`                        | `boolean`                                                              | Colonne d'actions condensée affichée en vue mobile (les autres colonnes sont masquées).                                                        |
| `copy?`                                    | `boolean \| {valueAccessor?, tooltip?}`                                | Bouton "copier" sur la cellule. `true` copie `valueAccessor(row)` ; l'objet permet un accessor/tooltip dédiés (`tooltip` = texte déjà résolu). |
| `exportable?`                              | `boolean`                                                               | Exclut la colonne de l'export CSV si `false` (utile pour une colonne d'actions/boutons). `true` par défaut.                                    |
| `exportValueAccessor?`                     | `(row: T) => string \| number \| boolean \| null \| undefined`         | Valeur exportée si différente de `valueAccessor` (ex. valeur brute plutôt que le rendu riche d'un `cellTemplate`).                              |
| `excel?`                                 | `{numFmt?, width?, align?}`                                          | Mise en forme de la colonne dans l'export `xlsx` stylé (format Excel, largeur en caractères, alignement). |
| `searchable?`                              | `boolean \| (row: T) => string`                                        | Recherche globale : `false` exclut la colonne ; une fonction fournit le texte cherché. Défaut : la valeur de `valueAccessor`.                   |
| `aggregate?`                               | `'sum' \| 'avg' \| 'min' \| 'max' \| 'count' \| (rows: T[]) => unknown` | Agrégat affiché dans les en-têtes de groupe et la ligne de totaux.                                                                             |
| `groupable?`                               | `boolean`                                                              | Proposée dans le menu « Grouper ». Défaut : oui si la colonne est triable ou filtrable.                                                         |
| `pinned?`                                  | `'left' \| 'right'`                                                    | Épingle la colonne au bord gauche/droit pendant le défilement horizontal. Les colonnes épinglées sont regroupées à leur bord, dans leur ordre courant. |

### `NgTableFilterConfig`

```ts
interface NgTableFilterConfig {
  type?: ColumnFilterType;   // 'text' | 'number' | 'numberRange' | 'date' (jour unique) | 'range' (période) | 'boolean' | 'enum' | 'search' | 'email' | ...
  operator?: NgTableTextOperator;  // filtres texte : 'contains' (défaut) | 'equals' | 'startsWith' | 'endsWith'
  options?: {value: string; label: string}[];   // options statiques (select) — label = texte déjà résolu
  optionsLoader?: () => Observable<...> | Promise<...>;  // options chargées à la demande
  placeholder?: string;
  label?: string;             // libellé affiché dans le menu de filtre / la barre de filtres actifs
  component?: Type<unknown>;  // renderer de filtre 100% custom
  componentInputs?: Record<string, unknown>;
}
```

- `type`/`options`/`placeholder` alimentent le rendu standard interne.
- `optionsLoader` charge les options à la demande (ouverture du menu filtre, ou en eager si `inlineFilters=true`), avec mémoïsation par colonne.
- `component`/`componentInputs` branchent un composant de filtre entièrement custom — il doit exposer `@Input() value` et `@Output() valueChange`.
- La valeur de filtre est toujours une **`string`** (y compris select/date) — c'est au `filterPredicate` ou au filtrage par défaut de l'interpréter.

### Inputs

| Input                       | Type                                                             | Défaut    | Description                                                                                                          |
|-----------------------------|--------------------------------------------------------------------|-----------|----------------------------------------------------------------------------------------------------------------------|
| `rows`                      | `T[]`                                                            | `[]`      | Données source. `T` est inféré depuis `[rows]` / `[columns]` (voir « Typage »).                                    |
| `columns`                   | `NgTableColumn<T>[]`                                             | `[]`      | Définition des colonnes.                                                                                             |
| `columnVisibility`          | `Record<string, boolean> \| null`                                | `null`    | Mode contrôlé de la visibilité.                                                                                      |
| `columnOrder`               | `ReadonlyArray<string> \| null`                                  | `null`    | Mode contrôlé de l'ordre des colonnes.                                                                               |
| `filters`                   | `Record<string, string> \| null`                                 | `null`    | Mode contrôlé des filtres.                                                                                           |
| `labels`                    | `Partial<NgTableLabels>`                                         | `{}`      | Textes à surcharger (voir "Personnaliser les textes").                                                              |
| `ariaLabel`                 | `string \| null`                                                 | `null`    | `aria-label` du `<table>` (ex. "Liste des commandes"). `null` = `labels.tableLabel` (générique, toujours présent).   |
| `emptyLabel`                | `string \| null`                                                 | `null`    | Message si liste vide ; `null` = utilise `labels.noData`. Liste vidée par les filtres : `labels.noDataFiltered` et un bouton de réinitialisation. |
| `emptyTemplate`             | `TemplateRef<{ $implicit: boolean; filtered: boolean }> \| null` | `null`      | Contenu de l'état vide, à la place de l'icône et du texte par défaut. `filtered` vaut `true` quand un filtre ou une recherche ne laisse aucune ligne. |
| `loading`                   | `boolean`                                                        | `false`   | Affiche un overlay de chargement centré sur la table (bloque l'interaction tant qu'il est visible). Piloté par le parent. |
| `loadingTemplate`           | `TemplateRef<unknown> \| null`                                   | `null`    | Contenu custom de l'overlay de chargement ; `null` = spinner intégré.                                                 |
| `minTableWidthPx`           | `number`                                                         | `760`     | Largeur mini avant scroll horizontal (desktop). Le tableau ne descend jamais sous la somme des largeurs mini de ses colonnes visibles (`widthPx`, sinon `minWidthPx`, sinon 120 px) : au-delà, il défile au lieu d'écraser les en-têtes. |
| `rowClassFn`                | `(row) => string \| string[] \| Record<string, boolean> \| null` | `null`    | Classes CSS dynamiques par ligne. Calculées une fois par ligne rendue ; les signaux lus dans la fonction sont suivis. |
| `rowTrackBy`                | `TrackByFunction<any> \| null`                                   | `null`    | `trackBy` de rendu (perf) uniquement — n'affecte jamais la clé de sélection/expansion, qui vient de `rowKeyAccessor`/`row.id`. |
| `rowKeyAccessor`            | `(row) => unknown`                                               | `null`    | Clé métier stable (sélection, expansion, feedback copie, trackBy de rendu). Recommandé si `row.id` n'est pas fiable. |
| `detailRowTemplate`         | `TemplateRef<{$implicit, row}>`                                  | `null`    | Template de la ligne détail. `null` = pas de ligne détail.                                                           |
| `detailRowWhen`             | `(index, row) => boolean`                                        | `null`    | Mode contrôlé par index+row de l'expansion.                                                                          |
| `expandedRowKeys`           | `ReadonlyArray<unknown> \| null`                                 | `null`    | Mode contrôlé par clé de l'expansion.                                                                                |
| `detailRowToggleButton`     | `boolean`                                                        | `true`    | Bouton natif déplier / replier (colonne en tête) dès qu'un `detailRowTemplate` est fourni. `false` le retire.        |
| `detailRowToggleOnRowClick` | `boolean`                                                        | `true`    | Mode non contrôlé : clic sur la ligne = toggle détail.                                                               |
| `detailRowAccordion`        | `boolean`                                                        | `false`   | Mode non contrôlé : une seule ligne dépliée à la fois.                                                               |
| `detailRowMode`             | `'row' \| 'panel'`                                              | `'row'`   | Où le détail s'affiche : sous la ligne, ou dans un panneau à droite de la table (une seule ligne ouverte, boutons précédent / suivant, Échap pour fermer). Largeur : `--ngt-detail-panel-width`. |
| `detailPanelWidth`          | `number \| null` (bidirectionnel)                                | `null`    | Largeur du panneau de détail en pixels. L'utilisateur la change en tirant le bord du panneau ou au clavier. `null` : 340 px (`--ngt-detail-panel-width`). |
| `detailPanelStorageKey`     | `string \| null`                                                 | `null`    | Clé du stockage local où retenir la largeur du panneau de détail : relue au chargement, réécrite à chaque redimensionnement. Sans clé, rien n'est stocké. |
| `detailPanelMaximized`      | `boolean` (bidirectionnel)                                       | `false`   | Panneau de détail agrandi : il recouvre la grille. |
| `detailPanelLoading`        | `boolean`                                                        | `false`   | Le détail de la ligne montrée est en cours de chargement (mode distant) : le panneau l'indique. |
| `detailPanelFollowFocus`    | `boolean`                                                        | `true`    | Panneau de détail ouvert : il suit la ligne où le clavier arrive (Flèche haut, Flèche bas dans la grille). À `false`, il ne change que par ses boutons ou par Entrée sur une ligne. |
| `detailRowCanExpand`        | `(row) => boolean`                                               | `null`    | Garde optionnelle.                                                                                                   |
| `showResetFilters`          | `boolean`                                                        | `true`    | Affiche le bouton "réinitialiser les filtres".                                                                       |
| `referenceColumnSelectable` | `boolean`                                                        | `false`   | Punaise « colonne de référence » dans le menu « Colonnes » (voir Étape 10bis).                                       |
| `referenceColumn`           | `string \| null \| undefined` (`model`)                           | `undefined` | Colonne fixée à gauche ; liable en `[(referenceColumn)]`, émet `(referenceColumnChange)`.                        |
| `columnsMenuEnabled`        | `boolean`                                                        | `true`    | Affiche le bouton "Colonnes" (sélecteur de visibilité). Ne désactive que le bouton — le mécanisme de visibilité (`visible: false`, `[columnVisibility]`) reste actif. |
| `filterDebounceMs`          | `number`                                                         | `350`     | Délai avant prise en compte d'une saisie au clavier (texte, nombre, recherche...) (`0` = immédiat). Les filtres à choix fixe (enum/booléen/date/période) ne sont jamais debouncés. |
| `cellNavigation`            | `boolean`                                                        | `false`   | Navigation clavier cellule par cellule (motif « grid » WAI-ARIA), voir « Accessibilité ».                            |
| `remoteDatasource`          | `NgTableRemoteDatasource<T> \| null`                            | `null`    | Modèle serveur par blocs : défilement continu, blocs chargés à la demande (Étape 10sexies).                          |
| `cacheBlockSize`            | `number`                                                         | `100`     | Lignes par bloc demandé au serveur.                                                                                  |
| `maxBlocksInCache`          | `number`                                                         | `50`      | Blocs gardés en mémoire.                                                                                             |
| `maxConcurrentBlockRequests`| `number`                                                         | `2`       | Requêtes de blocs simultanées au plus.                                                                               |
| `prefetchBlocks`            | `number`                                                         | `0`       | Blocs chargés d'avance dans le sens du défilement (modèle par blocs).                                                |
| `virtualColumns`            | `boolean`                                                        | `false`   | Affichage partiel des colonnes (Étape 10septies).                                                                     |
| `editOnPaste`               | `boolean`                                                        | `true`    | Un collage écrit dans les cellules éditables de la plage (Étape 10undecies).                                          |
| `undoRedoLimit`             | `number`                                                         | `100`     | Taille de l'historique annuler / rétablir.                                                                            |
| `rowDrag`                   | `boolean`                                                        | `false`   | Poignée de déplacement des lignes ; émet `(rowMoved)` (Étape 10terdecies).                                            |
| `statusBar`                 | `boolean`                                                        | `false`   | Barre d'état : lignes, sélection, statistiques de la plage (Étape 10duodecies).                                       |
| `sidePanel` / `[(sidePanelOpen)]` / `[(sidePanelPinned)]` | `boolean`                          | `false`   | Panneau latéral colonnes / filtres ; `sidePanelPinned` le fixe à côté de la table au lieu de la recouvrir.                                                                                   |
| `rangeSelection`            | `boolean`                                                        | `false`   | Sélection d'une plage de cellules et copier-coller (Étape 10decies).                                                  |
| `rangeCopyHeaders`          | `boolean`                                                        | `false`   | Ajoute les en-têtes de colonnes au texte copié.                                                                       |
| `pinnedTopRows`             | `readonly T[]`                                                   | `[]`      | Lignes épinglées sous l'en-tête (Étape 10octies).                                                                    |
| `pinnedBottomRows`          | `readonly T[]`                                                   | `[]`      | Lignes épinglées en bas de la zone.                                                                                  |
| `flashCells`                | `boolean`                                                        | `false`   | Mode live : surligne les cellules dont la valeur change (voir Étape 10quinquies).                                   |
| `flashDurationMs`           | `number`                                                         | `1000`    | Durée de la surbrillance (ms).                                                                                       |
| `asyncTransactionWaitMillis`| `number`                                                         | `50`      | Délai de regroupement de `applyTransactionAsync()` (ms).                                                             |
| `livePauseButton`           | `boolean`                                                        | `false`   | Mode live : bouton « Suspendre les mises à jour » dans la barre d'outils (WCAG 2.2.2).                               |
| `liveUpdatesPaused`         | `boolean` (`model`)                                              | `false`   | Mises à jour en direct suspendues ; liable en `[(liveUpdatesPaused)]`. En pause, `[rows]` et les transactions attendent la reprise (mode local). |
| `virtualScroll`             | `boolean`                                                        | `false`   | Défilement virtuel : seules les lignes visibles sont rendues (voir Étape 10quater).                                   |
| `groupingEnabled`           | `boolean`                                                        | `false`   | Bouton « Grouper » (local et remote), voir Étape 10ter.                                                              |
| `groupBy`                   | `string \| null` (`model`)                                       | `null`    | Colonne de regroupement ; liable en `[(groupBy)]`, émet `(groupByChange)`.                                          |
| `groupLevels`               | `string[]` (`model`)                                           | `[]`      | Niveaux de regroupement supplémentaires (sous-groupes), local et `remote` ; liable en `[(groupLevels)]`. |
| `groupPanel`                | `boolean`                                                      | `false`   | Panneau de regroupement au-dessus du tableau (dépôt d'en-têtes, puces réordonnables) ; avec `groupingEnabled`. |
| `groupSummaries`            | `readonly NgTableGroupSummary[] \| null`                         | `null`    | Mode `remote` + regroupement : tous les groupes, dans l'ordre, avec compte et agrégats calculés par le serveur. Rend les groupes repliables. |
| `showTotals`                | `boolean`                                                        | `false`   | Ligne de totaux (colonnes avec `aggregate`, mode local).                                                             |
| `multiSort`                 | `boolean`                                                        | `false`   | Maj+clic sur un en-tête ajoute un niveau de tri.                                                                     |
| `globalSearchEnabled`       | `boolean`                                                        | `false`   | Champ de recherche globale dans la barre d'actions (voir Étape 6bis).                                               |
| `highlightSearch`           | `boolean`                                                        | `false`   | Surligne dans les cellules le texte trouvé par la recherche globale (cellules en texte, hors `cellTemplate`).        |
| `rowActivatable`            | `boolean`                                                        | `false`   | Les lignes reçoivent le focus ; Entrée et Espace émettent `(rowClick)`. À activer dès que `(rowClick)` est écouté (équivalent clavier, WCAG 2.1.1). |
| `rowReuse`                  | `'auto' \| boolean`                                              | `'auto'`  | Défilement virtuel : après un saut, un tri ou un filtre, les lignes déjà créées sont reprises au lieu d'être recréées. `'auto'` : seulement sans `cellTemplate` ni `detailRowTemplate`. |
| `advancedFilter` (model)    | `NgTableFilterGroup \| null`                                     | `null`    | Conditions combinées par ET / OU (voir Étape 6ter).                                                                  |
| `animateRows`               | `boolean`                                                        | `false`   | Au changement de tri, les lignes glissent vers leur nouvelle place (respecte `prefers-reduced-motion`).             |
| `fillHandle`                | `boolean`                                                        | `false`   | Poignée de recopie au coin de la plage sélectionnée ; Ctrl+D / Ctrl+R au clavier (voir Étape 10decies).             |
| `stickyGroupHeaders`        | `boolean`                                                        | `false`   | L'en-tête du groupe en cours reste collé sous l'en-tête des colonnes (zone défilante requise).                      |
| `scrollMarkers`             | `boolean`                                                        | `false`   | Repères le long de la barre de défilement pour les lignes sélectionnées et celles signalées par `rowMarker` ; un clic sur un repère amène à la ligne. |
| `rowMarker`                 | `((row: T) => NgTableTone \| null) \| null`                      | `null`    | Teinte du repère d'une ligne (`'danger'`, `'warning'`, `'info'`, `'success'`) ; voir `scrollMarkers`.               |
| `globalSearch`              | `string \| null`                                                 | `null`    | Mode contrôlé de la recherche globale.                                                                               |
| `rowSelectionEnabled`       | `boolean`                                                        | `false`   | Ajoute une colonne checkbox de sélection.                                                                            |
| `selectedRowKeys`           | `ReadonlyArray<unknown> \| null`                                 | `null`    | Mode contrôlé de la sélection.                                                                                       |
| `inlineFilters`             | `boolean`                                                        | `false`   | Filtres affichés directement dans l'en-tête (pas de menu).                                                           |
| `inlineFilterColumnIds`     | `ReadonlyArray<string> \| null`                                  | `null`    | Restreint les filtres inline à certaines colonnes.                                                                   |
| `showActiveFiltersBar`      | `boolean`                                                        | `false`   | Barre récapitulative des filtres actifs (suppression individuelle).                                                  |
| `rowContextMenuEnabled`     | `boolean`                                                        | `false`   | Active le clic droit sur les lignes.                                                                                 |
| `rowContextMenuTemplate`    | `TemplateRef<{$implicit: row, row}>`                             | `null`    | Contenu du menu contextuel.                                                                                          |
| `dataMode`                  | `'local' \| 'remote'`                                            | `'local'` | Voir "Mode local / distant".                                                                                         |
| `pageTrackingEnabled`       | `boolean`                                                        | `false`   | Voir "Pagination".                                                                                                   |
| `pageIndex`                 | `number` (`model`)                                               | `0`       | Page courante (0-based), liable en `[(pageIndex)]`. Utilisée si la pagination est active.                            |
| `pageSize`                  | `number` (`model`)                                               | `10`      | Taille de page, liable en `[(pageSize)]`.                                                                            |
| `paginator`                 | `boolean`                                                        | `false`   | Paginateur intégré, déjà branché (active la pagination).                                                             |
| `pageSizeOptions`           | `readonly number[]`                                              | `[10, 25, 50, 100]` | Tailles proposées par le paginateur intégré.                                                               |
| `totalCount`                | `number \| null`                                                 | `null`    | Mode `remote` + paginateur intégré : total de lignes côté serveur.                                                   |
| `viewsEnabled`              | `boolean`                                                        | `false`   | Affiche/masque le bloc "Vues" (bouton + menu).                                                                       |
| `viewsStorageKey`           | `string \| null`                                                 | `null`    | Mode non contrôlé : clé de persistance `localStorage` des vues.                                                      |
| `viewsStore`                | `NgTableViewsStore \| null`                                      | `null`    | Mode contrôlé : le parent possède le store des vues.                                                                 |
| `viewsImportExportEnabled`  | `boolean`                                                        | `false`   | Boutons « Exporter » / « Importer » dans le menu des vues (fichier JSON).                                            |
| `exportEnabled`              | `boolean`                                                        | `false`   | Affiche le bouton d'export.                                                                                           |
| `exportMode`                 | `'local' \| 'remote'`                                            | `'local'` | Voir "Export".                                                                                                        |
| `exportFilename`             | `string`                                                         | `'export'`| Nom de fichier (sans extension) du fichier généré en mode `local`.                                                    |
| `exportFormat`               | `'csv' \| 'xlsx'`                                                | `'csv'`   | Format du fichier généré en mode `local`.                                                                             |
| `exportXlsxStyle`           | `'styled' \| 'plain'`                                          | `'styled'` | Classeur Excel mis en forme (en-têtes colorés, formats, largeurs, filtre) ou brut. |
| `exportXlsxOptions`         | `{headerFill?, headerColor?, zebra?, autoFilter?, sheetName?} \| null` | `null` | Réglages du classeur stylé (couleurs, lignes alternées, filtre, nom de feuille). |
| `workerCompute`             | `boolean`                                                      | `false`   | Tri, filtres et recherche dans un Web Worker au-delà de `workerThreshold` lignes. |
| `workerThreshold`           | `number`                                                       | `100000`  | Nombre de lignes à partir duquel `workerCompute` s'applique. |
| `computeWorkerFactory`      | `(() => ComputeWorkerLike) \| null`                            | `null`    | Fabrique d'un worker de calcul, si celui livré (`Blob`) est interdit par la CSP. |
| `density`                    | `'default' \| 'compact' \| 'comfortable'`                                         | `'default'` | Hauteur des lignes et de l'en-tête.                                                                                 |
| `striped`                    | `boolean`                                                        | `false`     | Lignes alternées (variable `--ngt-row-alt-bg`), stables au défilement virtuel.                                      |
| `autoSizeColumns`            | `boolean`                                                        | `false`     | Au premier affichage des lignes, ajuste la largeur de chaque colonne à son contenu. Méthode : `autoSizeAllColumns()`. Coûte une mesure de toutes les cellules rendues au premier affichage. |
| `pinColumnsOnMobile`         | `boolean`                                                        | `false`     | Garde les colonnes épinglées quand la table est à l'étroit (600 px ou moins, ou fenêtre de 760 px ou moins). Par défaut elles sont libérées. |
| `mobileLayout`               | `'table' \| 'cards'`                                             | `'table'`   | Présentation quand la grille est à l'étroit (600 px ou moins pour elle, panneau de détail déduit, ou fenêtre de 760 px ou moins) : `'cards'` montre chaque ligne comme une carte (première colonne en titre, les autres en « libellé : valeur »). L'en-tête n'est alors pas affiché ; tri et filtres passent par la barre d'outils et le panneau latéral. |
| `maxHeight`                  | `string \| null`                                                 | `null`    | Hauteur maximale de la zone de la table (ex. `'480px'`, `'60vh'`) ; au-delà, défilement vertical.                    |
| `stickyHeader`               | `boolean`                                                        | `false`   | Garde l'en-tête visible pendant le défilement (à combiner avec `maxHeight`).                                         |

### Méthodes publiques

Accessibles via `viewChild.required<NgTableComponent<Commande>>(NgTableComponent)`. Les autres membres sont `protected` : ils servent au template et peuvent changer sans préavis.

| Méthode / signal | Rôle |
|------------------|------|
| `displayedRows()` | Lignes affichées (filtrées, triées, paginées en mode local). |
| `visibleColumns()` | Colonnes visibles, dans l'ordre d'affichage. |
| `selectedRowsCount()`, `isRowSelected(row)` | État de la sélection. |
| `clearFilter(columnId)`, `clearAllFilters()`, `clearGlobalSearch()` | Effacer un filtre, tous les filtres et la recherche, ou la recherche seule. |
| `activeFilterSummaries()` | Filtres actifs (`{columnId, label, value}`), comme dans la barre des filtres. |
| `toggleDetail(row)`, `collapseAllDetails()`, `isRowExpanded(row)`, `expandedDetailCount()` | Lignes détail (mode non contrôlé). |
| `viewsList()`, `activeView()`, `activeViewId()` | Vues sauvegardées. |
| `saveCurrentAsView(name)`, `updateView(view)`, `activateView(view)`, `deleteView(view)` | Gérer les vues. |
| `toggleDefaultView(view)`, `isDefaultView(view)` | Vue par défaut. |
| `exportViews()`, `importViews(json, mode?)`, `downloadViews()` | Partager des vues. |
| `openExportDialog()` | Lancer l'export, comme le bouton « Exporter ». |
| `applyTransaction(tx)`, `applyTransactionAsync(tx, callback?)`, `flushAsyncTransactions()` | Mode live : ajouter, modifier, retirer des lignes (voir Étape 10quinquies). |
| `getSelectedRange()`, `copySelectedRange()`, `pasteIntoRange(texte)`, `selectAllCells()`, `clearRangeSelection()` | Sélection de plage et presse-papiers (Étape 10decies). |
| `scrollToIndex(n)` | Amène la ligne `n` en haut de la zone (défilement virtuel ou modèle par blocs). |
| `refreshRemoteDatasource()`, `remoteRowCount()` | Modèle par blocs : recharger les blocs affichés, nombre total de lignes côté serveur. |
| `expandAllGroups()`, `collapseAllGroups()` | Déplier / replier tous les groupes. |
| `getQueryState()`, `applyQueryState(partiel)` | Lire / appliquer tri, filtres, recherche, page et regroupement (`NgTableQueryState`) en une fois. |

### Outputs

| Output                   | Payload                                                                       | Description                                                                                                                                                                |
|--------------------------|-------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `rowClick`               | `T`                                                                           | Clic sur une ligne de données.                                                                                                                                             |
| `computing`              | `boolean`                                                                   | Calcul en worker : `true` au début, `false` à la fin. |
| `sortsChange`            | `NgTableSortChange[]`                                                         | Tous les niveaux de tri, par priorité, à chaque clic de tri.                                                                                                               |
| `queryStateChange`       | `NgTableQueryState` (`{sorts, filters, search, pageIndex, pageSize, groupBy, collapsedGroups}`) | Tri, filtres, recherche ou page ont changé, quelle qu'en soit l'origine. Émis aussi une fois au démarrage.                                                                 |
| `filtersChange`          | `Record<string, string>`                                                      | Tout changement de filtre.                                                                                                                                                 |
| `globalSearchChange`     | `string`                                                                      | Recherche globale appliquée (après debounce ; `''` quand elle est effacée).                                                                                                |
| `sortChange`             | `NgTableSortChange` (`{columnId, direction}`)                                 | Changement de tri.                                                                                                                                                         |
| `cellCopied`             | `NgTableCopyEvent` (`{columnId, value, row}`)                                 | Après un clic sur le bouton copier.                                                                                                                                        |
| `detailToggle`           | `NgTableDetailToggleEvent<T>` (`{row, expanded, expandedKeys}`)               | Ouverture/fermeture d'une ligne détail (`row` vaut `null` après `collapseAllDetails()`).                                                                                                                                 |
| `columnVisibilityChange` | `Record<string, boolean>`                                                     | Changement via le menu "Colonnes".                                                                                                                                         |
| `columnOrderChange`      | `string[]`                                                                    | Nouvel ordre des ids après un drag-and-drop d'en-tête.                                                                                                                     |
| `selectionChange`        | `NgTableSelectionChangeEvent` (`{row, selected, selectedKeys, selectedRows}`) | Sélection/désélection ou tout-sélectionner.                                                                                                                                |
| `rowContextMenu`         | `NgTableContextMenuEvent` (`{row, position}`)                                 | Ouverture du menu contextuel.                                                                                                                                              |
| `viewsStoreChange`       | `NgTableViewsStore`                                                           | Le store des vues a changé. En mode non contrôlé, miroir de ce qui vient d'être écrit en `localStorage` ; en mode contrôlé, **seul endroit** où le changement est notifié. |
| `viewsImported`          | `NgTableViewsImportEvent` (`{imported, mode}`)                                | Après chaque import de vues (`imported: 0` = fichier invalide, rien n'a changé).                                                                                             |
| `viewActivated`          | `NgTableView \| null`                                                         | Une vue devient active (changement manuel ou auto au chargement).                                                                                                          |
| `viewPaginationRestore`  | `{pageIndex, pageSize}`                                                       | Émis quand la vue activée contient une pagination.                                                                                                                         |
| `remoteQueryChange`      | `NgTableRemoteQuery` (`{sort, sorts, filters, page, search, groupBy, collapsedGroups}`)       | **Mode `remote`.** Émis à chaque changement de tri/filtre, état complet, prêt pour une requête serveur unique.                                                             |
| `filteredCountChange`    | `number`                                                                      | **Mode `local` + `pageTrackingEnabled=true`.** Total après filtrage, pour `[length]` de votre paginator.                                                                   |
| `pageIndexChange`        | `number`                                                                      | **Mode `local` + `pageTrackingEnabled=true`.** Émis avec `0` quand un filtre/tri doit remettre la page à zéro.                                                             |
| `remoteExportRequested`  | `NgTableRemoteExportRequest` (requête + `columns`, `format`, `filename`)                      | **`exportMode='remote'`.** L'utilisateur a cliqué sur "Exporter" — à vous de lancer la requête serveur (avec vos propres paramètres additionnels) et de gérer le fichier obtenu. |
| `localExportCompleted`   | `NgTableLocalExportEvent` (`{fromPage, toPage, rowCount}`)                    | **`exportMode='local'`.** Émis après la génération et le téléchargement du CSV — informatif (toast, analytics...).                                                         |

## Langues et lecture de droite à gauche (RTL)

Cinq jeux de textes sont livrés : français (défaut), anglais, espagnol, allemand, arabe.

```ts
import {NG_TABLE_LOCALES, ngTableIsRtl, ngTableLabelsFor, provideNgTableLabels} from '@sbourahla/ng-table';

provideNgTableLabels(() => NG_TABLE_LOCALES['es']);   // ou ngTableLabelsFor('es-MX')
ngTableIsRtl('ar'); // true
```

- Le sens de lecture suit la direction de la page (`<html dir="rtl">`, via le `Directionality` du CDK) ou l'entrée `[dir]` du tableau. Toute la mise en page utilise des propriétés logiques : colonnes figées, ombres, menus, listes déroulantes, paginateur et barre d'actions se retournent ; les icônes directionnelles (flèches, chevrons) sont inversées.
- La démo a un sélecteur de langue dans l'en-tête (mémorisé) qui applique aussi `lang` et `dir`.
- Le pivot (`<ng-table-pivot>`), la barre de zoom des graphiques et la liste déroulante suivent les mêmes libellés (clés `pivot…`, `chart…`) ; leurs entrées `[labels]` et `[zoomTexts]` restent prioritaires.
- **Limites** : les traductions es / de / ar sont des premières versions à faire relire par des locuteurs natifs. Une autre langue s'ajoute avec `provideNgTableLabels` (voir ci-dessous).

## Personnaliser les textes (`NgTableLabels`)

Aucune dépendance i18n : tous les textes de l'UI (boutons, aria-labels, messages) sont en dur (français par défaut). Trois façons de les changer, combinables — priorité : **défauts < `provideNgTableLabels()` < `[labels]`**.

### 1. Globalement, une fois pour toute l'application (recommandé)

`provideNgTableLabels()` prend une factory exécutée dans un contexte d'injection : elle peut donc injecter votre service de traduction et renvoyer un **`Signal`**, auquel cas toutes les tables se remettent à jour automatiquement au changement de langue, sans aucun binding `[labels]`.

```ts
// app.config.ts
import {computed, inject} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {TranslateService} from '@ngx-translate/core';
import {provideNgTableLabels} from '@sbourahla/ng-table';

export const appConfig: ApplicationConfig = {
  providers: [
    provideNgTableLabels(() => {
      const translate = inject(TranslateService);
      const lang = toSignal(translate.onLangChange, {initialValue: null});
      return computed(() => {
        lang(); // dépendance : recalcul à chaque changement de langue
        return {
          columnsButton: translate.instant('NG_TABLE.COLUMNS'),
          viewsButton: translate.instant('NG_TABLE.VIEWS'),
          resetFiltersButton: translate.instant('NG_TABLE.RESET_FILTERS'),
          noData: translate.instant('NG_TABLE.NO_DATA'),
          // `{field}` est le jeton interpolé par ng-table lui-même :
          filterBy: translate.instant('NG_TABLE.FILTER_BY', {field: '{field}'}),
        };
      });
    }),
  ],
};
```

### 2. Avec le pipe `translate`, directement dans le template

`[labels]` accepte un objet littéral construit dans le template — vous pouvez donc y utiliser le pipe `translate` (ou n'importe quel pipe) :

```html
<ng-table
  [labels]="{
    columnsButton: 'NG_TABLE.COLUMNS' | translate,
    viewsButton: 'NG_TABLE.VIEWS' | translate,
    resetFiltersButton: 'NG_TABLE.RESET_FILTERS' | translate
  }"
  [columns]="columns"
  [rows]="rows()"
/>
```

Un objet littéral est recréé à chaque cycle de détection, mais `ng-table` compare les labels **par valeur** en interne : tant que les textes ne changent pas réellement, rien n'est recalculé ni propagé aux sous-composants. C'est donc utilisable sans crainte pour la performance.

### 3. Ponctuellement, en TypeScript

```html
<ng-table [labels]="{resetFiltersButton: 'Effacer', noData: 'Aucune commande'}" ... />
```

### Liste des textes

```ts
export interface NgTableLabels {
  columnsButton: string;
  viewsButton: string;
  resetFiltersButton: string;
  clearFilter: string;
  activeFilters: string;
  filterBy: string;          // interpolé : "{field}" remplacé par le libellé de la colonne
  refOptionsLoading: string;
  refOptionsEmpty: string;
  refOptionsLoadError: string;
  dateStart: string;
  dateEnd: string;
  ok: string;
  cancel: string;
  all: string;
  search: string;
  noData: string;
  sort: string;
  sortAsc: string;
  sortDesc: string;
  copy: string;
  yes: string;
  no: string;
  viewNamePlaceholder: string;  // champ "nom de la vue"
  saveView: string;             // tooltip du bouton d'enregistrement d'une vue
  updateView: string;           // tooltip du bouton de mise à jour d'une vue existante
  deleteView: string;           // tooltip du bouton de suppression d'une vue
  noSavedViews: string;         // message quand aucune vue n'est enregistrée
  dragToReorder: string;        // tooltip de la poignée de réorganisation des colonnes
  exportButton: string;         // libellé du bouton d'export
  exportDialogTitle: string;    // titre de la boîte de dialogue de plage de pages
  exportFromPage: string;       // libellé "de la page"
  exportToPage: string;         // libellé "à la page"
  exportConfirm: string;        // libellé du bouton de confirmation de l'export
  loading: string;              // aria-label de l'overlay de chargement (et texte accessible affiché dedans)
  tableLabel: string;           // aria-label par défaut du <table> si [ariaLabel] n'est pas fourni
  selectAllRows: string;        // aria-label de la case "tout sélectionner"
  selectRow: string;            // aria-label d'une case de ligne — {index} = numéro de ligne (1-based)
  dragHandleLabel: string;      // aria-label de la poignée de réorganisation (glisser OU flèches gauche/droite)
  resizeHandleLabel: string;    // aria-label de la poignée de redimensionnement (glisser OU flèches gauche/droite)
  numberMin: string;            // placeholder de la borne basse d'un filtre numberRange
  numberMax: string;            // placeholder de la borne haute d'un filtre numberRange
  globalSearchPlaceholder: string; // placeholder du champ de recherche globale
  globalSearchLabel: string;    // nom accessible du champ, et libellé de sa pastille dans la barre des filtres actifs
  clearGlobalSearch: string;    // bouton d'effacement de la recherche
  setDefaultView: string;       // étoile d'une vue : « ouvrir la liste sur cette vue »
  unsetDefaultView: string;     // étoile de la vue par défaut : la retirer
  exportViews: string;          // bouton « Exporter » du menu des vues
  importViews: string;          // bouton « Importer » du menu des vues
  viewsImported: string;        // message après import ; {count} = nombre de vues
  viewsImportInvalid: string;   // message après import d'un fichier invalide
  announceSortAsc: string;      // annonce lecteur d'écran : '{column}, tri croissant'
  announceSortDesc: string;     // annonce lecteur d'écran : '{column}, tri décroissant'
  announceSortCleared: string;  // annonce lecteur d'écran : tri retiré
  announceRowCount: string;     // annonce lecteur d'écran : '{count} ligne(s) affichée(s)' (mode local)
  announceNoRows: string;       // annonce lecteur d'écran : aucune ligne ne correspond (mode local)
  sortPriority: string;         // 'priorité {priority}', ajouté au libellé du bouton de tri (tri multi-colonnes)
  multiSortHint: string;        // infobulle des en-têtes triables avec [multiSort]
  setReferenceColumn: string;   // punaise du menu Colonnes : fixer « {column} » à gauche
  unsetReferenceColumn: string; // punaise de la colonne de référence : la libérer
  groupButton: string;          // bouton « Grouper »
  groupNone: string;            // menu Grouper : aucun regroupement
  groupCount: string;           // '{count} ligne(s)' dans l'en-tête de groupe
  groupEmpty: string;           // libellé d'un groupe sans valeur
  expandAllGroups: string;      // menu Grouper : tout déplier
  collapseAllGroups: string;    // menu Grouper : tout replier
  aggregateSum: string;         // préfixes des agrégats : 'Σ', 'Moy.', 'Min', 'Max', 'Nb'
  aggregateAvg: string;
  aggregateMin: string;
  aggregateMax: string;
  aggregateCount: string;
  totalsLabel: string;          // libellé de la ligne de totaux
}
```

De la même façon, `column.header`, `filter.label`, `copy.tooltip` et les `label` des `filter.options` sont du **texte déjà résolu** — traduisez-les avant de construire vos `NgTableColumn[]` (typiquement dans un `computed()` qui dépend du même signal de langue).

## Apparence « material » : texte noir, icônes pleines, lignes noires

Un préréglage donne au tableau le rendu d'un tableau Angular Material : texte noir, icônes pleines, lignes de la grille noires, police de la page (c'est déjà la police par défaut : `--ngt-font-family: inherit`). Les boutons, champs et cartes gardent leurs traits habituels.

```ts
import {provideNgTableLook} from '@sbourahla/ng-table';

bootstrapApplication(App, {providers: [provideNgTableLook('material')]});   // 'default' (défaut) | 'material'
```

- **Texte et lignes** : le fournisseur pose la classe `ngt-look-material` sur `<html>`. Elle redéfinit `--ngt-text` et `--ngt-text-muted` (noirs en thème clair, blancs en thème sombre ; `NG_TABLE_LOOK_OVERRIDES` donne les valeurs) et donne aux lignes de la grille (entre les lignes, sous l'en-tête) la couleur du texte. `--ngt-border` et `--ngt-border-strong`, utilisés par les boutons, champs et cartes, ne changent pas, ni l'accent, les surfaces ou les tailles ; chaque jeton reste réglable. Sans le fournisseur, poser la classe à la main donne le texte et les lignes noirs avec les icônes au trait.
- **Icônes pleines** : les 31 icônes de la bibliothèque (tri, filtre, colonnes, vues, export…) passent en version pleine, tirée de Material Icons (Apache 2.0, © Google). Le jeton `NG_TABLE_ICON_STYLE` (`'outline'` ou `'filled'`) les commande séparément. L'icône de tri passe en accent, pleine opacité. Les icônes de vos propres colonnes ne sont pas touchées.
- La démo a un sélecteur « Apparence » dans l'en-tête (rechargement : les icônes sont choisies au démarrage).

## Personnaliser le style (variables CSS)

`ng-table.component.css` consomme des variables CSS custom, **chacune avec une valeur de repli** — le composant a un style correct par défaut, sans configuration. Pour l'adapter à votre charte graphique, redéfinissez tout ou partie de ces variables globalement (`:root` ou équivalent) :

| Variable                | Rôle                                        | Défaut clair                        | Défaut sombre (suggestion)        |
|--------------------------|----------------------------------------------|--------------------------------------|-------------------------------------|
| `--app-border`          | Bordures fines                              | `rgba(15, 23, 42, 0.13)`            | `rgba(151, 196, 206, 0.14)`       |
| `--app-border-strong`   | Bordures marquées (panneaux, menus)         | `rgba(15, 23, 42, 0.24)`            | `rgba(151, 196, 206, 0.28)`       |
| `--app-surface`         | Fond des panneaux/menus                     | `#ffffff`                           | `rgba(10, 28, 36, 0.78)`          |
| `--app-surface-soft`    | Fond légèrement teinté                      | `#f7fbfe`                           | `rgba(15, 40, 49, 0.72)`          |
| `--app-surface-solid`   | Fond opaque (liste déroulante de recherche) | `#ffffff`                           | `#0d2430`                         |
| `--app-filter-panel-bg` | Fond du panneau de filtre                   | `#ffffff`                           | `rgba(9, 25, 33, 0.98)`           |
| `--app-field-bg`        | Fond des champs de saisie                   | `#ffffff`                           | `rgba(255, 255, 255, 0.06)`       |
| `--app-field-hover-bg`  | Fond des champs au survol                   | `#f7fbff`                           | `rgba(255, 255, 255, 0.09)`       |
| `--app-hover-surface`   | Fond au survol (ligne, option)              | `#f6fbff`                           | `rgba(255, 255, 255, 0.08)`       |
| `--app-frost`           | Fond du bouton "effacer"                    | `#ffffff`                           | `rgba(255, 255, 255, 0.04)`       |
| `--app-text`            | Texte principal                             | `#0d1d26`                           | `#eff8fb`                         |
| `--app-muted`           | Texte secondaire                            | `#4f6573`                           | `#8aa8b3`                         |
| `--app-primary`         | Couleur d'accent                            | `#2f6fa8`                           | `#61d8df`                         |
| `--app-primary-soft`    | Fond teinté à l'accent                      | `rgba(58, 124, 165, 0.16)`          | `rgba(97, 216, 223, 0.14)`        |
| `--app-primary-outline` | Contour teinté à l'accent                   | `rgba(58, 124, 165, 0.34)`          | `rgba(97, 216, 223, 0.38)`        |
| `--app-shadow-soft`     | Ombre portée                                | `0 8px 20px rgba(15, 23, 42, 0.09)` | `0 16px 48px rgba(0, 0, 0, 0.24)` |
| `--app-blur`            | Flou derrière un panneau flottant           | `0px`                                | `18px`                            |

Le composant utilise aussi `var(--mat-sys-error, #b3261e)` (badges/icônes d'erreur) — token standard du système de thématisation Angular Material, déjà disponible dès qu'un thème Material est appliqué globalement.

```css
/* Exemple : personnaliser uniquement l'accent */
:root {
  --app-primary: #7c3aed;
  --app-primary-soft: rgba(124, 58, 237, 0.16);
  --app-primary-outline: rgba(124, 58, 237, 0.34);
}
```

### Tooltip de troncature

La tooltip affichée au survol d'une cellule tronquée (`textOverflow: 'truncate'`) **ou d'un libellé d'en-tête tronqué** suit déjà la charte par défaut (elle reprend `--app-text` / `--app-surface`) — les deux partagent exactement le même mécanisme et les mêmes variables, une seule surcharge les couvre toutes les deux. Chaque aspect reste surchargeable indépendamment :

| Variable                  | Rôle                         | Défaut                                 |
|---------------------------|------------------------------|----------------------------------------|
| `--ngt-tooltip-bg`        | Fond de la bulle             | `var(--app-text, #0d1d26)`             |
| `--ngt-tooltip-color`     | Couleur du texte             | `var(--app-surface, #ffffff)`          |
| `--ngt-tooltip-radius`    | Rayon des coins              | `10px`                                 |
| `--ngt-tooltip-padding`   | Marge intérieure             | `8px 12px`                             |
| `--ngt-tooltip-max-width` | Largeur maxi de la bulle     | `420px`                                |
| `--ngt-tooltip-border`    | Bordure                      | `1px solid rgba(255, 255, 255, 0.08)`  |
| `--ngt-tooltip-shadow`    | Ombre portée                 | `0 10px 30px rgba(15, 23, 42, 0.28)`   |
| `--ngt-tooltip-font-family` | Police                     | `inherit`                              |
| `--ngt-tooltip-font-size` | Taille de police             | `0.78rem`                              |
| `--ngt-tooltip-font-weight` | Graisse                    | `400`                                  |
| `--ngt-tooltip-line-height` | Interligne                 | `1.45`                                 |

```css
:root {
  --ngt-tooltip-bg: #4c1d95;
  --ngt-tooltip-color: #f5f3ff;
  --ngt-tooltip-radius: 16px;
  --ngt-tooltip-max-width: 520px;
}
```

⚠️ **À déclarer globalement** (`:root`, `html`, `body`...), **pas** sur l'élément `<ng-table>` : la tooltip est rendue par le CDK dans son conteneur d'overlay, à la racine du `<body>`, donc hors de l'arbre DOM de la table — des variables posées sur `<ng-table>` ne l'atteindraient jamais.

Pour un contrôle total au-delà de ces variables, la bulle est un `div.ngt-tooltip.ngt-truncate-tooltip` (`role="tooltip"`) posé dans `<body>`.

## Mode local / distant

`dataMode` détermine si le composant traite `rows()` comme le jeu de données complet (à filtrer/trier/paginer lui-même) ou comme une page déjà préparée par le serveur.

### Mode local (`dataMode='local'`, défaut)

Tri, filtrage et pagination (si `pageTrackingEnabled=true`) sont appliqués **côté client**, zéro appel réseau au-delà du chargement initial de `rows()`.

```html
<ng-table
  [dataMode]="'local'"
  [pageTrackingEnabled]="true"
  [pageIndex]="pageIndex()"
  [pageSize]="pageSize()"
  [columns]="columns"
  [rows]="allRowsLoadedOnce()"
  (filteredCountChange)="filteredTotal.set($event)"
  (pageIndexChange)="pageIndex.set($event)"
/>
<mat-paginator [length]="filteredTotal()" [pageIndex]="pageIndex()" [pageSize]="pageSize()"
               (page)="pageIndex.set($event.pageIndex); pageSize.set($event.pageSize)"/>
```

### Mode distant (`dataMode='remote'`)

Tri, filtrage et pagination sont délégués **entièrement au serveur** : `rows()` est affiché tel quel. Chaque changement de tri/filtre émet **un seul événement combiné** `(remoteQueryChange)` — `{sort, filters, page}` — prêt à devenir une requête HTTP unique. La navigation de page elle-même n'est **pas** captée par le composant (il ne rend aucun paginator) : appelez votre méthode de fetch directement depuis le `(page)` de votre propre paginator.

```html
<ng-table
  [dataMode]="'remote'"
  [pageTrackingEnabled]="true"
  [pageIndex]="pageIndex()"
  [pageSize]="pageSize()"
  [columns]="columns"
  [rows]="serverRows()"
  [filters]="columnFilters()"
  (remoteQueryChange)="onRemoteQueryChange($event)"
/>
<mat-paginator (page)="onPageChange($event)" [length]="total()" [pageIndex]="pageIndex()" [pageSize]="pageSize()"/>
```

```ts
onRemoteQueryChange(query: NgTableRemoteQuery): void {
  this.fetchRows(query); // { sort, filters, page } — un seul appel réseau
}
onPageChange(event: PageEvent): void {
  this.fetchRows({sort: this.currentSort(), filters: this.currentFilters(), page: {index: event.pageIndex, size: event.pageSize}});
}
```

Un backend Spring Boot complet (filtres, recherche, tri, regroupement, groupes repliés) est décrit à l'Étape 17ter.

⚠️ Basculer `[dataMode]` **à la volée sur une instance déjà affichée** change radicalement la sémantique de `rows()` — c'est un choix fixé au démarrage d'un écran, pas un état à faire varier dynamiquement pendant l'usage.

## Pagination

Deux façons de paginer :

- **`[paginator]="true"`** : un paginateur intégré (`<ng-table-paginator>`, sans Angular Material), déjà branché ; ses textes viennent de `[labels]` (`paginatorItemsPerPage`, `paginatorRange`...). En mode `remote`, fournissez `[totalCount]` (le total côté serveur). Chaque changement de page émet alors `remoteQueryChange` avec la nouvelle page.
- **`pageTrackingEnabled`** avec votre propre paginateur, comme ci-dessous.

`pageIndex` et `pageSize` sont des `model()` : ils acceptent `[(pageIndex)]`, et le composant les met à jour lui-même (retour en page 0 après un filtre, restauration d'une vue). Chaque changement émet `(pageIndexChange)` / `(pageSizeChange)`.

`pageTrackingEnabled` déclare que `[pageIndex]`/`[pageSize]` sont réellement pris en compte :

- **Mode `local`** : c'est là qu'il agit vraiment. `displayedRows()` est tronqué à la page courante, et `(filteredCountChange)` donne le total post-filtre pour votre paginator.
- **Mode `remote`** : effet mineur — change seulement la valeur embarquée dans `remoteQueryChange.page.size` (`pageSize()` si `true`, `0` sinon). La navigation de page reste toujours gérée par votre propre paginator, indépendamment de ce flag.

## Vues sauvegardées ("Views")

Système permettant à l'utilisateur de sauvegarder l'état complet d'affichage (colonnes visibles, ordre, **largeurs redimensionnées**, tri, filtres, et pagination si `pageTrackingEnabled=true`) sous un nom, d'y revenir, d'en créer plusieurs, de les supprimer.

```ts
interface NgTableViewState {
  columnVisibility: Record<string, boolean>;
  columnOrder: string[];
  columnWidths?: Record<string, number>;  // largeurs (px) issues du resize, par id de colonne
  sort: NgTableSortChange;
  sorts?: NgTableSortChange[];            // tous les niveaux, avec [multiSort]
  filters: Record<string, string>;
  search?: string;                        // recherche globale
  pageIndex?: number;                     // seulement si pageTrackingEnabled=true
  pageSize?: number;
}

interface NgTableViewsStore {
  views: NgTableView[];
  activeViewId: string | null;
  defaultViewId?: string | null;          // vue appliquée à l'ouverture
}
```

Les largeurs sont capturées à l'enregistrement (bouton "enregistrer" ou "mettre à jour" d'une vue) et réappliquées à l'activation, qu'elles viennent d'un drag sur la poignée de redimensionnement ou d'un auto-fit au double-clic. `columnWidths` est optionnel : une vue enregistrée avant l'ajout de cette option s'active sans erreur et conserve simplement les largeurs courantes.

![Une vue nommée ("vue test") activée, affichée en chip à côté du bouton "Vues"](https://raw.githubusercontent.com/SlimNetCore/ngTable/main/captures/img_2.png)

```html
<ng-table
  [viewsEnabled]="true"
  [viewsStorageKey]="'my-list'"
  (viewActivated)="onViewActivated($event)"
  (viewPaginationRestore)="onViewPaginationRestore($event)"
/>
```

- `[viewsEnabled]="false"` (défaut) masque entièrement le bouton "Vues" — aucune UI, aucun coût.
- **Mode non contrôlé** (dès que `viewsStorageKey` est fourni) : persistance automatique dans `localStorage`, sous la clé namespacée `` `ng-table.views.${viewsStorageKey}` ``.
- **Mode contrôlé** (`[viewsStore]` fourni) : le composant n'écrit plus dans `localStorage`, il émet seulement `(viewsStoreChange)` — à vous de décider où stocker.
- Au chargement, la **vue par défaut** est appliquée si l'utilisateur en a choisi une (étoile à côté de la vue). Sinon, c'est la dernière vue active. Un nouveau clic sur l'étoile retire la vue par défaut. Supprimer la vue active fait basculer sur la vue par défaut, ou à défaut sur la première vue restante. Appelable aussi en code : `toggleDefaultView(view)`, `isDefaultView(view)`.
- Chaque vue de la liste a un bouton "mettre à jour" (icône `sync`, qui passe brièvement en coche verte après le clic) qui écrase son état sauvegardé avec l'affichage courant (colonnes, ordre, largeurs, tri, filtres, pagination), sans avoir à retaper son nom dans le champ de création — contrairement à `saveCurrentAsView`, qui ne met à jour que par correspondance de nom. Appelable aussi directement : `updateView(view: NgTableView): void`.

### Partager des vues (export / import)

`[viewsImportExportEnabled]="true"` ajoute deux boutons en bas du menu des vues :

- **Exporter** télécharge toutes les vues dans un fichier `<viewsStorageKey>-vues.json`. C'est le même format versionné que le `localStorage`.
- **Importer** lit un tel fichier et **fusionne** son contenu : les nouvelles vues sont ajoutées, et une vue du même nom est remplacée. La vue affichée ne change pas. Les vues malformées sont ignorées. Un fichier invalide ne modifie rien et affiche un message.

Cela permet de transmettre ses vues à un collègue, ou de les retrouver sur un autre poste. Les mêmes opérations sont disponibles en code :

```ts
const json = this.table().exportViews();          // string JSON
this.table().importViews(json);                    // fusion (défaut) ; renvoie le nombre de vues importées
this.table().importViews(json, 'replace');         // remplace toutes les vues et applique la vue active du fichier
```

`(viewsImported)` émet `{imported, mode}` après chaque import. `imported` vaut 0 si le fichier était invalide.

**Point d'attention** : si `columnVisibility` est **contrôlé** par le parent, l'activation d'une vue ne suffit pas à faire réapparaître les bonnes colonnes visuellement — il faut resynchroniser explicitement via `(viewActivated)` :

```ts
onViewActivated(view: NgTableView | null): void {
  if (!view) return;
  this.visibleColumns.set({...view.state.columnVisibility});
}
```

## Ordre des colonnes (drag-and-drop)

Chaque en-tête a une poignée (`drag_indicator`) déclenchant un drag-and-drop HTML5 **natif** (pas Angular CDK — son repositionnement live par `transform` est incompatible avec la mise en page `<table>`/`display:table-cell`). Désactivé en vue mobile.

```html
<ng-table [columns]="columns" [columnOrder]="columnOrder()" (columnOrderChange)="columnOrder.set($event)" [rows]="rows()" />
```

## Ligne détail (master/detail)

![Ligne détail dépliée : détail des lignes d'une facture sous sa ligne parente](./docs/images/ng-table-overview.png)

Le bouton déplier / replier est **natif** : il apparaît dès que `[detailRowTemplate]` est fourni (`[detailRowToggleButton]="false"` pour le retirer).

Trois modes :

**1. Non contrôlé** (le plus courant) :

```html
<ng-table [columns]="columns" [rows]="rows()" [detailRowTemplate]="detailTpl" [detailRowAccordion]="true" />
<ng-template #detailTpl let-row><div>{{ row.notes }}</div></ng-template>
```

**2. Contrôlé par index+row** : `[detailRowWhen]="(index, row) => expandedIndexes().has(index)"`

**3. Contrôlé par clé** (recommandé pour piloter/persister l'expansion depuis le parent) :

```html
[rowKeyAccessor]="(row) => row.id" [expandedRowKeys]="expandedIds()" (detailToggle)="onDetailToggle($event)"
```

## Sélection de lignes

```html
<ng-table [rowSelectionEnabled]="true" (selectionChange)="onSelectionChange($event)" />
```

Non contrôlé par défaut (checkbox interne + case "tout sélectionner"). Contrôlé via `[selectedRowKeys]` (avec `rowKeyAccessor` si `row.id` n'est pas la clé naturelle) + `(selectionChange)`.

## Menu contextuel (clic droit)

```html
<ng-table [rowContextMenuEnabled]="true" [rowContextMenuTemplate]="rowMenu" (rowContextMenu)="onRowContextMenu($event)" />
<ng-template #rowMenu let-row>
  <button ngt-menu-item (click)="openDetails(row)"><ng-table-icon name="visibility"/><span>Voir</span></button>
</ng-template>
```

Le menu est positionné au point de clic exact (l'ancre technique est reparentée dans `document.body` à l'ouverture, pour éviter qu'un `backdrop-filter` ancêtre ne déplace le menu).

## Copie de cellule

```ts
{id: 'code', ..., copy: true}
// ou
{id: 'code', ..., copy: {valueAccessor: (row) => row.code.toUpperCase(), tooltip: 'Copier le code'}}
```

## Filtres : menu vs inline

- Par défaut, chaque colonne filtrable a une icône dans l'en-tête ouvrant un mini-menu.
- `inlineFilters=true` : filtre rendu directement dans la cellule d'en-tête. `inlineFilterColumnIds` restreint ce mode à certaines colonnes.
- `showActiveFiltersBar=true` ajoute une barre récapitulative sous la table, avec suppression individuelle.
- Les filtres texte sont **debouncés à 350 ms** (via `groupBy` + `mergeMap(debounce)`, un flux indépendant par colonne) avant de committer et déclencher `filtersChange`/`remoteQueryChange` — évite une requête par caractère tapé en mode `remote`. Configurable via `[filterDebounceMs]`. Les filtres à choix fixe (select/enum/boolean/date) committent immédiatement.

## Responsive

Sous 760px, la table bascule en vue mobile : seule la colonne marquée `mobileRowActions: true` reste visible (colonne d'actions condensée), la poignée de drag-and-drop est désactivée. Au-dessus, si la somme des largeurs dépasse `minTableWidthPx`, un scroll horizontal apparaît plutôt que de compresser les colonnes.

## Accessibilité

`ng-table` vise WCAG 2.2 AA et les patterns WAI-ARIA APG (grille, grille en arbre, menu, onglets, window splitter). Rien à activer : le tableau de base est utilisable au clavier et par lecteur d'écran dès l'installation.

**Critère par critère** : [ACCESSIBILITE.md](ACCESSIBILITE.md) dit quel test vérifie chaque critère WCAG 2.2 de niveau A et AA, ce que NVDA prononce sur 16 parcours, les limites connues et ce qui reste à votre charge. Ces tests ne valent pas un audit de votre application.

**Vérifié automatiquement** : la CI lance un audit axe (WCAG 2.0 à 2.2, niveaux A et AA) dans un vrai navigateur sur chaque page de la démo, en thème clair et sombre, plus des états interactifs (barre d'actions, menu des colonnes, lecture de droite à gauche en arabe, écran étroit, tri au clavier). `npm run e2e` les lance en local. axe détecte une partie seulement des défauts : un test avec un lecteur d'écran reste nécessaire. Le rôle de la table devient `treegrid` quand des lignes se déplient (arbre, ligne détail, groupes), seul cas où `aria-expanded` est permis sur une ligne ; le bouton de tri a pour nom accessible « libellé de l'en-tête, action ».

- **Défilement virtuel** : la table porte `aria-rowcount` (total de lignes, en-têtes compris) et chaque ligne rendue `aria-rowindex`, pour qu'un lecteur d'écran annonce « ligne 12 450 sur 100 002 » et non le nombre de lignes présentes dans le DOM (une vingtaine).
- **Daltonisme** (WCAG 1.4.1, ne pas transmettre une information par la couleur seule) :
  - **Palette des graphiques** (`--ngt-chart-1` à `8`) : choisie par optimisation pour rester distinguable en protanopie, deutéranopie, tritanopie et en niveaux de gris, en clair et en sombre, avec un contraste d'au moins 3:1 sur le fond. Un test simule ces déficiences (matrices de Machado) et exige un écart ΔE ≥ 15 entre deux séries pour les trois dichromaties, ≥ 25 en vision normale, ≥ 5 en niveaux de gris. Aucune palette de 8 couleurs ne suffit seule ; c'est pourquoi les marques ci-dessous existent. Si vous remplacez les jetons, refaites le contrôle.
  - **Courbes et zones** : chaque série a sa forme de point (cercle, carré, triangles, losange, croix, hexagone) et son tireté, repris dans la légende.
  - **Barres et secteurs** : `[patterns]="true"` ajoute des hachures propres à chaque série (aussi dans la légende). Désactivé par défaut pour ne pas alourdir les graphiques ; à activer si l'impression en noir et blanc ou le daltonisme comptent pour vos lecteurs. Les séries ont toujours une infobulle et un tableau de données pour les lecteurs d'écran.
  - **Mode live** : la surbrillance d'une cellule modifiée (vert, rouge, bleu) s'accompagne d'un repère ▲ (hausse), ▼ (baisse) ou ◆ (autre changement), noir cerné de blanc.
  - **Vos propres couleurs** : les classes de ligne (`rowClass`), les rendus de cellule et les pastilles que vous écrivez vous appartiennent. Ajoutez un mot, une icône ou une forme à côté de la couleur (« Urgent », une pastille ● / ▲ / ■), jamais la couleur seule. Les états de la bibliothèque (filtre actif, tri, favori, sélection, erreur de saisie) ont déjà une forme ou un texte.
  - Vérifié dans un vrai navigateur avec la simulation de déficiences de Chromium (captures gardées dans `test-results/` par `npm run e2e`) ; ce n'est pas un test avec des personnes daltoniennes.
- **Virtualisation des colonnes** (`[virtualColumns]`) : `aria-colcount` donne le nombre total de colonnes (colonnes de sélection et de déplacement comprises) et chaque cellule rendue porte son `aria-colindex`, dans l'ordre complet (épinglées à gauche, libres, épinglées à droite).
- **Mode contraste élevé** (thèmes de contraste de Windows, `forced-colors: active`) : les états qui ne reposaient que sur un fond ou une ombre reçoivent un contour en couleur système (focus, tri actif, plage de cellules, zones de dépôt, lignes épinglées et de groupe, panneaux flottants, barre d'actions). Vérifié par media query émulée ; le rendu réel se contrôle à la main avec un thème de contraste Windows.
- **Cibles tactiles** : la poignée de déplacement de colonne garde son aspect discret mais sa zone cliquable fait 24 × 24 px (WCAG 2.5.8).

### Nom accessible de la table

```html
<ng-table [ariaLabel]="'Liste des commandes'" ... />
```

Sans `[ariaLabel]`, `labels.tableLabel` ("Tableau de données" par défaut) s'applique — un `<table>` doit toujours avoir un nom accessible (WCAG 1.3.1 / 4.1.2), donc plutôt un défaut générique que rien du tout.

### Tri (`aria-sort`)

Chaque `<th>` triable expose `aria-sort="ascending" | "descending" | "none"`, conforme au pattern APG "Table". Une colonne non triable ne porte pas l'attribut du tout — un `aria-sort="none"` dessus laisserait croire à tort qu'elle est triable.

### Sélection de lignes

Les cases à cocher (`rowSelectionEnabled`) ont un `aria-label` explicite — `labels.selectAllRows` pour "tout sélectionner", `labels.selectRow` (`{index}` interpolé, 1-based) pour chaque ligne — au lieu d'être des cases muettes.

### Réordonnancement et redimensionnement des colonnes au clavier

Les deux étaient **uniquement à la souris** avant cette passe (drag-and-drop HTML5 natif et `mousedown`/`mousemove`, sans équivalent clavier — une violation WCAG 2.1.1). Les deux poignées sont maintenant des contrôles focusables (`tabindex="0"`) :

- **Poignée de réorganisation** (`role="button"`, `labels.dragHandleLabel`) : flèches gauche/droite au clavier, glisser-déposer à la souris — les deux appellent le même code de réordonnancement, donc un résultat identique quel que soit le mode.
- **Poignée de redimensionnement** (`role="separator"` + `aria-orientation="vertical"` + `aria-valuenow`/`aria-valuemin`/`aria-valuemax`, `labels.resizeHandleLabel` — le pattern APG "Window Splitter") : flèches gauche/droite pour ±16px, glisser à la souris, double-clic ou Entrée pour ajuster la largeur au contenu, Début et Fin pour les largeurs minimale et maximale. Après un déplacement au clavier, le focus reste sur la poignée de la colonne déplacée.

### Lignes interactives

Une ligne ne devient un arrêt de tabulation (`tabindex="0"`) **que si elle fait quelque chose** — détail expansible (`detailRowTemplate`) ou menu contextuel (`rowContextMenuEnabled`) — pour ne pas cribler un grand tableau d'arrêts de tabulation inutiles sur des lignes purement informatives :

- **Entrée / Espace** : équivalent clavier du clic (bascule le détail).
- **Touche Menu, ou Maj+F10** : équivalent clavier standard du clic droit — ouvre le menu contextuel (`rowContextMenuEnabled`), ancré au coin de la ligne (pas de coordonnées souris disponibles au clavier).

### Navigation cellule par cellule (`[cellNavigation]`)

Par défaut, chaque bouton des cellules (copier, actions...) est un arrêt de tabulation. Sur une longue liste, atteindre la suite de la page au clavier devient pénible. Avec `[cellNavigation]="true"`, la table suit le motif « grid » de WAI-ARIA APG :

| Touche | Effet |
|--------|-------|
| Tab | Entre dans la table sur la dernière cellule active (un seul arrêt de tabulation pour tout le corps de la table), puis en ressort. |
| Flèches | Cellule voisine. |
| Début / Fin | Première / dernière cellule de la ligne ; avec Ctrl : première cellule de la table / dernière cellule. En défilement virtuel, Ctrl+Début et Ctrl+Fin visent la liste entière : la table défile, puis le focus s'y pose. |
| Page préc. / Page suiv. | 10 lignes plus haut / plus bas, y compris au-delà des lignes rendues en défilement virtuel. |
| F6 | Va à la barre d'actions de sélection quand elle est affichée ; F6 dans la barre revient à la table. Dans la barre : flèches, Début, Fin. |
| F8 / Maj+F8 | Ligne repérée suivante / précédente (`[scrollMarkers]`). |
| Entrée ou F2 | Donne le focus au premier bouton ou champ de la cellule ; Échap revient à la cellule. |
| Entrée (cellule sans bouton) | Active la ligne : `(rowClick)`, ouverture de la ligne détail. |
| Espace | Sélectionne / désélectionne la ligne (`[rowSelectionEnabled]`). |
| Maj+F10 ou touche Menu | Menu contextuel de la ligne. |

La table porte alors `role="grid"`. Les contrôles de l'en-tête (tri, filtres, réordonnancement) restent atteignables par Tab, comme avant.

### Annonces des changements (`aria-live`)

Trier ou filtrer modifie la liste sans déplacer le focus. Sans annonce, un utilisateur de lecteur d'écran ne sait pas que le contenu a changé (WCAG 4.1.3). La table contient donc une région `role="status"`, invisible à l'écran, qui annonce :

- le tri : « Nom, tri croissant », « Nom, tri décroissant », « Tri retiré » ;
- en mode `local`, le nombre de lignes après chaque tri, filtre ou recherche : « 12 ligne(s) affichée(s) », ou « Aucune ligne ne correspond ».

En mode `remote`, seul le tri est annoncé. Le nombre de lignes n'est connu qu'à la réponse du serveur. Tous ces textes sont personnalisables (`announceSortAsc`, `announceSortDesc`, `announceSortCleared`, `announceRowCount`, `announceNoRows`).

### Chargement

L'overlay (`[loading]`) porte `role="status"` + `aria-live="polite"`, et le conteneur de la table `aria-busy="true"` pendant le chargement. Le spinner par défaut est accompagné d'un texte réservé aux lecteurs d'écran (`labels.loading`, visuellement masqué via la classe utilitaire `.ngt-visually-hidden`) — un `role="status"` sans aucun texte associé n'est pas annoncé de façon fiable par tous les lecteurs d'écran. Un `[loadingTemplate]` custom est responsable de son propre contenu accessible.

### Icônes et boutons

Toutes les `<mat-icon>` purement décoratives (à côté d'un texte visible, ou dont le bouton porte déjà un `aria-label`) sont `aria-hidden="true"`, pour éviter qu'un lecteur d'écran ne lise deux fois la même information (le nom de l'icône ligature, puis le texte). Chaque bouton icône-seul (copier, sauvegarder/mettre à jour/supprimer une vue...) a désormais un `aria-label` explicite — certains ne s'appuyaient auparavant que sur `title` (fonctionne, mais faible : pas de survol tactile, lu de façon inconsistante par certains lecteurs d'écran) ou, pour le bouton copier, uniquement sur `matTooltip` (qui documente via `aria-describedby`, pas `aria-label` — un bouton icône-seul sans l'un des deux n'a **aucun** nom accessible, violation WCAG 4.1.2).

### HTML valide

Le menu "Colonnes" imbriquait un `<mat-checkbox>` (lui-même interactif) dans un `<button mat-menu-item>` — contenu interactif dans un `<button>`, invalide en HTML et source de confusion pour la navigation clavier/lecteur d'écran. Remplacé par un `<div mat-menu-item>` (le sélecteur `[mat-menu-item]` n'exige pas un `<button>`).

### Ce qui reste à la charge du consommateur

- **Contraste des couleurs** : les variables `--app-*` (voir "Personnaliser le style") sont sous votre contrôle — vérifiez le contraste de votre charte (WCAG 1.4.3, ratio 4.5:1 pour le texte standard).
- **`cellTemplate` / `rowContextMenuTemplate` / `loadingTemplate`** : leur contenu est libre — à vous de leur donner des noms accessibles (boutons, liens, contrôles de formulaire) et de respecter la même rigueur clavier.
- **`ariaLabel`** : pensez à le renseigner avec un intitulé propre à votre écran (ex. "Liste des commandes") plutôt que de garder le défaut générique.

## État dans l'URL (`ngTableUrlState`)

Le tri, les filtres, la recherche et la page peuvent vivre dans l'URL. Un lien copié rouvre alors la liste dans le même état, et un rechargement de page ne perd rien. La directive est dans un point d'entrée séparé, `@sbourahla/ng-table/router` : seul ce point d'entrée dépend de `@angular/router`, qui reste une dépendance optionnelle.

```ts
import {NgTableUrlStateDirective} from '@sbourahla/ng-table/router';

@Component({imports: [NgTableComponent, NgTableUrlStateDirective], ...})
```

```html
<ng-table [ngTableUrlState]="'cmd'" ... />
```

L'URL obtenue est lisible : `?cmd.s=montant:desc,client:asc&cmd.q=dupont&cmd.p=2&cmd.f.statut=VALIDEE`.

- `s` porte le tri (plusieurs niveaux avec `[multiSort]`), `q` la recherche, `p` la page (**à partir de 1**, comme à l'écran), `ps` la taille de page si elle a changé, `g` la colonne de regroupement, et `f.<colonne>` chaque filtre. Les valeurs par défaut sont omises. Les groupes repliés ne vont pas dans l'URL (état d'affichage passager).
- Le **préfixe** (`'cmd'`) permet plusieurs tables sur une même page, et évite les conflits avec vos propres paramètres. Sans préfixe (`<ng-table ngTableUrlState>`), les noms sont `s`, `q`, `p`...
- Au chargement, l'URL l'emporte sur la vue par défaut. Une URL sans paramètre de table ne l'efface pas : c'est la vue restaurée qui est alors écrite dans l'URL.
- Les changements remplacent l'entrée d'historique courante (`replaceUrl`), pour ne pas créer une entrée par frappe. Une navigation vers la même page avec d'autres paramètres est appliquée à la table (lien interne, Précédent / Suivant entre deux pages).

Sans la directive, les mêmes briques restent disponibles pour synchroniser ailleurs (store, `sessionStorage`...). `getQueryState()` et `applyQueryState(partiel)` lisent et appliquent l'état. `(queryStateChange)` émet à chaque changement.

## Tester votre table (`NgTableHarness`)

Le paquet fournit un [harness de test Angular CDK](https://material.angular.dev/cdk/test-harnesses/overview) dans `@sbourahla/ng-table/testing`. Vos tests passent par ce que voit l'utilisateur (libellés d'en-tête, textes des cellules, attributs ARIA) plutôt que par le DOM interne du composant. Ils ne cassent donc pas quand ce DOM évolue.

```ts
import {TestbedHarnessEnvironment} from '@angular/cdk/testing/testbed';
import {NgTableHarness} from '@sbourahla/ng-table/testing';

const loader = TestbedHarnessEnvironment.loader(fixture);
const table = await loader.getHarness(NgTableHarness.with({ariaLabel: 'Liste des commandes'}));

await table.sortBy('Montant');                       // Maj+clic : sortBy('Client', {additive: true})
expect(await table.getColumnTexts('Client')).toEqual(['Martin', 'Dupont']);

await table.search('dupont');                        // appliquée tout de suite, sans attendre le debounce
expect(await table.getRowCount()).toBe(1);

const [row] = await table.getRows();
await row.toggleSelection();
await (await table.getPaginator())?.goToNextPage();  // NgTablePaginatorHarness du paginateur intégré
```

| Méthode | Rôle |
|---------|------|
| `getRowCount()`, `getRows()` | Lignes affichées ; chaque `NgTableRowHarness` offre `getCellTexts()`, `click()`, `toggleSelection()`, `isSelected()`. |
| `getHeaderTexts()`, `getCellTexts()`, `getColumnTexts(header)` | Contenu, colonne identifiée par son libellé. Le texte des boutons (copier...) est exclu. |
| `sortBy(header, {additive?})`, `getSortDirection(header)` | Tri. |
| `search(text)`, `getSearchValue()` | Recherche globale. |
| `getPaginator()` | `NgTablePaginatorHarness` du paginateur intégré (`goToNextPage()`, `goToPreviousPage()`, `goToFirstPage()`, `goToLastPage()`, `getRangeLabel()`, `getPageSize()`, `setPageSize()`), ou `null`. |
| `getEmptyText()`, `isLoading()`, `getLiveAnnouncement()`, `getAriaLabel()` | États affichés et accessibilité. |

## Migrer de 5 vers 6

Rien à modifier dans le code : aucune entrée, sortie, méthode ni type n'est retiré ou renommé. La version est majeure pour trois raisons : le comportement au clavier change par défaut, pour l'accessibilité (rapport dans `AUDIT-ACCESSIBILITE.md`) ; l'aspect par défaut change sur quelques points ; et la table n'est plus rendue par le `CdkTable`.

| Ce qui change | Avant (5.x) | Maintenant (6.0) | Que faire |
|---|---|---|---|
| Navigation au clavier d'une table éditable, à sélection de plage, ou dont les lignes se déplient (détail, arbre, groupes) | Chaque ligne et chaque en-tête de groupe était un arrêt de tabulation ; l'édition et la plage n'existaient qu'à la souris sans `[cellNavigation]` | Navigation cellule par cellule d'office : Tab entre sur une cellule, flèches pour se déplacer, Entrée ou F2 pour agir, Flèche droite / gauche sur un en-tête de groupe pour le déplier / replier | Rien. Si vos tests cherchaient `tabindex="0"` sur une ligne, ciblez la cellule active |
| Rôle de la table | `treegrid` dès qu'une ligne pouvait se déplier | `grid` ou `treegrid` seulement quand la navigation par cellule est active, sinon tableau simple | Rien |
| Nom de la case de sélection | « Sélectionner la ligne 3 » (rang de rendu) | « Sélectionner la ligne CMD-000042 » (valeur de la première colonne) | Tests ou sélecteurs fondés sur ce nom : à adapter. Libellé : `selectRowNamed` |
| Nom d'un en-tête de colonne, du bouton de filtre, des croix de puces | Titre suivi des libellés des boutons ; « Filtrer par X » ; « Effacer le filtre » | Titre seul ; « Filtre actif sur X » quand il l'est ; « Effacer le filtre : X » | Tests fondés sur ces noms : à adapter |
| Éditeur à liste (`editor: 'select'`) | Validait à chaque changement | Valide à Entrée, Tab ou à la sortie du champ | Rien |
| Contour des champs, listes et boutons à contour | 1,44 pour 1 | 3,3 pour 1, jeton `--ngt-control-border` | Pour l'ancien aspect : `--ngt-control-border: rgba(20, 33, 43, 0.18)` |
| Textes du pivot et de la barre de zoom du graphique | Toujours en français sans `[labels]` / `[zoomTexts]` | Ceux de `provideNgTableLabels` (clés `pivot…`, `chart…`) | Rien si l'application est en français. Sinon, vérifier que le pivot s'affiche bien dans la langue voulue |
| Défilement virtuel, Ctrl+Fin, Ctrl+Début, Page suivante / précédente | Bornés aux lignes rendues | Visent la liste entière | Rien |
| Surbrillance du mode live avec « moins d'animations » | Disparaissait aussitôt | Reste affichée sans fondu pendant `[flashDurationMs]` | Rien |
| Moteur de rendu | `CdkTable` du CDK | Rendu direct ; classes `cdk-*` et rôles gardés, attributs `cdk-*` retirés en 6.0.1 | Rien, sauf si vos styles ou tests ciblaient un attribut (`tr[cdk-row]` devient `tr.cdk-row`), lisaient les styles en ligne `left` / `right` / `z-index` des colonnes figées (maintenant `inset-inline-start` / `-end`) ou les classes `cdk-table-sticky-border-elem-left` / `-right` (maintenant `ngt-sticky-edge-start` / `-end`) |
| Colonne de nombres | Alignée à gauche | Alignée à droite, chiffres à chasse fixe | Pour l'ancien alignement : `align: 'start'` sur la colonne |
| Ligne sélectionnée | Seule la case cochée la distinguait | Fond teinté et liseré | Pour retirer le fond : `--ngt-row-selected-bg: transparent` (à éviter avec des colonnes figées) |
| Bouton de filtre au repos | Entonnoir barré | Entonnoir simple, atténué ; plein avec un point quand le filtre est actif | Rien |
| Colonne de moins de 120 px | Icônes de tri et de filtre toujours visibles | Repliées jusqu'au survol ou au focus de l'en-tête (pas sur écran tactile) | Rien |
| Colonnes épinglées sur un écran étroit | Toujours épinglées | Libérées sous 600 px de table ou 760 px de fenêtre | `[pinColumnsOnMobile]="true"` pour l'ancien comportement |
| État vide après filtre, barre des filtres actifs affichée | Deux boutons « Réinitialiser les filtres » | Un seul, celui de la barre | Tests qui cliquaient `.no-data-cell__action` : cibler `.active-filters-bar__reset` |
| Export `.xlsx` local | `(localExportCompleted)` émis tout de suite | Émis une fois le module Excel chargé (au premier export) | Rien si vous n'attendiez pas l'événement dans le même tour |
| Défilement virtuel sans `cellTemplate` ni détail | Lignes recréées à chaque saut | Lignes reprises (`[rowReuse]="'auto'"`) ; `[animateRows]` n'anime plus un tri dans ce cas | `[rowReuse]="false"` pour l'ancien comportement |

À activer si vous écoutez `(rowClick)` : `[rowActivatable]="true"`, pour que la ligne soit atteignable et activable au clavier.

## Migrer de 4 vers 5

Rien à modifier dans le code : aucune entrée, sortie, méthode ni type n'est retiré ou renommé. La version est majeure parce que quatre comportements visibles changent. Vérifiez seulement ceux qui vous concernent.

| Ce qui change | Avant (4.x) | Maintenant (5.0) | Que faire |
|---|---|---|---|
| Liste vidée par les filtres ou la recherche | `[emptyLabel]` (ou « Aucune donnée ») | « Aucune ligne ne correspond aux filtres » et un bouton « Réinitialiser les filtres » | Rien. Pour un autre texte : `[labels]="{noDataFiltered: '...'}"`. `[emptyLabel]` reste affiché quand la liste est vide sans filtre |
| Défilement virtuel, lignes de hauteurs différentes | Toutes les lignes supposées de la hauteur de la première ligne rendue | Hauteur estimée = la plus fréquente ; les lignes plus hautes (détail déplié, texte sur plusieurs lignes) sont mesurées et gardent leur place | Rien. `scrollToIndex()` devient exact avec des détails dépliés |
| Tri après modification d'une ligne **sur place** | Un nouveau tri relisait toutes les valeurs | Les valeurs de tri sont gardées tant que le tableau `[rows]` est le même objet | Si vous modifiez un objet ligne sans changer de tableau : passez un nouveau tableau (`[...rows]`) ou une transaction (`applyTransaction`). C'était déjà la règle pour l'affichage |
| Compteur d'un groupe, initiales d'un avatar | Couleur d'accent | Couleur du texte (contraste suffisant) | Rien |

À savoir aussi :

- `fromUrlParams()` (`@sbourahla/ng-table/router`) renvoie un champ de plus, `advancedFilter` (`null` sans filtre avancé).
- `NgTableBlockRequest` est devenu générique (`NgTableBlockRequest<T>`, `unknown` par défaut) et porte `signal`, `afterRow`, `beforeRow` : une source `getRows(request)` existante n'a rien à changer.
- `(cellEdited)` peut porter `source: 'fill'` (poignée de recopie), en plus de `'edit'`, `'paste'`, `'undo'`, `'redo'`.
- Le rendu côté serveur fonctionne (il plantait à la destruction de la table en 4.x).
- Toutes les nouvelles options sont désactivées par défaut : `highlightSearch`, `animateRows`, `stickyGroupHeaders`, `scrollMarkers`, `fillHandle`, `prefetchBlocks`, `advancedFilter`, `cell` sur une colonne, `workerCompute` sur le pivot.

## Migrer de 0.4 vers 1.0

La 1.0.0 apporte des changements cassants. Le détail est dans le [CHANGELOG](https://github.com/SlimNetCore/ngTable/blob/main/CHANGELOG.md#100--2026-09-25). En pratique, vérifiez ces points :

1. **Angular 21 ou 22** et `@angular/cdk` (même version majeure) sont requis (peerDependencies). `@angular/router` n'est nécessaire que pour `@sbourahla/ng-table/router`.
2. **Page contrôlée** : `pageIndex` et `pageSize` sont des `model()`. La table change de page d'elle-même (retour en page 1 après un filtre, restauration d'une vue). Si vous liez `[pageIndex]` sans écouter `(pageIndexChange)`, passez à `[(pageIndex)]`. En TypeScript, `table.pageIndexChange.subscribe(...)` devient `table.pageIndex.subscribe(...)`.
   Vous pouvez aussi remplacer votre `<mat-paginator>` par le paginateur intégré : `[paginator]="true"`, plus `[totalCount]` en mode remote.
3. **Typage** : `NgTableComponent<T>` est générique et `T` est inféré depuis `[rows]` et `[columns]`. Des incohérences entre vos lignes et vos colonnes peuvent apparaître à la compilation : ce sont de vraies erreurs.
4. **API publique** : les méthodes internes (`onHeaderSort()`, `onFilterValue()`...) sont `protected`. Passez par les entrées contrôlées (`[filters]`, `[columnVisibility]`...) ou par les méthodes publiques (`applyQueryState()` pour le tri, les filtres, la recherche et la page ; `getQueryState()`...).
5. **Données** : pour mettre à jour l'affichage, passez un nouveau tableau `rows`, avec un nouvel objet pour chaque ligne modifiée. Une ligne modifiée sur place n'est plus relue.
6. **`NgTableDetailToggleEvent.row`** est typé `T | null`.
7. **Comportements** : en tri décroissant, les cellules vides restent en fin de liste. « Réinitialiser les filtres » efface aussi la recherche globale.

Les vues déjà enregistrées en `localStorage` sont relues sans perte.

## Points d'attention

- **Performance** : en mode `local`, `displayedRows()` (filtre + tri) est recalculé à chaque changement de `rows`/`columns`/filtres/tri — pour de très gros volumes, préférez `dataMode='remote'`. Réordonner les colonnes (glisser-déposer ou flèches clavier) n'en fait **volontairement pas partie** : ça ne change ni les lignes filtrées ni leur tri, donc `displayedRows()` n'est pas recalculé — seul l'ordre d'affichage des colonnes change. Le coût restant (déplacer les cellules dans le DOM pour refléter le nouvel ordre) vient d'Angular CDK Table et grandit avec le nombre de lignes **rendues** ; pour une très grosse liste sans pagination, activer `pageTrackingEnabled` (ou passer en `dataMode='remote'` paginé) réduit ce nombre et rend le réordonnancement visiblement plus rapide.
- **`rowKeyAccessor`** : recommandé dès que `rowSelectionEnabled`, `expandedRowKeys`, ou les vues sont utilisés sans `row.id` fiable et stable.
- **Le jeu de filtres est construit par le composant** : `columnFilters` est toujours dérivé de `columns()` (une entrée par colonne filtrable, jamais tronqué) — aucun consommateur n'a besoin d'énumérer lui-même ses colonnes filtrables ; un backend générique peut transmettre `remoteQueryChange.filters`/`filtersChange` tel quel.

## Développement

Le repo est un workspace Angular : la lib est dans `projects/ng-table`, une application de démo dans `projects/demo`.

| Commande | Rôle |
|----------|------|
| `npm start` | Lance la démo. Elle importe la lib depuis ses **sources** : une modification est visible immédiatement, sans rebuild. |
| `npm test` / `npm run test:ci` | Tests unitaires (Vitest), en continu / une seule passe. |
| `npm run lint` | Lint (angular-eslint). |
| `npm run build` | Construit le paquet publiable dans `dist/ng-table` (README et LICENSE inclus). |

La démo présente la lib en trois modes, un par page :

| Mode | URL | Contenu |
|------|-----|---------|
| Simple | `/simple` | Le minimum : colonnes, recherche, paginateur intégré. Le code de la page est affiché. |
| Avancé | `/avance` | Toutes les options d'affichage et d'interaction en mode local, activables depuis un panneau de réglages : types de filtres, épinglage, détail, menu contextuel, vues, export, pagination intégrée ou paginateur personnalisé, 50 000 lignes... |
| Expert | `/expert` | Faux serveur (mode `remote`), état contrôlé par le parent, filtre personnalisé, `applyQueryState()`, export serveur, journal des événements. |

Suivi des évolutions : `CHANGELOG.md` ; feuille de route : `ROADMAP.md`.

### Organisation du code de la table

`projects/ng-table/src/lib/ng-table.component.ts` porte l'API publique (entrées, sorties, méthodes) et rien d'autre : chaque méthode publique délègue à une classe du dossier `lib/table/`, une par domaine.

| Fichier de `lib/table/` | Domaine |
|---|---|
| `table-column-layout`, `table-column-move`, `table-column-resize`, `table-sticky` | Colonnes : visibilité, ordre, épinglage, largeurs, déplacement, colonnes figées |
| `table-data`, `table-sorting`, `table-filtering`, `table-paging`, `table-query-state` | Données : magasin de lignes, tri, filtres, recherche, pagination, état de requête |
| `table-grouping`, `table-tree`, `table-detail` | Regroupement, arbre, ligne détail |
| `table-viewport`, `table-row-reuse`, `table-remote-blocks`, `table-scroll-markers` | Défilement virtuel, réutilisation des lignes, source distante par blocs, repères |
| `table-render`, `table-aria` | Lignes et cellules à afficher, rangs ARIA |
| `table-keyboard`, `table-focus` | Navigation au clavier, conservation du focus |
| `table-cell-editing`, `table-range-selection`, `table-cell-copy` | Édition, plage de cellules, copie |
| `table-selection`, `table-row-move`, `table-context-menu` | Sélection de lignes, déplacement de lignes, menu contextuel |
| `table-views`, `table-export`, `table-live-updates` | Vues enregistrées, export, mises à jour en direct |
| `table-status-bar`, `table-side-panel` | Barre d'état, panneau latéral |

Chaque classe reçoit la table à sa construction, garde son état (signaux) et ses opérations, et lit les autres par `this.table.<classe>`. Le gabarit les lit directement (`sorting.onHeaderSort(column)`). Les effets vivent dans la classe qu'ils concernent, dans une méthode nommée ; le constructeur du composant les met en route dans un ordre fixe, qui est celui de leur exécution. Le gabarit suit le même découpage : la barre d'outils, les panneaux (regroupement, latéral, détail) et les barres (filtres actifs, sélection, état) sont des sous-composants de `lib/table/` (`table-toolbar.component`, `table-side-panel.component`…), qui retrouvent la table par le jeton `NG_TABLE` et n'ajoutent pas de boîte à la mise en page (`display: contents`). L'en-tête et les lignes restent dans `ng-table.component.html`, pour ne rien ajouter au coût d'une ligne rendue. Les types publics sont dans `ng-table.models.ts`. Ces classes ne font pas partie de l'API : elles sont marquées `@internal` et absentes des typings publiés.

### Site de documentation

Le site est généré depuis ce README, le CHANGELOG et la ROADMAP, sans dépendance :

```bash
npm run docs:build    # écrit dist/docs
npm run docs:serve    # construit puis sert http://localhost:4400
```n
Chaque section de niveau 2 et chaque étape du tutoriel devient une page ; la recherche (touche `/`) lit un index JSON. Le workflow `.github/workflows/docs.yml` le publie sur GitHub Pages (à activer une fois dans Réglages > Pages > Source : GitHub Actions). Écrivez la documentation dans le README : le site suit.

### Publier une version

La publication est entièrement automatique : le workflow `.github/workflows/release.yml` se déclenche à chaque push sur `main` qui modifie `projects/ng-table/package.json` (ou à la main depuis l'onglet Actions).

1. **Une seule fois**, configurez la publication npm :
   - soit en activant le **trusted publishing** entre npm et GitHub Actions pour `@sbourahla/ng-table` (recommandé) ;
   - soit en créant un token sur npmjs.com (**Access Tokens → Generate New Token**, type *Granular* avec le droit de publier `@sbourahla/ng-table`, ou *Automation*) et en l'enregistrant dans le dépôt GitHub sous le nom `NPM_TOKEN` (**Settings → Secrets and variables → Actions → New repository secret**).
2. Pour publier : incrémentez `version` dans `projects/ng-table/package.json`, décrivez les changements sous `## [Non publié]` dans `CHANGELOG.md`, puis fusionnez dans `main`. C'est tout.

Le workflow lit la version ; si le tag existe déjà, il s'arrête. Sinon il enchaîne : lint, tests, documentation, build ; la section « Non publié » du CHANGELOG devient `## [x.y.z] — date` (commit `chore(release)` sur `main`) ; le tag `x.y.z` est posé sur `main` ; publication sur npm avec provenance (ignorée si la version y est déjà) ; Release GitHub dont les notes sont la section du CHANGELOG. Le paquet npm embarque le README, le CHANGELOG et le site de documentation (dossier `docs/`, sans la démo), et son champ `homepage` pointe vers la documentation en ligne. Le site GitHub Pages est ensuite redéployé avec le CHANGELOG daté.

Si `main` est protégée, autorisez `github-actions` à y pousser : sinon le commit du CHANGELOG est ignoré (avertissement), mais le tag, npm et la Release continuent.

Une préversion (`1.1.0-beta.1`) est publiée sous le dist-tag `next` : `npm install @sbourahla/ng-table` ne la prend pas, `npm install @sbourahla/ng-table@next` oui.

## Licence

MIT

````
