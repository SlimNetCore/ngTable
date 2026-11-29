# Backend Spring Boot pour `@sbourahla/ng-table` (mode `remote`)

Un vrai backend pour la table en mode `remote` : filtres, recherche globale, tri multi-colonnes, regroupement sur un ou plusieurs niveaux avec groupes repliés, pagination, résumés de groupes, et export CSV / Excel de toutes les lignes. Spring Boot 4.1 (le code fonctionne aussi avec Spring Boot 3.5), Java 21, JPA, base H2 en mémoire remplie au démarrage avec 100 000 commandes.

Le fonctionnement est expliqué dans le README principal, à l'**Étape 17ter**.

## Lancer le backend

Prérequis : un JDK 21. Maven n'est pas nécessaire, le wrapper (`mvnw`) le télécharge.

```bash
cd examples/spring-boot-backend
./mvnw spring-boot:run        # Windows : mvnw.cmd spring-boot:run
```

Le serveur écoute sur http://localhost:8080. Pour l'essayer :

```bash
curl -X POST http://localhost:8080/api/commandes/search -H "Content-Type: application/json" \
  -d '{"sorts":[{"columnId":"montant","direction":"desc"}],"filters":{"statut":"VALIDEE"},"page":{"index":0,"size":5},"groupBy":"statut","collapsedGroups":[]}'
```

Regroupement sur plusieurs niveaux (statut, puis client), avec un sous-groupe et un groupe repliés :

```bash
curl -X POST http://localhost:8080/api/commandes/search -H "Content-Type: application/json" \
  -d '{"filters":{},"page":{"index":0,"size":5},"groupBy":"statut","groupLevels":["client"],"collapsedGroupPaths":[["VALIDEE","Dupont SA"],["ANNULEE"]]}'
```

La réponse porte les sous-groupes de chaque groupe dans `groupSummaries[].children`, avec leur compte et leur somme. `NgTableJpaSearch` fait un `GROUP BY` par niveau et ne calcule pas les sous-groupes d'un groupe replié. Colonnes regroupables de l'exemple : `client`, `statut`, `dateCommande`, `urgent`.

En défilement continu (`[remoteDatasource]`), chaque bloc est une page de ce même endpoint. La table ajoute `"groupSummariesNeeded": false` aux blocs qui n'ont pas besoin des résumés : le serveur ne fait alors aucun `GROUP BY` et renvoie `groupSummaries: null`.

### Performance de la recherche globale

Chercher un mot au milieu d'un texte (`LIKE '%mot%'`) ne peut pas s'appuyer sur un index ordinaire : la base lit toutes les lignes. Trois mesures dans `NgTableJpaSearch` :

- **Colonnes à peu de valeurs** (`fewValues()` : ici `client` et `description`) : le serveur lit une fois leurs valeurs distinctes, garde celles qui contiennent le mot, puis cherche les lignes par `IN`. Aucun `LIKE` sur ces colonnes. Au-delà de 2 000 valeurs distinctes, la colonne retombe d'elle-même sur un `LIKE`.
- **Total compté une fois** par recherche (filtres et mot cherché), puis gardé en mémoire avec la même règle de fraîcheur que les groupes ; une page incomplète le donne sans compter.
- **Seule la référence** garde un `LIKE` : c'est ce qui reste de plus lent. Avec PostgreSQL, un index de trigrammes (`pg_trgm`) le rend rapide ; H2 n'en a pas.

Mesuré sur 1 000 000 de commandes : première page d'une recherche 0,3 à 0,9 s (2 à 3 s avant), pages et blocs suivants 10 à 90 ms (1,2 à 1,9 s avant).

### Performance du regroupement

- **Un seul `GROUP BY`** : `NgTableJpaSearch` regroupe au niveau le plus fin et obtient les niveaux supérieurs par addition (une moyenne se recompose de sa somme et de son effectif).
- **Arbre des groupes gardé en mémoire** par requête (filtres, recherche, colonnes de regroupement). Le total et les résumés d'une page, d'un bloc ou d'un repli s'y lisent sans relire la table.
- **Page lue d'après l'arbre** : il donne, dans l'ordre, le nombre de lignes de chaque groupe. La page se réduit à quelques groupes et à un décalage dans le premier ; seules leurs lignes sont lues. Le coût ne dépend plus de la profondeur de la page dans la liste.
- **Fraîcheur** : l'arbre n'est réutilisé que si la version des données n'a pas changé. `CommandeSearchService` la donne par `dataVersion` (nombre de commandes et plus grand identifiant, relus à chaque requête) et appelle `invalidateGroups()` après chaque modification. Un ajout ou une suppression faits par un autre programme sont donc vus aussitôt. Une *modification* faite par un autre programme ne l'est qu'à l'expiration de l'arbre (30 secondes, `cacheGroups(Duration)`) : si c'est votre cas, ajoutez une date de modification à l'entité et mettez son maximum dans `dataVersion`, ou passez `Duration.ZERO`.
- **Index** : `Commande` déclare un index `(colonne, id)` par colonne de regroupement, et un index `(statut, client, date_commande, id)` pour l'ordre de regroupement de la démo. Les lignes d'un groupe sortent alors déjà triées.

Mesuré sur ce poste, 1 000 000 de commandes :

| Requête | Temps |
|---|---|
| Trois niveaux (statut, client, date), premier calcul | 1,5 s |
| Trois niveaux, page 2000 | 30 ms |
| Trois niveaux, bloc du milieu de liste | 60 ms |
| Trois niveaux, repli d'un sous-groupe | 30 ms |
| Un niveau (statut), page au milieu d'un groupe de 250 000 lignes | 0,3 s |
| Deux niveaux sans index dans leur ordre (urgent, client), page 30 000 | 0,15 s |
| Les mêmes, avec un tri sur le montant | 0,18 s |
