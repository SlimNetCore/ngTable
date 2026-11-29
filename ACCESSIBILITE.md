# Accessibilité de `ng-table`

`ng-table` vise **WCAG 2.2, niveaux A et AA**, et les motifs WAI-ARIA APG (grille, grille en arbre, menu, onglets,
séparateur de fenêtre, barre d'outils). Ce document dit, critère par critère, ce qui est vérifié, par quel test, et ce
qui ne l'est pas.

## Ce que ces tests prouvent, et ce qu'ils ne prouvent pas

- Les tests tournent sur la **démo** de la bibliothèque, dans Chromium, et avec **NVDA** sous Windows. Ils évitent les
  régressions sur ce qu'ils parcourent.
- Ils ne valent pas une déclaration de conformité : celle-ci demande un audit par une personne formée, sur votre
  application, avec vos données et vos gabarits.
- **Pas encore essayé** : JAWS, VoiceOver (macOS, iOS), TalkBack, Narrateur, la commande vocale (Dragon, Contrôle
  vocal), les contacteurs, une loupe d'écran, Firefox et Safari. Aucun essai avec des personnes handicapées.
- Le contenu que vous fournissez (gabarits de cellule, de détail, de menu, couleurs de votre charte) reste à votre
  charge : voir « Ce qui dépend de vous » à la fin.

## Lancer les tests

| Commande | Ce qu'elle lance |
|----------|------------------|
| `npm run e2e` | Compile la démo puis lance tous les tests de navigateur, dont les fichiers `e2e/accessibilite*.e2e.ts` et `e2e/daltonisme.e2e.ts` |
| `npm run e2e:nvda` | 16 parcours pilotés dans NVDA (Windows, fenêtre au premier plan, hors intégration continue). Ce que NVDA prononce est gardé dans `e2e-nvda/journal/` |
| `npm run test:ci` | Tests unitaires, dont `ng-table.accessibility.spec.ts` |

Fichiers de tests : `accessibilite.e2e.ts` (axe, chaque page, clair et sombre), `accessibilite-etats.e2e.ts` et
`accessibilite-conformite.e2e.ts` (axe sur les états ouverts, zoom, espacement, parcours Tab, cibles),
`accessibilite-clavier.e2e.ts` (clavier et focus), `accessibilite-avancee.e2e.ts` (défilement virtuel, contraste élevé),
`daltonisme.e2e.ts`, `e2e-nvda/parcours.nvda.ts`.

## Critères WCAG 2.2 (A et AA)

« axe » désigne l'audit automatique axe-core, lancé sur les 7 pages de la démo en clair et en sombre, et sur les états
ouverts : barre d'actions, menus (colonnes, filtre, contextuel), panneau latéral et ses onglets, panneau de détail
(ouvert, agrandi), vue en cartes, état vide, cellule en saisie, liste regroupée, écran étroit, lecture de droite à gauche.

### 1. Perceptible

| Critère | Vérification |
|---------|--------------|
| 1.1.1 Contenu non textuel | axe. Icônes décoratives masquées, boutons à icône nommés. Graphiques : tableau de données équivalent, lu par les lecteurs d'écran |
| 1.2.x Médias temporels | Sans objet : la bibliothèque n'a ni son ni vidéo |
| 1.3.1 Information et relations | axe ; rôles `grid` / `treegrid` et `gridcell`, en-têtes de colonne, niveaux des groupes et de l'arbre (tests unitaires) ; lu par NVDA (parcours « grille », « groupes ») |
| 1.3.2 Ordre séquentiel | Parcours Tab complet de chaque page ; l'ordre du DOM suit l'ordre visuel, y compris en cartes |
| 1.3.3 Caractéristiques sensorielles | Aucune consigne ne repose sur la forme ou la position seule ; les info-bulles et libellés disent l'action |
| 1.3.4 Orientation | Aucun blocage d'orientation ; essais à 320, 390 et 640 px de large |
| 1.3.5 Finalité de la saisie | Sans objet : la table ne collecte pas de données personnelles |
| 1.4.1 Utilisation de la couleur | `daltonisme.e2e.ts` : repères de forme en mode live, marques des séries de graphiques, simulations de trois dichromaties |
| 1.4.2 Contrôle du son | Sans objet |
| 1.4.3 Contraste (minimum) | axe en clair et en sombre, sur les pages et les états ouverts ; le bac à sable de thème signale un texte trop pâle (test e2e) |
| 1.4.4 Redimensionnement du texte | Zoom 200 % (fenêtre de 640 px) sur les 7 pages : rien ne sort de l'écran, axe passe |
| 1.4.5 Texte sous forme d'image | Aucun texte en image |
| 1.4.10 Redistribution | 320 px de large sur les 7 pages : la page ne défile pas en largeur. La table défile dans son cadre (exception prévue pour les tableaux de données) ou passe en cartes (`mobileLayout="cards"`) |
| 1.4.11 Contraste du contenu non textuel | Contour des champs à 3 pour 1 au moins, en clair et en sombre ; contours en couleurs système en contraste élevé |
| 1.4.12 Espacement du texte | Espacements imposés (interligne 1,5, lettres 0,12 em, mots 0,16 em) : aucun texte de commande coupé, menus compris |
| 1.4.13 Contenu au survol ou au focus | Bulle ouverte au focus clavier, fermée par Échap sans perdre la sélection |

### 2. Utilisable

| Critère | Vérification |
|---------|--------------|
| 2.1.1 Clavier | `accessibilite-clavier.e2e.ts` : tri, filtres, menus, sélection, édition, déplacement de colonnes et de lignes, redimensionnement, panneaux, pagination, défilement virtuel (Ctrl+Début / Fin), lignes repérées (F8) |
| 2.1.2 Pas de piège au clavier | Tab d'un bout à l'autre des 7 pages : le focus ressort toujours, aucun élément ne le retient |
| 2.1.4 Raccourcis à une touche | Les raccourcis n'agissent que quand le focus est dans la table ; aucun raccourci global à une lettre |
| 2.2.1 Délai réglable | Aucune limite de temps |
| 2.2.2 Mettre en pause | Mode live : bouton « Suspendre les mises à jour », lu par NVDA |
| 2.3.1 Pas plus de trois flashs | La surbrillance du mode live est un fondu unique, pas un clignotement |
| 2.4.1 à 2.4.2, 2.4.5 | Sans objet pour un composant (page, titre, plusieurs accès) |
| 2.4.3 Parcours du focus | Retour du focus après fermeture d'un menu, d'un filtre, d'une barre ; focus conservé après un déplacement de colonne ou de ligne |
| 2.4.4 Fonction du lien | axe ; les liens de cellule viennent de vos gabarits |
| 2.4.6 En-têtes et étiquettes | axe ; chaque champ porte un nom (recherche, filtres, saisie en cellule nommée par sa colonne) |
| 2.4.7 Focus visible | Chaque arrêt du parcours Tab a un contour ou une ombre ; contour conservé en contraste élevé |
| 2.4.11 Focus non masqué | Aucun arrêt du parcours Tab n'est recouvert ; cellule amenée sous l'en-tête collant et à côté des colonnes figées |
| 2.5.1 Gestes du pointeur | Aucun geste multipoint ni tracé |
| 2.5.2 Annulation du pointeur | Les actions partent au relâchement (`click`) ; un glisser se quitte par Échap |
| 2.5.3 Étiquette dans le nom | Règle axe `label-content-name-mismatch` sur les 7 pages |
| 2.5.4 Activation par le mouvement | Sans objet |
| 2.5.7 Mouvements de glissement | Une alternative sans glisser pour chaque glisser : colonnes (menu, clavier), lignes (clic sur deux poignées, Alt + flèches), recopie (deux clics), largeur de colonne et de panneau (clavier), tri à plusieurs niveaux (bouton) |
| 2.5.8 Taille de la cible | Règle axe `target-size` (24 × 24 px) sur les 7 pages et les états ouverts |

### 3. Compréhensible

| Critère | Vérification |
|---------|--------------|
| 3.1.1, 3.1.2 Langue | La langue de la page est la vôtre ; les textes de la table suivent `labels` (français, anglais, espagnol, allemand, arabe) |
| 3.2.1 Au focus, 3.2.2 À la saisie | Prendre le focus ne déclenche rien ; filtrer met la liste à jour sans déplacer le focus, et l'annonce |
| 3.2.3, 3.2.4, 3.2.6 | Sans objet pour un composant ; les mêmes commandes portent les mêmes noms d'une table à l'autre |
| 3.3.1 Identification des erreurs | Saisie refusée : message en `role="alert"`, relié au champ (`aria-describedby`, `aria-invalid`) ; test unitaire |
| 3.3.2 Étiquettes ou instructions | axe ; poignée de ligne inactive : la raison est dite (info-bulle, nom accessible, annonce) |
| 3.3.3 Suggestion après une erreur | Le message de validation vient de votre fonction `validate` |
| 3.3.4, 3.3.7, 3.3.8 | Sans objet |

### 4. Robuste

| Critère | Vérification |
|---------|--------------|
| 4.1.2 Nom, rôle et valeur | axe ; rôles, noms et états vérifiés dans le DOM (tests unitaires et `accessibilite-clavier.e2e.ts`) et dans NVDA |
| 4.1.3 Messages d'état | Région d'annonces : tri, nombre de lignes, sélection, page, saisie validée, groupe replié ou déplié, déplacement indisponible, suspension du mode live. Entendus dans NVDA |

## Ce que NVDA prononce (16 parcours)

Tri d'une colonne ; recherche et nombre de lignes ; sélection et compte ; parcours aux flèches (en-tête et valeur) ;
détail déplié ; barre d'actions (F6) ; onglets du panneau latéral ; suspension du mode live ; panneau de détail (position
et changement de page) ; poignée de ligne inactive, liste regroupée puis triée ; saisie dans une cellule ; menu
contextuel ; groupe replié et déplié ; changement de page ; aucun résultat.

## Limites connues

- **Contraste élevé de Windows** : les tests émulent la requête `forced-colors`, pas le recoloriage réel. Le rendu se
  contrôle à la main avec un thème de contraste.
- **Mouvement réduit** (`prefers-reduced-motion`, critère 2.3.3 de niveau AAA) : les transitions sont coupées et un
  test le vérifie sur le tri, un menu et le panneau latéral ; les autres écrans ne sont pas parcourus.
- **Numéros de ligne avec la pagination** : `aria-rowcount` et `aria-rowindex` ne sont posés qu'en défilement virtuel.
  Avec des pages, un lecteur d'écran compte les lignes de la page affichée.
- **En-tête de groupe** : l'état replié ou déplié est porté par la cellule du nom du groupe. Arrivé sur une autre
  cellule de cette ligne, NVDA ne le dit pas avant qu'on replie ou déplie le groupe.
- **Traductions** espagnole, allemande et arabe : non relues par des locuteurs natifs.
- **Vue en cartes** : non essayée avec le défilement virtuel ni avec NVDA.

## Ce qui dépend de vous

- Les couleurs de votre charte (variables `--ngt-*` / `--app-*`) : vérifiez leurs contrastes.
- Le contenu de `cellTemplate`, `detailRowTemplate`, `rowContextMenuTemplate`, `emptyTemplate`, `loadingTemplate` :
  noms accessibles, ordre de lecture, contrastes. Dans un menu contextuel, marquez chaque commande `ngt-menu-item` :
  la table lui donne le rôle `menuitem`.
- Le nom de la table (`[ariaLabel]`), surtout s'il y en a plusieurs dans la page.
- Les couleurs de ligne ou de cellule que vous ajoutez : jamais la couleur seule, toujours un mot, une icône ou une forme.
