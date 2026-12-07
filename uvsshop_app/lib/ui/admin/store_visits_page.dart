import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../api/admin_models.dart';
import '../../state/admin_state.dart';
import '../common.dart';
import 'admin_design.dart';
import 'admin_widgets.dart';
import 'dashboard_page.dart';
import 'store_visits_card.dart';
import 'package:uvsshop_app/i18n.dart';

const _rangesMn = {'today': 'Өнөөдөр', 'yesterday': 'Өчигдөр', 'week': '7 хоног', 'month': '30 хоног'};

String _n(int v) => v.toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ',');

/// Өмнөх хугацаатай харьцуулсан "+12.5%"; харьцуулах боломжгүй бол null.
({String text, bool positive})? _delta(num now, num before) {
  if (now == before || before == 0) return null;
  final diff = now - before;
  return (text: '${diff > 0 ? '+' : '−'}${(diff / before * 100).abs().toStringAsFixed(1)}%', positive: diff > 0);
}

PreferredSize _rangeTabs(String value, ValueChanged<String> onChanged) => PreferredSize(
  preferredSize: const Size.fromHeight(62),
  child: ChipTabs<String>(
    value: value,
    onChanged: onChanged,
    options: [for (final e in _rangesMn.entries) (e.key, tr(e.value), null)],
  ),
);

/// web-ийн /store-visits: бүх дэлгүүрийн зочин; дэлгүүр дээр дарвал дэлгэрэнгүй.
class StoreVisitsPage extends StatefulWidget {
  final String initialRange;
  const StoreVisitsPage({super.key, this.initialRange = 'today'});
  @override
  State<StoreVisitsPage> createState() => _StoreVisitsPageState();
}

class _StoreVisitsPageState extends State<StoreVisitsPage> {
  late String _range = widget.initialRange;
  int _tick = 0;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(tr('Дэлгүүрийн хандалт')),
        bottom: _rangeTabs(_range, (v) => setState(() => _range = v)),
      ),
      body: RefreshIndicator(
        onRefresh: () async => setState(() => _tick++),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
          children: [
            StoreVisitsCard(key: ValueKey(_tick), range: _range, all: true),
            const SizedBox(height: 12),
            Text(
              tr('Нэг хүн нэг өдөр хэд ч орсон 1 зочин. Үзэлт нь дэлгүүр, барааг нээсэн тоо.'),
              style: const TextStyle(fontSize: 12, color: AdminColors.mutedForeground),
            ),
          ],
        ),
      ),
    );
  }
}

/// web-ийн /store-visits/detail: нэг дэлгүүрийн зочин, үзэлт, өдөр бүрийн явц, их үзсэн бараа.
class StoreVisitDetailPage extends StatefulWidget {
  final int storeId;
  final String storeName;
  final String initialRange;

  /// Худалдагчийн "Хандалт" таб болж нээгдсэн бол (буцах товчгүй).
  final bool asTab;
  const StoreVisitDetailPage({
    super.key,
    required this.storeId,
    required this.storeName,
    this.initialRange = 'today',
    this.asTab = false,
  });
  @override
  State<StoreVisitDetailPage> createState() => _StoreVisitDetailPageState();
}

class _StoreVisitDetailPageState extends State<StoreVisitDetailPage> {
  late String _range = widget.initialRange;
  StoreVisitDetail? _data;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final range = _range;
    setState(() {
      _data = null;
      _error = null;
    });
    try {
      final d = await context.read<AdminState>().storeVisitDetail(widget.storeId, range);
      if (mounted && range == _range) setState(() => _data = d);
    } catch (e) {
      if (mounted && range == _range) setState(() => _error = e);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: !widget.asTab,
        title: Text(_data?.storeName ?? widget.storeName),
        bottom: _rangeTabs(_range, (v) {
          _range = v;
          _load();
        }),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 16, 16, 24), children: _body()),
      ),
    );
  }

  List<Widget> _body() {
    if (_data == null && _error != null) return [ErrorView(_error!, onRetry: _load)];
    final d = _data;
    if (d == null) {
      return const [
        Pulse(
          child: Column(
            children: [
              Bone(height: 120, radius: 16),
              SizedBox(height: 12),
              Row(
                children: [
                  Expanded(child: Bone(height: 120, radius: 16)),
                  SizedBox(width: 12),
                  Expanded(child: Bone(height: 120, radius: 16)),
                ],
              ),
              SizedBox(height: 12),
              Bone(height: 200, radius: 16),
            ],
          ),
        ),
      ];
    }
    final c = d.current, p = d.previous;
    return [
      StatTile(
        tone: TileTone.brand,
        icon: Icons.people_outline,
        label: tr('Зочин'),
        value: _n(c.visitors),
        delta: _delta(c.visitors, p.visitors),
        footer: Text(
          tr('Өмнөх хугацаанд {n}', {'n': _n(p.visitors)}),
          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
        ),
      ),
      const SizedBox(height: 12),
      IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: StatTile(
                tone: TileTone.blue,
                icon: Icons.storefront_outlined,
                label: tr('Дэлгүүр үзэлт'),
                value: _n(c.storeViews),
                delta: _delta(c.storeViews, p.storeViews),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: StatTile(
                tone: TileTone.mint,
                icon: Icons.inventory_2_outlined,
                label: tr('Бараа үзэлт'),
                value: _n(c.productViews),
                delta: _delta(c.productViews, p.productViews),
              ),
            ),
          ],
        ),
      ),
      if (d.series.length > 1) ...[const SizedBox(height: 12), _DailyChart(d.series)],
      const SizedBox(height: 12),
      _ProductsCard(d.products),
    ];
  }
}

class _DailyChart extends StatelessWidget {
  final List<({DateTime day, int visitors, int views})> series;
  const _DailyChart(this.series);

  static const _weekdaysMn = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'];

  String _label(DateTime d) {
    String two(int n) => n.toString().padLeft(2, '0');
    if (series.length <= 7) return tr(_weekdaysMn[d.weekday - 1]);
    return '${two(d.month)}-${two(d.day)}';
  }

  @override
  Widget build(BuildContext context) {
    final s = series;
    final every = s.length <= 7 ? 1 : 7;
    final max = s.fold<int>(1, (m, p) => p.visitors > m ? p.visitors : m);
    final gap = s.length > 14 ? 3.0 : 6.0;
    return AdminCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(tr('Өдөр бүрийн зочин'), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
              ),
              Text(
                tr('өдрөөр'),
                style: const TextStyle(fontFamily: mono, fontSize: 12, color: AdminColors.mutedForeground),
              ),
            ],
          ),
          const SizedBox(height: 20),
          SizedBox(
            height: 112,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                for (var i = 0; i < s.length; i++) ...[
                  if (i > 0) SizedBox(width: gap),
                  Expanded(
                    child: Tooltip(
                      message:
                          '${_label(s[i].day)}: ${tr('{n} зочин', {'n': _n(s[i].visitors)})}, '
                          '${tr('{n} үзэлт', {'n': _n(s[i].views)})}',
                      child: FractionallySizedBox(
                        heightFactor: (s[i].visitors / max).clamp(0.04, 1.0),
                        child: Container(
                          decoration: BoxDecoration(
                            color: i == s.length - 1
                                ? AdminColors.primary
                                : AdminColors.primary.withValues(alpha: 0.25),
                            borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              for (var i = 0; i < s.length; i++) ...[
                if (i > 0) SizedBox(width: gap),
                Expanded(
                  child: SizedBox(
                    height: 14,
                    child: OverflowBox(
                      alignment: Alignment.centerLeft,
                      maxWidth: 60,
                      maxHeight: 14,
                      child: Text(
                        i % every == 0 ? _label(s[i].day) : '',
                        softWrap: false,
                        style: const TextStyle(fontFamily: mono, fontSize: 11, color: AdminColors.mutedForeground),
                      ),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}

class _ProductsCard extends StatelessWidget {
  final List<({int id, String name, String? image, int visitors, int views, int ordered})> products;
  const _ProductsCard(this.products);

  @override
  Widget build(BuildContext context) {
    final max = products.fold<int>(1, (m, p) => p.visitors > m ? p.visitors : m);
    return AdminCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            decoration: const BoxDecoration(
              border: Border(bottom: BorderSide(color: AdminColors.border)),
            ),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            child: Row(
              children: [
                Expanded(
                  child: Text(tr('Их үзсэн бараа'), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
                ),
                Text(tr('зочин'), style: const TextStyle(fontSize: 12, color: AdminColors.mutedForeground)),
              ],
            ),
          ),
          if (products.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
              child: Text(
                tr('Энэ хугацаанд бараа үзсэн хүн алга'),
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 14, color: AdminColors.mutedForeground),
              ),
            )
          else
            for (final (i, p) in products.indexed) ...[
              if (i > 0) const Divider(height: 1, color: AdminColors.border),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                child: Column(
                  children: [
                    Row(
                      children: [
                        ImageBox(fileId: p.image, size: 44),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                p.name,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                              ),
                              Text(
                                [
                                  tr('{n} үзэлт', {'n': _n(p.views)}),
                                  if (p.ordered > 0) tr('{n} ш захиалсан', {'n': _n(p.ordered)}),
                                ].join(' · '),
                                style: const TextStyle(fontSize: 12, color: AdminColors.mutedForeground),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 12),
                        Text(
                          _n(p.visitors),
                          style: const TextStyle(fontFamily: mono, fontSize: 14, fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                    if (products.length > 1) ...[
                      const SizedBox(height: 8),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(99),
                        child: LinearProgressIndicator(
                          value: p.visitors / max,
                          minHeight: 6,
                          backgroundColor: AdminColors.muted,
                          valueColor: AlwaysStoppedAnimation(AdminColors.primary.withValues(alpha: 0.6)),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
        ],
      ),
    );
  }
}
