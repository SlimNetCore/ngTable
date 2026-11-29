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
