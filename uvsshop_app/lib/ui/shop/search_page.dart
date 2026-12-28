import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../api/shop_models.dart';
import '../../state/shop_nav.dart';
import '../../state/shop_state.dart';
import '../common.dart';
import 'home_page.dart' show byNewest, goldFirst, tierRing, TierRibbon;
import 'product_card.dart';
import 'store_page.dart';
import 'package:uvsshop_app/i18n.dart';

/// Шүүлтүүр — web-ийн FilterSidebar / MobileFilterDrawer.
class SearchFilters {
  final Set<int> categories;
  final Set<String> stores;
  final RangeValues? price;
  const SearchFilters({this.categories = const {}, this.stores = const {}, this.price});

  SearchFilters copyWith({Set<int>? categories, Set<String>? stores, RangeValues? price, bool clearPrice = false}) => SearchFilters(
        categories: categories ?? this.categories,
        stores: stores ?? this.stores,
        price: clearPrice ? null : price ?? this.price,
      );
}

/// web-ийн /search: дэлгүүрийн tile-ууд, гарчиг + илэрцийн тоо, эрэмбэлэх,
/// шүүлтүүр, барааны grid (20-оор, гүйлгэхэд нэмэгдэнэ).
class SearchPage extends StatefulWidget {
  const SearchPage({super.key});
  @override
  State<SearchPage> createState() => _SearchPageState();
}

class _SearchPageState extends State<SearchPage> {
  static const _pageSize = 20;
  static const _autoPages = 3;

  final _search = TextEditingController();
  final _scroll = ScrollController();
  Timer? _debounce;
  // Бичиж байх үеийн дундын үгийг ("цү", "цүнх") тоолохгүйн тулд хайлт 2 секунд тогтсоны дараа бүртгэнэ.
  Timer? _logTimer;
  String _loggedQuery = '';
  List<String> _popular = const [];
  ShopNav? _nav;

  List<Product> _products = [];
  List<Store> _allStores = [];
  bool _loading = true;
  int _request = 0;
  int _page = 1;

  SearchFilters _filters = const SearchFilters();
  bool _saleOnly = false;
  SearchSort _sort = SearchSort.discount;
  String _fetchedKey = '';

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_onScroll);
    context.read<ShopState>().getStores().then((s) {
      if (mounted) setState(() => _allStores = s);
    }).catchError((_) {});
    context.read<ShopState>().getPopularSearches().then((p) {
      if (mounted) setState(() => _popular = p);
    });
    _fetch();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final nav = context.read<ShopNav>();
    if (_nav != nav) {
      _nav?.removeListener(_onNav);
      _nav = nav..addListener(_onNav);
      _onNav();
    }
  }

  @override
  void dispose() {
    _nav?.removeListener(_onNav);
    _search.dispose();
    _scroll.dispose();
    _debounce?.cancel();
    _logTimer?.cancel();
    super.dispose();
  }

  /// Нүүр хуудас г.м.-ээс шүүлтүүртэй нээх хүсэлт.
  void _onNav() {
    final r = _nav?.takeSearch();
    if (r == null) return;
    _search.text = r.query ?? '';
    setState(() {
      _saleOnly = r.sale;
      _sort = r.sort ?? SearchSort.discount;
      _filters = SearchFilters(
        categories: r.categoryId == null ? {} : {r.categoryId!},
        stores: r.store == null ? {} : {r.store!},
      );
      _page = 1;
    });
    if (_scroll.hasClients) _scroll.jumpTo(0);
    _fetch();
  }

  void _onScroll() {
    if (!_scroll.hasClients || _loading) return;
    if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 400 && _page < _autoPages && _visibleCount < _filtered.length) {
      setState(() => _page++);
    }
  }

  /// Сонгосон ангиллууд ба тэдгээрийн бүх дэд ангилал.
  Set<int> _categoryIds() {
    final tree = context.read<ShopState>().categories;
    return {
      for (final id in _filters.categories) ...(Category.findById(tree, id)?.allIds ?? {id}),
    };
  }

  Future<void> _fetch() async {
    final ids = _categoryIds();
    final key = '${(ids.toList()..sort()).join(',')}|${_search.text.trim()}';
    if (key == _fetchedKey && !_loading) return;
    _fetchedKey = key;
    final request = ++_request;
    setState(() => _loading = true);
    try {
      final rows = await context.read<ShopState>().getAllProducts(categoryIds: ids, search: _search.text.trim());
      if (!mounted || request != _request) return;
      _scheduleLog(rows.length);
      setState(() {
        _products = rows;
        _page = 1;
        _filters = _filters.copyWith(clearPrice: true);
      });
    } catch (_) {
      if (mounted && request == _request) setState(() => _products = []);
    } finally {
      if (mounted && request == _request) setState(() => _loading = false);
    }
  }

  void _scheduleLog(int results) {
    _logTimer?.cancel();
    final query = _search.text.trim();
    if (query.isEmpty || query == _loggedQuery) return;
    _logTimer = Timer(const Duration(seconds: 2), () {
      if (!mounted || _search.text.trim() != query) return;
      _loggedQuery = query;
      context.read<ShopState>().logSearch(query, results);
    });
  }

  /// "Түгээмэл хайлт"-ын үгээр хайна (web-ийн /search?q=).
  void _searchFor(String term) {
    FocusScope.of(context).unfocus();
    _search.text = term;
    setState(() {
      _saleOnly = false;
      _filters = const SearchFilters();
      _page = 1;
    });
    _fetch();
  }

  RangeValues get _bounds {
    if (_products.isEmpty) return const RangeValues(0, 0);
    final prices = _products.map((p) => p.price);
    return RangeValues(prices.reduce((a, b) => a < b ? a : b), prices.reduce((a, b) => a > b ? a : b));
  }

  /// Дэлгүүр → бараа тоо (бүх дэлгүүр, илэрцэд байхгүй ч 0-тэй).
  Map<String, int> get _storeCounts {
    final m = <String, int>{for (final s in _allStores) s.name: 0};
    for (final p in _products) {
      if (p.storeName != null) m[p.storeName!] = (m[p.storeName!] ?? 0) + 1;
    }
    return m;
  }

  Map<String, String?> get _storeLogos => {
        for (final p in _products)
          if (p.storeName != null) p.storeName!: p.storeLogo,
        for (final s in _allStores) s.name: s.logo,
      };

  List<Product> get _filtered {
    var r = _products.toList();
    if (_saleOnly) r = r.where((p) => p.onSale).toList();
    if (_filters.stores.isNotEmpty) r = r.where((p) => _filters.stores.contains(p.storeName)).toList();
    final price = _filters.price;
    if (price != null) r = r.where((p) => p.price >= price.start && p.price <= price.end).toList();
    // Сонгосон эрэмбэ давуу; gold дэлгүүрийн бараа зөвхөн тэнцсэн хэсэгт эхэнд
    // (шинэ, үнэлгээ, хямдралгүй үлдсэн бараа) — web-тэй адил.
    switch (_sort) {
      case SearchSort.newest:
        return goldFirst(r..sort(byNewest), _allStores);
      case SearchSort.priceAsc:
        return r..sort((a, b) => a.price.compareTo(b.price));
      case SearchSort.rating:
        return goldFirst(r, _allStores);
      case SearchSort.discount:
        final onSale = r.where((p) => p.onSale && (p.discountPercent ?? 0) > 0).toList()
          ..sort((a, b) => (b.discountPercent ?? 0).compareTo(a.discountPercent ?? 0));
        final rest = r.where((p) => !onSale.contains(p)).toList();
        return [...onSale, ...goldFirst(rest, _allStores)];
    }
  }

  int get _visibleCount => _page * _pageSize;

  /// Дэлгүүрийн tile: тэр дэлгүүрийн хуудас руу (буцахад энд ирнэ). id нь
  /// мэдэгдэхгүй (эсвэл сонгосныг дахин дарсан) бол энд шүүнэ.
  void _selectStore(String? store) {
    final id = store == null ? null : _allStores.where((s) => s.name == store).firstOrNull?.id;
    if (id != null) return openStore(context, id);
    _search.clear();
    setState(() {
      _filters = SearchFilters(stores: store == null ? {} : {store});
      _saleOnly = false;
      _page = 1;
    });
    _fetch();
  }

  Widget _popularChips() => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            Icon(Icons.trending_up, size: 15, color: Colors.grey.shade600),
            const SizedBox(width: 6),
            Text(tr('Түгээмэл хайлт'), style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Colors.grey.shade600)),
          ]),
          const SizedBox(height: 8),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final term in _popular)
              Material(
                color: Colors.white,
                shape: StadiumBorder(side: BorderSide(color: Colors.grey.shade300)),
                child: InkWell(
                  customBorder: const StadiumBorder(),
                  onTap: () => _searchFor(term),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    child: Text(term, style: const TextStyle(fontSize: 14)),
                  ),
                ),
              ),
          ]),
        ],
      );

  int get _activeFilterCount =>
      _filters.categories.length + _filters.stores.length + (_filters.price != null ? 1 : 0);

  @override
  Widget build(BuildContext context) {
    final categories = context.watch<ShopState>().categories;
    final filtered = _filtered;
    final visible = filtered.take(_visibleCount).toList();
    final hasMore = visible.length < filtered.length;
    final activeCategory = _filters.categories.length == 1 ? Category.findById(categories, _filters.categories.first) : null;
    final title = _search.text.trim().isNotEmpty
        ? '«${_search.text.trim()}»'
        : activeCategory?.name ?? (_saleOnly ? tr('Хямдрал') : tr('Бүх бараа'));
    final pickedStore = _filters.stores.length == 1 ? _filters.stores.first : null;
    final counts = _storeCounts;
    // Дээд түвшний (gold → silver → bronze) дэлгүүр эхэнд, дараа нь бараа ихтэй нь.
    final tierOf = {for (final s in _allStores) s.name: s.tier};
    const rank = {'gold': 0, 'silver': 1, 'bronze': 2};
    final storeNames = counts.keys.toList()
      ..sort((a, b) {
        final r = (rank[tierOf[a]] ?? 3) - (rank[tierOf[b]] ?? 3);
        return r != 0 ? r : counts[b]!.compareTo(counts[a]!);
      });
    final logos = _storeLogos;

    return Scaffold(
      backgroundColor: const Color(0xFFFAFAFB),
      appBar: AppBar(
        titleSpacing: 12,
        title: TextField(
          controller: _search,
          textInputAction: TextInputAction.search,
          onChanged: (_) {
            setState(() {});
            _logTimer?.cancel();
            _debounce?.cancel();
            _debounce = Timer(const Duration(milliseconds: 500), _fetch);
          },
          onSubmitted: (_) => _fetch(),
          decoration: InputDecoration(
            hintText: tr('Бараа хайх'),
            isDense: true,
            prefixIcon: const Icon(Icons.search),
            fillColor: Colors.white,
            enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: const BorderSide(color: brandColor, width: 2)),
            focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: const BorderSide(color: brandColor, width: 2)),
            suffixIcon: _search.text.isEmpty
                ? null
                : IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () {
                      _search.clear();
                      setState(() {});
                      _fetch();
                    },
                  ),
          ),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          _fetchedKey = '';
          await _fetch();
        },
        child: CustomScrollView(controller: _scroll, physics: const AlwaysScrollableScrollPhysics(), slivers: [
          // Юу ч сонгоогүй үед (доод цэсний "Хайх") — web-ийн PopularSearches
          if (_popular.isNotEmpty && _search.text.trim().isEmpty && !_saleOnly && _filters.categories.isEmpty && _filters.stores.isEmpty)
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
              sliver: SliverToBoxAdapter(child: _popularChips()),
            ),
          if (storeNames.isNotEmpty)
            SliverToBoxAdapter(
              // Өндрийг тогтоохгүй — карт агуулгаасаа (үсгийн хэмжээ томорсон ч) өөрөө өндөрсөнө.
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  for (final (i, name) in storeNames.indexed) ...[
                    if (i > 0) const SizedBox(width: 10),
                    _storeTile(name, active: name == pickedStore, logo: logos[name], count: counts[name] ?? 0, tier: tierOf[name]),
                  ],
                ]),
              ),
            ),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 12),
            sliver: SliverToBoxAdapter(
              child: Text.rich(TextSpan(children: [
                TextSpan(text: '$title ', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
                if (!_loading)
                  TextSpan(text: tr('{filtered} бараа олдлоо', {'filtered': filtered.length}), style: TextStyle(fontSize: 15, color: Colors.grey.shade600)),
              ])),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            sliver: SliverToBoxAdapter(
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                // Сонгосон дэлгүүр тусдаа мөрөнд — эрэмбэ, шүүлтүүрийг шахахгүй.
                if (pickedStore != null) ...[
                  Row(children: [
                    StoreAvatar(name: pickedStore, logo: logos[pickedStore], size: 40, radius: 12),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(pickedStore,
                          maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
                    ),
                  ]),
                  const SizedBox(height: 12),
                ],
                Row(children: [
                  const Spacer(),
                  const SizedBox(width: 8),
                  // Нарийн дэлгэц / том фонтод эрэмбэ нь агшиж, "Шүүлтүүр" үргэлж харагдана.
                  Flexible(
                    child: _SortMenu(value: _sort, onChanged: (s) => setState(() {
                          _sort = s;
                          _page = 1;
                        })),
                  ),
                  const SizedBox(width: 8),
                  FilterButton(
                    count: _activeFilterCount,
                    onTap: () => _openFilters(categories, storeNames, logos),
                  ),
                ]),
              ]),
            ),
          ),
          if (_loading)
            const SliverToBoxAdapter(child: Padding(padding: EdgeInsets.symmetric(horizontal: 4), child: LoadingView(kind: SkeletonKind.grid)))
          else if (visible.isEmpty)
            SliverFillRemaining(hasScrollBody: false, child: EmptyView(icon: Icons.search_off, text: tr('Бараа олдсонгүй')))
          else
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              sliver: SliverGrid(
                gridDelegate: productGridDelegate(context),
                delegate: SliverChildBuilderDelegate((_, i) => ProductCard(visible[i]), childCount: visible.length),
              ),
            ),
          if (!_loading && hasMore && _page >= _autoPages)
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(children: [
                  Text(tr('{filtered}-аас {visible} бараа харуулж байна', {'filtered': filtered.length, 'visible': visible.length}), style: TextStyle(color: Colors.grey.shade600)),
                  const SizedBox(height: 8),
                  OutlinedButton(
                    style: OutlinedButton.styleFrom(minimumSize: const Size(192, 44)),
                    onPressed: () => setState(() => _page++),
                    child: Text(tr('Цааш үзэх')),
                  ),
                ]),
              ),
            ),
          const SliverToBoxAdapter(child: SizedBox(height: 32)),
        ]),
      ),
    );
  }

  /// web-ийн StoreTiles: 96px өргөн, 56px лого, доор нь нэр, тоо.
  Widget _storeTile(String name, {required bool active, String? logo, required int count, String? tier}) => Material(
        color: Colors.white,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: active ? brandColor : tierRing[tier] ?? borderColor, width: 2),
        ),
        child: InkWell(
          onTap: () => _selectStore(active ? null : name),
          child: SizedBox(
            width: 96,
            child: Stack(children: [
              // Бүтэн өргөнөөр — эс бөгөөс Column агшиж, зүүн тийш наалдана.
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  StoreAvatar(name: name, logo: logo, size: 56, radius: 12),
                  const SizedBox(height: 6),
                  Text(name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: active ? brandColor : Colors.black87)),
                  Text('$count', style: TextStyle(fontSize: 11, height: 1.2, color: Colors.grey.shade600)),
                ]),
              ),
              TierRibbon(tier ?? 'normal'),
            ]),
          ),
        ),
      );

  Future<void> _openFilters(List<Category> categories, List<String> stores, Map<String, String?> logos) async {
    final result = await showModalBottomSheet<SearchFilters>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      builder: (_) => FilterSheet(
        initial: _filters,
        categories: categories,
        stores: stores,
        logos: logos,
        bounds: _bounds,
      ),
    );
    if (result == null) return;
    final categoriesChanged = result.categories.length != _filters.categories.length || !result.categories.containsAll(_filters.categories);
    setState(() {
      _filters = result;
      _page = 1;
    });
    if (categoriesChanged) _fetch();
  }
}

class _SortMenu extends StatelessWidget {
  final SearchSort value;
  final ValueChanged<SearchSort> onChanged;
  const _SortMenu({required this.value, required this.onChanged});

  @override
  Widget build(BuildContext context) => PopupMenuButton<SearchSort>(
        initialValue: value,
        onSelected: onChanged,
        position: PopupMenuPosition.under,
        itemBuilder: (_) => [for (final s in SearchSort.values) PopupMenuItem(value: s, child: Text(searchSortLabel[s]!))],
        child: Container(
          height: 40,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12), border: Border.all(color: borderColor)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Flexible(
              child: Text(searchSortLabel[value]!, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13.5)),
            ),
            const SizedBox(width: 4),
            Icon(Icons.expand_more, size: 18, color: Colors.grey.shade600),
          ]),
        ),
      );
}

class FilterButton extends StatelessWidget {
  final int count;
  final VoidCallback onTap;
  const FilterButton({super.key, required this.count, required this.onTap});

  @override
  Widget build(BuildContext context) => InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Container(
          height: 40,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12), border: Border.all(color: borderColor)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.tune, size: 18),
            const SizedBox(width: 6),
            Text(tr('Шүүлтүүр'), style: TextStyle(fontSize: 13.5)),
            if (count > 0) ...[
              const SizedBox(width: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                decoration: BoxDecoration(color: brandColor, borderRadius: BorderRadius.circular(10)),
                child: Text('$count', style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold)),
              ),
            ],
          ]),
        ),
      );
}

class FilterSheet extends StatefulWidget {
  final SearchFilters initial;
  final List<Category> categories;
  final List<String> stores;
  final Map<String, String?> logos;
  final RangeValues bounds;
  const FilterSheet({
    super.key,
    required this.initial,
    required this.categories,
    required this.stores,
    required this.logos,
    required this.bounds,
  });
  @override
  State<FilterSheet> createState() => FilterSheetState();
}

class FilterSheetState extends State<FilterSheet> {
  // A picked group holds its whole subtree here, so every row's tick box can
  // read off the set directly; [_compact] folds it back on the way out.
  late SearchFilters _f = widget.initial.copyWith(categories: {
    for (final id in widget.initial.categories)
      ...(Category.findById(widget.categories, id)?.allIds ?? {id}),
  });
  // Groups holding a picked category start open, so one picked on the home
  // page shows ticked instead of hidden in a closed group.
  // A top-level group with any pick, a deeper one only when part of it is
  // picked (a fully ticked one says enough closed).
  late final Set<int> _open = {
    for (final (c, depth) in _groups(widget.categories, 0))
      if (c.allIds.any(_f.categories.contains) && (depth == 0 || !_f.categories.contains(c.id))) c.id,
  };

  static Iterable<(Category, int)> _groups(List<Category> list, int depth) sync* {
    for (final c in list) {
      if (c.children.isEmpty) continue;
      yield (c, depth);
      yield* _groups(c.children, depth + 1);
    }
  }

  /// Ticks or unticks [c] with everything under it, then re-derives each
  /// group: ticked exactly when all of its children are.
  void _toggleCategory(Category c) {
    final next = {..._f.categories};
    final on = !next.contains(c.id);
    on ? next.addAll(c.allIds) : next.removeAll(c.allIds);
    bool fix(Category g) {
      if (g.children.isEmpty) return next.contains(g.id);
      final all = g.children.map(fix).toList().every((x) => x);
      all ? next.add(g.id) : next.remove(g.id);
      return all;
    }

    widget.categories.forEach(fix);
    setState(() => _f = _f.copyWith(categories: next));
  }

  /// Only the top-most ticked ids: a ticked group stands for its subtree.
  Set<int> _compact(Set<int> ids) {
    final out = <int>{};
    void walk(Category c) {
      if (ids.contains(c.id)) {
        out.add(c.id);
      } else {
        c.children.forEach(walk);
      }
    }

    widget.categories.forEach(walk);
    // Ids no longer in the tree are kept as they were.
    final known = {for (final c in widget.categories) ...c.allIds};
    return {...out, ...ids.where((id) => !known.contains(id))};
  }

  /// The admin panel's tick box: empty, ticked, or a dash for part of a group.
  Widget _tickBox(bool all, bool some) => Container(
        width: 20,
        height: 20,
        decoration: BoxDecoration(
          color: all || some ? brandColor : Colors.white,
          border: Border.all(color: all || some ? brandColor : borderColor, width: 2),
          borderRadius: BorderRadius.circular(6),
        ),
        child: all
            ? const Icon(Icons.check, size: 14, color: Colors.white)
            : some
                ? const Icon(Icons.remove, size: 14, color: Colors.white)
                : null,
      );

  void _toggleStore(String s) {
    final next = {..._f.stores};
    next.contains(s) ? next.remove(s) : next.add(s);
    setState(() => _f = _f.copyWith(stores: next));
  }

  Widget _pick(String label, bool picked, VoidCallback onTap, {Widget? leading, bool sub = false}) => InkWell(
        onTap: onTap,
        child: Padding(
          padding: EdgeInsets.symmetric(vertical: sub ? 8 : 11),
          child: Row(children: [
            if (leading != null) ...[leading, const SizedBox(width: 10)],
            Expanded(
              child: Text(label,
                  style: TextStyle(
                      fontSize: sub ? 14 : 15,
                      color: picked ? brandColor : Colors.black87,
                      fontWeight: picked ? FontWeight.w600 : FontWeight.normal)),
            ),
            if (picked) const Icon(Icons.check, size: 18, color: brandColor),
          ]),
        ),
      );

  // Every row has a tick box in front, as in the admin panel: on a group it
  // ticks the whole group, and the arrow on the right opens it.
  Widget _category(Category c, {int depth = 0}) {
    final sub = depth > 0;
    final all = _f.categories.contains(c.id);
    final some = !all && c.allIds.any(_f.categories.contains);
    final parent = c.children.isNotEmpty;
    final open = parent && _open.contains(c.id);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        Expanded(
          child: InkWell(
            onTap: () => setState(() {
              if (parent) _open.add(c.id);
              _toggleCategory(c);
            }),
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: sub ? 8 : 11),
              child: Row(children: [
                _tickBox(all, some),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(c.name,
                      style: TextStyle(
                          fontSize: sub ? 14 : 15,
                          color: all || some ? brandColor : Colors.black87,
                          fontWeight: all || some ? FontWeight.w600 : FontWeight.normal)),
                ),
              ]),
            ),
          ),
        ),
        if (parent)
          IconButton(
            visualDensity: VisualDensity.compact,
            tooltip: open ? tr('Хураах') : tr('Дэлгэх'),
            onPressed: () => setState(() => open ? _open.remove(c.id) : _open.add(c.id)),
            icon: AnimatedRotation(
                turns: open ? 0.5 : 0, duration: const Duration(milliseconds: 150), child: const Icon(Icons.expand_more)),
          ),
      ]),
      if (open)
        Container(
          margin: const EdgeInsets.only(left: 9, bottom: 8),
          padding: const EdgeInsets.only(left: 16),
          decoration: const BoxDecoration(border: Border(left: BorderSide(color: borderColor, width: 2))),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            for (final child in c.children) _category(child, depth: depth + 1),
          ]),
        ),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final b = widget.bounds;
    final price = _f.price ?? b;
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.85,
      maxChildSize: 0.95,
      builder: (context, scroll) => Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 8, 6),
          child: Row(children: [
            Expanded(child: Text(tr('Шүүлтүүр'), style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold))),
            IconButton(tooltip: tr('Хаах'), onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close)),
          ]),
        ),
        const Divider(height: 1),
        Expanded(
          child: ListView(controller: scroll, padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12), children: [
            // Үнийн хязгаар хамгийн дээр (вебийн утасны шүүлтүүртэй адил).
            if (b.end > b.start) ...[
              Text(tr('Үнийн хязгаар'), style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              RangeSlider(
                min: b.start,
                max: b.end,
                values: RangeValues(price.start.clamp(b.start, b.end), price.end.clamp(b.start, b.end)),
                onChanged: (v) => setState(() => _f = _f.copyWith(price: v)),
              ),
              Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                Text(money(price.start)),
                Text(money(price.end)),
              ]),
              const Divider(height: 24),
            ],
            Text(tr('Ангилал'), style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
            InkWell(
              onTap: () => setState(() => _f = _f.copyWith(categories: {})),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 11),
                child: Row(children: [
                  _tickBox(_f.categories.isEmpty, false),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(tr('Бүх бараа'),
                        style: TextStyle(
                            fontSize: 15,
                            color: _f.categories.isEmpty ? brandColor : Colors.black87,
                            fontWeight: _f.categories.isEmpty ? FontWeight.w600 : FontWeight.normal)),
                  ),
                ]),
              ),
            ),
            for (final c in widget.categories) _category(c),
            if (widget.stores.isNotEmpty) ...[
              const Divider(height: 24),
              Text(tr('Дэлгүүрүүд'), style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
              for (final s in widget.stores)
                _pick(s, _f.stores.contains(s), () => _toggleStore(s),
                    leading: StoreAvatar(name: s, logo: widget.logos[s], size: 24, radius: 6)),
            ],
          ]),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
            child: FilledButton(
              style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
              onPressed: () => Navigator.pop(context, _f.copyWith(categories: _compact(_f.categories))),
              child: Text(tr('Илэрц харах')),
            ),
          ),
        ),
      ]),
    );
  }
}
