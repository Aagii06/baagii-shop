import '../config.dart';
import 'api_client.dart';
import 'package:uvsshop_app/i18n.dart';

class AdminUser {
  final int id;
  final String name;
  final String userName;
  final String? phone;
  final String? email;
  final String? logo;
  final String? roleNames;
  final int? storeId;
  final String? storeName;
  AdminUser(this.id, this.name, this.userName, this.email, this.roleNames, this.storeName,
      {this.phone, this.logo, this.storeId});

  /// roleNames-д "admin" байвал админ; бусад нь өөрийн дэлгүүрийн бараатай ажилладаг худалдагч.
  bool get isAdmin => RegExp('admin', caseSensitive: false).hasMatch(roleNames ?? '');

  factory AdminUser.fromJson(Map<String, dynamic> j, {Map<String, dynamic>? store}) {
    final s = (store ?? j['store']) as Map?;
    String? str(dynamic v) => v == null || v.toString().isEmpty ? null : v.toString();
    return AdminUser(
      toInt(j['id']),
      j['name']?.toString() ?? '',
      j['userName']?.toString() ?? '',
      str(j['email']),
      str(j['roleNames']),
      str(s?['name']),
      phone: str(j['phone']),
      logo: str(j['logo']),
      storeId: s?['id'] == null ? null : toInt(s!['id']),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'userName': userName,
        'phone': phone,
        'email': email,
        'logo': logo,
        'roleNames': roleNames,
        'store': storeName == null ? null : {'id': storeId, 'name': storeName},
      };
}

const _orderStatusLabelMn = {
  'pending': 'Хүлээгдэж буй',
  'confirmed': 'Баталгаажсан',
  'delivered': 'Хүргэгдсэн',
  'returned': 'Буцаагдсан',
  'cancelled': 'Цуцлагдсан',
};
/// Shown in the chosen language (i18n.dart).
Map<String, String> get orderStatusLabel => {for (final e in _orderStatusLabelMn.entries) e.key: tr(e.value)};

/// Захиалгыг урагшлуулах ганц үйлдэл.
const nextOrderAction = {
  'pending': ('Баталгаажуулах', 'confirmed'),
  'confirmed': ('Хүргэгдсэн болгох', 'delivered'),
};

class AdminOrderItem {
  final int id;
  final String name;
  final String? imageId;
  final int qty;
  final double price;
  final int returnedQty;
  /// Худалдагчийн дэлгүүрийн нэр; үндсэн дэлгүүрийн бараа бол null.
  final String? storeName;
  AdminOrderItem(this.id, this.name, this.imageId, this.qty, this.price, this.returnedQty, [this.storeName]);
  int get keptQty => qty - returnedQty;
}

class AdminOrder {
  final int id;
  // Хэрэглэгчид харагдах дугаар (UVS-261124-K7M3QX); id нь зөвхөн API-д
  final String orderNumber;
  final String status;
  final String createdAt;
  final String customerName;
  final String phone;
  final String address;
  final List<AdminOrderItem> items;
  final double deliveryFee;
  final Map<String, String> timeline;
  final String? paidAt;
  final bool overdue;

  AdminOrder({
    required this.id,
    required this.orderNumber,
    required this.status,
    required this.createdAt,
    required this.customerName,
    required this.phone,
    required this.address,
    required this.items,
    required this.deliveryFee,
    required this.timeline,
    this.paidAt,
    required this.overdue,
  });

  double get subtotal => items.fold(0, (s, i) => s + i.qty * i.price);
  double get returnedAmount => items.fold(0, (s, i) => s + i.returnedQty * i.price);
  double get total => subtotal - returnedAmount + deliveryFee;
  bool get canReturn => status == 'pending' || status == 'confirmed' || status == 'delivered';

  factory AdminOrder.fromJson(Map<String, dynamic> j) {
    final c = (j['customer'] as Map?) ?? {};
    final t = (j['timeline'] as Map?) ?? {};
    return AdminOrder(
      id: toInt(j['id']),
      orderNumber: j['orderNumber']?.toString() ?? '#${j['id']}',
      status: j['status']?.toString() ?? 'pending',
      createdAt: j['createdAt']?.toString() ?? '',
      customerName: c['name']?.toString() ?? '',
      phone: c['phone']?.toString() ?? '',
      address: c['address']?.toString() ?? '',
      items: ((j['items'] as List?) ?? [])
          .map((i) => AdminOrderItem(toInt(i['id']), i['name']?.toString() ?? '', i['image']?.toString(), toInt(i['qty']),
              toNum(i['price']), toInt(i['returnedQty']), i['storeName']?.toString()))
          .toList(),
      deliveryFee: toNum(j['deliveryFee']),
      timeline: {for (final e in t.entries) if (e.value != null) e.key.toString(): e.value.toString()},
      paidAt: j['paidAt']?.toString(),
      overdue: j['overdue'] == true,
    );
  }
}

class AdminVariant {
  final int id;
  final String name;
  final double price;
  final int remain;
  AdminVariant(this.id, this.name, this.price, this.remain);
}

class AdminProduct {
  final int id;
  final String name;
  final String? storeName;
  final int? categoryId;
  final double price;
  final double mainPrice;
  final List<String> images;
  final String status;
  final List<AdminVariant> variants;
  final int remain;
  final String? createdAt;

  AdminProduct({
    required this.id,
    required this.name,
    this.storeName,
    this.categoryId,
    required this.price,
    required this.mainPrice,
    required this.images,
    required this.status,
    required this.variants,
    required this.remain,
    this.createdAt,
  });

  String? get image => images.isEmpty ? null : fileUrl(images.first, 'thumbnail');
  bool get isActive => status == 'active';

  factory AdminProduct.fromJson(Map<String, dynamic> j) {
    final variants = ((j['variants'] as List?) ?? [])
        .map((v) => AdminVariant(toInt(v['id']), v['name']?.toString() ?? '', toNum(v['price']), toInt(v['remain'])))
        .toList();
    final status = j['statusId']?.toString() ?? (j['isActive'] == false ? 'inactive' : 'active');
    return AdminProduct(
      id: toInt(j['id']),
      name: (j['name'] ?? j['title'] ?? '').toString(),
      storeName: (j['store']?['name'] ?? j['storeName'])?.toString(),
      categoryId: j['categoryId'] == null ? null : toInt(j['categoryId']),
      price: toNum(j['price']),
      mainPrice: toNum(j['mainPrice']),
      images: ((j['images'] as List?) ?? []).map((e) => e.toString()).toList(),
      status: status,
      variants: variants,
      remain: variants.isEmpty ? toInt(j['qty']) : variants.fold(0, (s, v) => s + v.remain),
      createdAt: j['createdAt']?.toString(),
    );
  }
}

class SalesData {
  final String unit;
  final int orders;
  final double revenue;
  final int prevOrders;
  final double prevRevenue;
  final List<(DateTime, double)> series;
  SalesData(this.unit, this.orders, this.revenue, this.prevOrders, this.prevRevenue, this.series);

  factory SalesData.fromJson(Map<String, dynamic> j) => SalesData(
        j['unit']?.toString() ?? 'day',
        toInt(j['orders']),
        toNum(j['revenue']),
        toInt(j['previous']?['orders']),
        toNum(j['previous']?['revenue']),
        ((j['series'] as List?) ?? [])
            .map((p) => (DateTime.tryParse(p['start'].toString())?.toLocal() ?? DateTime.now(), toNum(p['value'])))
            .toList(),
      );
}

/// web-ийн /analytics: Google Analytics 4-ийн хандалт (backend `/analytics?range=`).
class TrafficTotals {
  final int users, newUsers, sessions, views;
  /// Секундээр.
  final double avgDuration;
  TrafficTotals(this.users, this.newUsers, this.sessions, this.views, this.avgDuration);
  factory TrafficTotals.fromJson(Map<String, dynamic>? j) => TrafficTotals(
        toInt(j?['activeUsers']),
        toInt(j?['newUsers']),
        toInt(j?['sessions']),
        toInt(j?['screenPageViews']),
        toNum(j?['averageSessionDuration']),
      );
}

class AnalyticsData {
  final String unit;
  final TrafficTotals current, previous;
  /// Сүүлийн 30 минутад сайт дээр байсан; GA хариулаагүй бол null.
  final int? realtime;
  final List<({DateTime start, int users, int views})> series;
  final List<(String, int)> channels, devices, cities;
  final List<({String path, String title, int views})> pages;
  final List<({String name, int viewed, int addedToCart, int purchased})> items;
  /// Увсаас / бусад газраас (GA-ийн IP-ээр тогтоосон байршил); хуучин backend бол null.
  final ({int uvs, int ub, int ru, int other})? origin;
  AnalyticsData({
    required this.unit,
    required this.current,
    required this.previous,
    required this.realtime,
    required this.series,
    required this.channels,
    required this.devices,
    required this.cities,
    required this.pages,
    required this.items,
    this.origin,
  });

  static List<Map<String, dynamic>> _list(dynamic v) => ((v as List?) ?? []).cast<Map<String, dynamic>>();
  static List<(String, int)> _named(dynamic v) => [for (final r in _list(v)) (r['name'].toString(), toInt(r['value']))];

  factory AnalyticsData.fromJson(Map<String, dynamic> j) => AnalyticsData(
        unit: j['unit']?.toString() ?? 'day',
        current: TrafficTotals.fromJson(j['current'] as Map<String, dynamic>?),
        previous: TrafficTotals.fromJson(j['previous'] as Map<String, dynamic>?),
        realtime: j['realtime'] == null ? null : toInt(j['realtime']),
        series: [
          for (final p in _list(j['series']))
            (
              start: DateTime.tryParse(p['start'].toString())?.toLocal() ?? DateTime.now(),
              users: toInt(p['users']),
              views: toInt(p['views']),
            ),
        ],
        channels: _named(j['channels']),
        devices: _named(j['devices']),
        cities: _named(j['cities']),
        origin: j['origin'] is Map
            ? (
                uvs: toInt((j['origin'] as Map)['uvs']),
                ub: toInt((j['origin'] as Map)['ub']),
                ru: toInt((j['origin'] as Map)['ru']),
                other: toInt((j['origin'] as Map)['other']),
              )
            : null,
        pages: [
          for (final p in _list(j['pages']))
            (path: p['path'].toString(), title: p['title']?.toString() ?? '', views: toInt(p['views'])),
        ],
        items: [
          for (final p in _list(j['items']))
            (
              name: p['name'].toString(),
              viewed: toInt(p['viewed']),
              addedToCart: toInt(p['addedToCart']),
              purchased: toInt(p['purchased']),
            ),
        ],
      );
}

/// Дэлгүүр бүрийн хандалт (backend `/analytics/stores`, өөрийн тоолуур — вэб, апп хоёулаа).
/// ADMIN бүх дэлгүүрийг, борлуулагч зөвхөн өөрийнхийгөө авна.
class StoreVisits {
  final int id;
  final String name;
  final String? logo;
  /// Дэлгүүрийн хуудас эсвэл түүний барааг үзсэн ялгаатай зочин.
  final int visitors, storeViews, productViews;
  /// Өмнөх ижил хугацааны зочин.
  final int previousVisitors;
  StoreVisits({
    required this.id,
    required this.name,
    required this.logo,
    required this.visitors,
    required this.storeViews,
    required this.productViews,
    required this.previousVisitors,
  });

  factory StoreVisits.fromJson(Map<String, dynamic> j) => StoreVisits(
    id: toInt(j['id']),
    name: (j['name'] ?? '').toString(),
    logo: j['logo'] as String?,
    visitors: toInt(j['visitors']),
    storeViews: toInt(j['storeViews']),
    productViews: toInt(j['productViews']),
    previousVisitors: toInt(j['previousVisitors']),
  );
}

/// Хайлтын нэг үг (backend `/analytics/search`, вэб ба апп).
class SearchTerm {
  final String query;
  /// Хайсан ялгаатай зочин, нийт хайсан удаа, сүүлд хайхад олдсон бараа.
  final int searchers, searches, results;
  SearchTerm({required this.query, required this.searchers, required this.searches, required this.results});

  factory SearchTerm.fromJson(Map<String, dynamic> j) => SearchTerm(
    query: (j['query'] ?? '').toString(),
    searchers: toInt(j['searchers']),
    searches: toInt(j['searches']),
    results: toInt(j['results']),
  );
}

/// Хугацааны хайлт: нийт ба өмнөх хугацааны тоо, их хайсан ([top]) ба илэрц олдоогүй ([zero]) үгс.
class SearchStats {
  final int searches, searchers, previousSearches;
  final List<SearchTerm> top, zero;
  SearchStats({
    required this.searches,
    required this.searchers,
    required this.previousSearches,
    required this.top,
    required this.zero,
  });

  factory SearchStats.fromJson(Map<String, dynamic> j) {
    List<SearchTerm> list(Object? v) => [
      for (final r in (v as List?) ?? const []) SearchTerm.fromJson(r as Map<String, dynamic>),
    ];
    final cur = (j['current'] as Map?) ?? const {};
    final prev = (j['previous'] as Map?) ?? const {};
    return SearchStats(
      searches: toInt(cur['searches']),
      searchers: toInt(cur['searchers']),
      previousSearches: toInt(prev['searches']),
      top: list(j['top']),
      zero: list(j['zero']),
    );
  }
}

/// Нэг дэлгүүрийн хандалтын дэлгэрэнгүй (GET /analytics/stores/:id).
class StoreVisitDetail {
  final String range;
  final int storeId;
  final String storeName;
  final String? storeLogo;
  final ({int visitors, int storeViews, int productViews}) current, previous;
  /// Хугацааны өдөр бүр, хуучнаас шинэ рүү.
  final List<({DateTime day, int visitors, int views})> series;
  /// Их үзсэн бараа (зочин ихтэй нь эхэндээ).
  final List<({int id, String name, String? image, int visitors, int views, int ordered})> products;
  StoreVisitDetail({
    required this.range,
    required this.storeId,
    required this.storeName,
    required this.storeLogo,
    required this.current,
    required this.previous,
    required this.series,
    required this.products,
  });

  static ({int visitors, int storeViews, int productViews}) _totals(dynamic j) {
    final m = j is Map ? j : const {};
    return (visitors: toInt(m['visitors']), storeViews: toInt(m['storeViews']), productViews: toInt(m['productViews']));
  }

  factory StoreVisitDetail.fromJson(Map<String, dynamic> j) {
    final store = (j['store'] as Map?) ?? const {};
    return StoreVisitDetail(
      range: (j['range'] ?? '').toString(),
      storeId: toInt(store['id']),
      storeName: (store['name'] ?? '').toString(),
      storeLogo: store['logo'] as String?,
      current: _totals(j['current']),
      previous: _totals(j['previous']),
      series: [
        for (final d in (j['series'] as List? ?? const []))
          (
            day: DateTime.tryParse((d as Map)['day'].toString()) ?? DateTime.now(),
            visitors: toInt(d['visitors']),
            views: toInt(d['views']),
          ),
      ],
      products: [
        for (final p in (j['products'] as List? ?? const []))
          (
            id: toInt((p as Map)['id']),
            name: (p['name'] ?? '').toString(),
            image: p['image'] as String?,
            visitors: toInt(p['visitors']),
            views: toInt(p['views']),
            ordered: toInt(p['ordered']),
          ),
      ],
    );
  }
}
