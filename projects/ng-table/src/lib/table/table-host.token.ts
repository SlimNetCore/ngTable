import {InjectionToken} from '@angular/core';
import type {NgTableComponent} from '../ng-table.component';

/**
 * La table dans laquelle une partie de son gabarit est posée (barre d'outils, panneaux, barres…).
 *
 * Un jeton plutôt que la classe : le composant importe ses parties, et une partie qui importerait le composant
 * fermerait la boucle. `ng-table` fournit ce jeton sur lui-même.
 */
export const NG_TABLE = new InjectionToken<NgTableComponent<unknown>>('NG_TABLE');
