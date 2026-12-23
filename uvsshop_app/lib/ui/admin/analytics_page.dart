import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../api/admin_models.dart';
import '../../state/admin_state.dart';
import '../common.dart';
import 'admin_design.dart';
import 'admin_widgets.dart';
import 'dashboard_page.dart';
import 'search_terms_card.dart';
import 'store_visits_card.dart';
import 'package:uvsshop_app/i18n.dart';

const _rangesMn = {'today': 'Өнөөдөр', 'yesterday': 'Өчигдөр', 'week': '7 хоног', 'month': '30 хоног'};

/// GA-ийн нэрс ("Organic Search", "mobile") — мэдэх бол монголоор.
const _channelsMn = {
  'Direct': 'Шууд хаягаар',
  'Organic Search': 'Google хайлт',
  'Organic Social': 'Сошиал (Facebook г.м.)',
  'Paid Social': 'Сошиал зар',
  'Paid Search': 'Хайлтын зар',
  'Referral': 'Өөр сайтаас',
  'Email': 'И-мэйл',
  'Unassigned': 'Тодорхойгүй',
};
const _devicesMn = {'mobile': 'Утас', 'desktop': 'Компьютер', 'tablet': 'Таблет'};

/// 12345 → "12,345"
String _n(int v) => v.toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ',');

/// "2:05" (минут:секунд)
String _duration(double seconds) {
  final s = seconds.round();
  return '${s ~/ 60}:${(s % 60).toString().padLeft(2, '0')}';
}

({String text, bool positive})? _delta(num now, num before) {
  if (now == before || before == 0) return null;
  final diff = now - before;
  return (text: '${diff > 0 ? '+' : '−'}${(diff / before * 100).abs().toStringAsFixed(1)}%', positive: diff > 0);
}

/// web-ийн /analytics: вэбийн зочид, хуудас үзэлт (Google Analytics 4).
class AnalyticsPage extends StatefulWidget {
  const AnalyticsPage({super.key});
  @override
  State<AnalyticsPage> createState() => _AnalyticsPageState();
}

class _AnalyticsPageState extends State<AnalyticsPage> {
  String _range = 'today';
  AnalyticsData? _data;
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
      final d = await context.read<AdminState>().analytics(range);
      if (mounted && range == _range) setState(() => _data = d);
    } catch (e) {
      if (mounted && range == _range) setState(() => _error = e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final rt = _data?.realtime;
    return Scaffold(
      appBar: AppBar(
        title: Text(tr('Хандалт')),
        actions: [
          if (rt != null)
            Padding(
              padding: const EdgeInsets.only(right: 12),
              child: Center(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: AdminColors.success.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    Container(
                      width: 8,
                      height: 8,
                      decoration: const BoxDecoration(color: AdminColors.success, shape: BoxShape.circle),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      tr('Одоо {n}', {'n': _n(rt)}),
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AdminColors.success),
                    ),
                  ]),
                ),
              ),
            ),
        ],
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(62),
          child: ChipTabs<String>(
            value: _range,
            onChanged: (v) {
              _range = v;
              _load();
            },
            options: [for (final e in _rangesMn.entries) (e.key, tr(e.value), null)],
          ),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
          children: _body(),
        ),
      ),
    );
  }

  List<Widget> _body() {
    if (_data == null && _error != null) return [ErrorView(_error!, onRetry: _load)];
    final d = _data;
    if (d == null) {
      return const [
        Pulse(
          child: Column(children: [
            Row(children: [
              Expanded(child: Bone(height: 120, radius: 16)),
              SizedBox(width: 12),
              Expanded(child: Bone(height: 120, radius: 16)),
            ]),
            SizedBox(height: 12),
            Row(children: [
              Expanded(child: Bone(height: 120, radius: 16)),
              SizedBox(width: 12),
              Expanded(child: Bone(height: 120, radius: 16)),
            ]),
            SizedBox(height: 12),
            Bone(height: 200, radius: 16),
          ]),
        ),
      ];
    }
    if (d.current.users == 0 && d.previous.users == 0) {
      return [
        const SizedBox(height: 40),
        EmptyView(
          icon: Icons.group_outlined,
          text: '${tr('Энэ хугацаанд зочин алга')}\n${tr('Google Analytics мэдээллийг 24-48 цагийн дотор бүрэн харуулдаг')}',
        ),
      ];
    }
    final c = d.current, p = d.previous;
    Widget row(Widget a, Widget b) => IntrinsicHeight(
          child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Expanded(child: a),
            const SizedBox(width: 12),
            Expanded(child: b),
          ]),
        );
    String named(Map<String, String> mn, String name) => mn[name] == null ? name : tr(mn[name]!);

    return [
      row(
        StatTile(
          tone: TileTone.brand,
          icon: Icons.group_outlined,
          label: tr('Нийт зочин'),
          value: _n(c.users),
          delta: _delta(c.users, p.users),
          footer: Text(
            tr('Өмнө нь орж байсан {n}', {'n': _n(c.users - c.newUsers < 0 ? 0 : c.users - c.newUsers)}),
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
          ),
        ),
        StatTile(
          tone: TileTone.blue,
          icon: Icons.visibility_outlined,
          label: tr('Хуудас үзэлт'),
          value: _n(c.views),
          delta: _delta(c.views, p.views),
        ),
      ),
      const SizedBox(height: 12),
      row(
        StatTile(
          tone: TileTone.mint,
          icon: Icons.ads_click,
          label: tr('Зочилсон удаа'),
          value: _n(c.sessions),
          delta: _delta(c.sessions, p.sessions),
          footer: Text(
            tr('Дундаж {d} мин', {'d': _duration(c.avgDuration)}),
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
          ),
        ),
        StatTile(
          tone: TileTone.peach,
          icon: Icons.person_add_alt,
          label: tr('Анх удаа орсон'),
          value: _n(c.newUsers),
          delta: _delta(c.newUsers, p.newUsers),
          footer: c.users > 0
              ? Text(
                  tr('Нийт зочны {p}%', {'p': '${((c.newUsers > c.users ? c.users : c.newUsers) * 100 / c.users).round()}'}),
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                )
              : null,
        ),
      ),
      const SizedBox(height: 12),
      _TrafficChart(d),
      const SizedBox(height: 12),
      if (d.origin case final o?) ...[
        _RankCard(
          title: tr('Хаанаас (байршил)'),
          unit: tr('хэрэглэгч'),
          rows: [
            (label: tr('Увс аймаг'), sub: null, value: o.uvs, extra: null),
            (label: tr('Улаанбаатар'), sub: null, value: o.ub, extra: null),
            (label: tr('Орос'), sub: null, value: o.ru, extra: null),
            (label: tr('Бусад газар'), sub: null, value: o.other, extra: null),
          ],
        ),
        const SizedBox(height: 12),
      ],
      _RankCard(
        title: tr('Хаанаас орж ирсэн'),
        unit: tr('зочилсон удаа'),
        rows: [for (final (name, v) in d.channels) (label: named(_channelsMn, name), sub: null, value: v, extra: null)],
      ),
      const SizedBox(height: 12),
      _RankCard(
        title: tr('Их үзсэн бараа'),
        unit: tr('үзсэн'),
        rows: [
          for (final it in d.items)
            (
              label: it.name,
              sub: null,
              value: it.viewed,
              extra: tr('Сагсанд {cart} · Авсан {bought}', {'cart': _n(it.addedToCart), 'bought': _n(it.purchased)}),
            ),
        ],
      ),
      const SizedBox(height: 12),
      StoreVisitsCard(key: ValueKey(d), range: _range),
      const SizedBox(height: 12),
      SearchTermsCard(key: ValueKey(('search', d)), range: _range),
      const SizedBox(height: 12),
      _RankCard(
        title: tr('Төхөөрөмж'),
        unit: tr('хэрэглэгч'),
        rows: [for (final (name, v) in d.devices) (label: named(_devicesMn, name), sub: null, value: v, extra: null)],
      ),
    ];
  }
}

class _TrafficChart extends StatelessWidget {
  final AnalyticsData data;
  const _TrafficChart(this.data);

  static const _weekdaysMn = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'];

  String _label(DateTime d) {
    String two(int n) => n.toString().padLeft(2, '0');
    if (data.unit == 'hour') return '${two(d.hour)}:00';
    if (data.series.length <= 7) return tr(_weekdaysMn[d.weekday - 1]);
    return '${two(d.month)}-${two(d.day)}';
  }

  @override
  Widget build(BuildContext context) {
    final s = data.series;
    final hourly = data.unit == 'hour';
    final every = hourly ? 6 : (s.length <= 7 ? 1 : 7);
    final max = s.fold<int>(1, (m, p) => p.users > m ? p.users : m);
    final gap = s.length > 14 ? 3.0 : 6.0;
    return AdminCard(
      padding: const EdgeInsets.all(16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text(tr('Хэрэглэгчийн явц'), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold))),
          Text(
            hourly ? tr('цагаар') : tr('өдрөөр'),
            style: const TextStyle(fontFamily: mono, fontSize: 12, color: AdminColors.mutedForeground),
          ),
        ]),
        const SizedBox(height: 20),
        SizedBox(
          height: 112,
          child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
            for (var i = 0; i < s.length; i++) ...[
              if (i > 0) SizedBox(width: gap),
              Expanded(
                child: Tooltip(
                  message: '${_label(s[i].start)}: ${tr('{n} хэрэглэгч', {'n': _n(s[i].users)})}, '
                      '${tr('{n} үзэлт', {'n': _n(s[i].views)})}',
                  child: FractionallySizedBox(
                    heightFactor: (s[i].users / max).clamp(0.04, 1.0),
                    child: Container(
                      decoration: BoxDecoration(
                        color: i == s.length - 1 ? AdminColors.primary : AdminColors.primary.withValues(alpha: 0.25),
                        borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ]),
        ),
        const SizedBox(height: 8),
        Row(children: [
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
                    i % every == 0 ? _label(s[i].start) : '',
                    softWrap: false,
                    style: const TextStyle(fontFamily: mono, fontSize: 11, color: AdminColors.mutedForeground),
                  ),
                ),
              ),
            ),
          ],
        ]),
      ]),
    );
  }
}

/// Эрэмбэлсэн жагсаалт; мөр бүрийн доорх зураас нь эхнийхтэй харьцуулсан хэмжээ.
class _RankCard extends StatelessWidget {
  final String title;
  final String unit;
  final List<({String label, String? sub, int value, String? extra})> rows;
  const _RankCard({required this.title, required this.unit, required this.rows});

  @override
  Widget build(BuildContext context) {
    final max = rows.fold<int>(1, (m, r) => r.value > m ? r.value : m);
    return AdminCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Container(
          decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: AdminColors.border))),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: Row(children: [
            Expanded(child: Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold))),
            Text(unit, style: const TextStyle(fontSize: 12, color: AdminColors.mutedForeground)),
          ]),
        ),
        if (rows.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
            child: Text(
              tr('Мэдээлэл алга'),
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 14, color: AdminColors.mutedForeground),
            ),
          )
        else
          for (final (i, r) in rows.indexed) ...[
            if (i > 0) const Divider(height: 1, color: AdminColors.border),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(r.label, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15)),
                      if (r.sub != null && r.sub != r.label)
                        Text(
                          r.sub!,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontFamily: mono, fontSize: 12, color: AdminColors.mutedForeground),
                        ),
                    ]),
                  ),
                  const SizedBox(width: 12),
                  Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                    Text(_n(r.value), style: const TextStyle(fontFamily: mono, fontSize: 14, fontWeight: FontWeight.bold)),
                    if (r.extra != null)
                      Text(r.extra!, style: const TextStyle(fontSize: 11, color: AdminColors.mutedForeground)),
                  ]),
                ]),
                const SizedBox(height: 8),
                ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                    value: r.value / max,
                    minHeight: 6,
                    backgroundColor: AdminColors.border,
                    color: AdminColors.primary.withValues(alpha: 0.6),
                  ),
                ),
              ]),
            ),
          ],
      ]),
    );
  }
}
