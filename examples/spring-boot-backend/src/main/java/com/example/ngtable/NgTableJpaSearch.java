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
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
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

    // 1. La page : triée d'abord par les colonnes de regroupement (niveau après niveau), sans les groupes repliés.
    List<E> rows = rowsQuery(query, groups, true)
        .setFirstResult(page.index() * page.size())
        .setMaxResults(page.size())
        .getResultList();

    // 2. Le total : lignes des groupes dépliés seulement (c'est ce que pagine la table).
    long total = count(query, groups, true);

    // 3. Les résumés : les groupes de chaque niveau (repliés compris), dans le même ordre que les lignes.
    // En défilement continu, seul le premier bloc d'une requête les demande.
    List<NgTable.GroupSummary> summaries = groups.isEmpty() || !query.wantsGroupSummaries() ? null : summaries(query, groups);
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

  /**
   * Résumés de tous les niveaux : un {@code GROUP BY} par niveau (sur les colonnes du premier niveau à celui-ci),
   * puis chaque groupe est rangé sous son parent. Les sous-groupes d'un groupe replié ne sont pas calculés : la
   * table ne les affiche pas, et un regroupement fin peut en compter des milliers.
   */
  private List<NgTable.GroupSummary> summaries(NgTable.Query query, List<NgTableColumn> groups) {
    List<NgTableColumn> aggregated = columns.values().stream().filter(c -> c.aggregate != null).toList();
    List<List<String>> collapsed = query.collapsedPaths();
    List<NgTable.GroupSummary> roots = new ArrayList<>();
    Map<List<String>, NgTable.GroupSummary> byPath = new LinkedHashMap<>();

    for (int depth = 0; depth < groups.size(); depth++) {
      CriteriaBuilder cb = em.getCriteriaBuilder();
      CriteriaQuery<Tuple> cq = cb.createTupleQuery();
      Root<E> root = cq.from(entity);
      List<Expression<?>> keys = new ArrayList<>();
      List<Order> orders = new ArrayList<>();
      for (NgTableColumn group : groups.subList(0, depth + 1)) {
        Path<Object> key = path(root, group.attribute);
        keys.add(key);
        orders.add(order(cb, key, groupSort(query, group).descending()));
      }
      List<Selection<?>> selections = new ArrayList<>(keys);
      selections.add(cb.count(root));
      for (NgTableColumn column : aggregated) {
        selections.add(aggregate(cb, path(root, column.attribute), column.aggregate));
      }
      // Niveau 0 : tous les groupes. Niveau d : seulement sous les groupes dont aucun parent n'est replié.
      cq.select(cb.tuple(selections.toArray(Selection<?>[]::new)))
          .where(where(query, groups, depth, cb, root))
          .groupBy(keys)
          .orderBy(orders);

      boolean lastLevel = depth == groups.size() - 1;
      for (Tuple tuple : em.createQuery(cq).getResultList()) {
        List<String> path = new ArrayList<>();
        for (int level = 0; level <= depth; level++) {
          path.add(groupKey(tuple.get(level)));
        }
        Map<String, Object> aggregates = new LinkedHashMap<>();
        for (int i = 0; i < aggregated.size(); i++) {
          aggregates.put(aggregated.get(i).id, tuple.get(depth + 2 + i));
        }
        NgTable.GroupSummary summary = new NgTable.GroupSummary(path.get(depth), tuple.get(depth + 1, Long.class), aggregates,
            lastLevel || collapsed.contains(path) ? null : new ArrayList<>());
        byPath.put(path, summary);
        if (depth == 0) {
          roots.add(summary);
        } else {
          NgTable.GroupSummary parent = byPath.get(path.subList(0, depth));
          if (parent != null && parent.children() != null) {
            parent.children().add(summary);
          }
        }
      }
    }
    return roots;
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
        predicates.add(cb.or(searchable.stream()
            .map(c -> cb.like(cb.lower(path(root, c.attribute).as(String.class)), pattern, '\\'))
            .toArray(Predicate[]::new)));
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
