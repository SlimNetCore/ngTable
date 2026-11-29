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
