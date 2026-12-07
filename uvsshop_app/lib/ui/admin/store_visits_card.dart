import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../api/admin_models.dart';
import '../../state/admin_state.dart';
import '../common.dart';
import 'admin_design.dart';
import 'admin_widgets.dart';
import 'store_visits_page.dart';
import 'package:uvsshop_app/i18n.dart';

/// web admin-ийн StoreVisitsCard: хугацаанд дэлгүүр бүрийн зочин
/// (дэлгүүрийн хуудас + түүний бараа, вэб ба апп). ADMIN бүгдийг, борлуулагч өөрийнхийгөө.
/// Эхний хэдийг харуулж, "Дэлгэрэнгүй" нь StoreVisitsPage-ийг нээнэ; [all] бол бүгдийг.
/// Мөр дээр дарвал тэр дэлгүүрийн StoreVisitDetailPage.
class StoreVisitsCard extends StatefulWidget {
  final String range;
  final bool all;
  const StoreVisitsCard({super.key, required this.range, this.all = false});

  @override
  State<StoreVisitsCard> createState() => _StoreVisitsCardState();
}

class _StoreVisitsCardState extends State<StoreVisitsCard> {
  static const _collapsed = 5;
  List<StoreVisits>? _rows;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(StoreVisitsCard old) {
    super.didUpdateWidget(old);
    if (old.range != widget.range) _load();
  }

  Future<void> _load() async {
    final range = widget.range;
    setState(() {
      _rows = null;
      _failed = false;
    });
    try {
      final rows = await context.read<AdminState>().storeVisits(range);
      if (mounted && range == widget.range) setState(() => _rows = rows);
    } catch (_) {
      if (mounted && range == widget.range) setState(() => _failed = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    // Хандалт нь нэмэлт мэдээлэл — самбар дээр алдаа гарвал картыг нууна.
    if (_failed && !widget.all) return const SizedBox.shrink();
    final rows = _rows;
    final top = rows == null || rows.isEmpty
        ? 1
        : rows.map((r) => r.visitors).reduce((a, b) => a > b ? a : b);
    final visible = rows == null
        ? const <StoreVisits>[]
        : (widget.all ? rows : rows.take(_collapsed).toList());

    return Padding(
      padding: EdgeInsets.only(top: widget.all ? 0 : 12),
      child: AdminCard(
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
                    child: Text(
                      tr('Дэлгүүрийн хандалт'),
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                  Text(
                    tr('зочин'),
                    style: const TextStyle(
                      fontSize: 12,
                      color: AdminColors.mutedForeground,
                    ),
                  ),
                ],
              ),
            ),
            if (_failed)
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 24,
                ),
                child: Text(
                  tr('Алдаа гарлаа'),
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 14,
                    color: AdminColors.mutedForeground,
                  ),
                ),
              )
            else if (rows == null)
              const Padding(
                padding: EdgeInsets.all(16),
                child: Pulse(
                  child: Column(
                    children: [
                      Bone(),
                      SizedBox(height: 14),
                      Bone(),
                      SizedBox(height: 14),
                      Bone(),
                    ],
                  ),
                ),
              )
            else if (rows.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 24,
                ),
                child: Text(
                  tr('Энэ хугацаанд хандалт алга'),
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 14,
                    color: AdminColors.mutedForeground,
                  ),
                ),
              )
            else ...[
              for (final (i, r) in visible.indexed) ...[
                if (i > 0) const Divider(height: 1, color: AdminColors.border),
                _row(r, top, showBar: rows.length > 1),
              ],
              if (!widget.all)
                InkWell(
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) =>
                          StoreVisitsPage(initialRange: widget.range),
                    ),
                  ),
                  child: Container(
                    decoration: const BoxDecoration(
                      border: Border(
                        top: BorderSide(color: AdminColors.border),
                      ),
                    ),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    alignment: Alignment.center,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          rows.length > _collapsed
                              ? tr('Бусад {n} дэлгүүр', {
                                  'n': rows.length - _collapsed,
                                })
                              : tr('Дэлгэрэнгүй харах'),
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: AdminColors.primaryInk,
                          ),
                        ),
                        const SizedBox(width: 4),
                        Icon(
                          Icons.chevron_right,
                          size: 18,
                          color: AdminColors.primaryInk,
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _row(StoreVisits r, int top, {required bool showBar}) {
    final diff = r.visitors - r.previousVisitors;
    return InkWell(
      onTap: () => Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => StoreVisitDetailPage(
            storeId: r.id,
            storeName: r.name,
            initialRange: widget.range,
          ),
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        child: Column(
          children: [
            Row(
              children: [
                StoreLogoBox(
                  fileId: r.logo,
                  name: r.name,
                  size: 36,
                  radius: 18,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        r.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      Text(
                        tr('Дэлгүүр {store} · Бараа {product} үзэлт', {
                          'store': r.storeViews,
                          'product': r.productViews,
                        }),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12,
                          color: AdminColors.mutedForeground,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      '${r.visitors}',
                      style: const TextStyle(
                        fontFamily: mono,
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    if (diff != 0)
                      Text(
                        '${diff > 0 ? '+' : '−'}${diff.abs()}',
                        style: TextStyle(
                          fontFamily: mono,
                          fontSize: 11,
                          color: diff > 0
                              ? AdminColors.success
                              : AdminColors.destructive,
                        ),
                      ),
                  ],
                ),
                const SizedBox(width: 6),
                const Icon(
                  Icons.chevron_right,
                  size: 18,
                  color: AdminColors.mutedForeground,
                ),
              ],
            ),
            if (showBar) ...[
              const SizedBox(height: 8),
              ClipRRect(
                borderRadius: BorderRadius.circular(99),
                child: LinearProgressIndicator(
                  value: r.visitors / top,
                  minHeight: 6,
                  backgroundColor: AdminColors.muted,
                  valueColor: AlwaysStoppedAnimation(
                    AdminColors.primary.withValues(alpha: 0.6),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
