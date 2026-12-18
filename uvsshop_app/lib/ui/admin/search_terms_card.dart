import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../api/admin_models.dart';
import '../../state/admin_state.dart';
import '../common.dart';
import 'admin_design.dart';
import 'package:uvsshop_app/i18n.dart';

/// web admin-ийн SearchTermsCard: хугацаанд вэб/апп-аар хайсан үгс —
/// "Их хайсан" (бараа олдсон) ба "Илэрц олдоогүй" (дэлгүүрт байхгүй, хүмүүс хайсан бараа).
class SearchTermsCard extends StatefulWidget {
  final String range;
  const SearchTermsCard({super.key, required this.range});

  @override
  State<SearchTermsCard> createState() => _SearchTermsCardState();
}

class _SearchTermsCardState extends State<SearchTermsCard> {
  static const _collapsed = 10;
  SearchStats? _data;
  bool _failed = false;
  bool _zero = false;
  bool _expanded = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(SearchTermsCard old) {
    super.didUpdateWidget(old);
    if (old.range != widget.range) _load();
  }

  Future<void> _load() async {
    final range = widget.range;
    setState(() {
      _data = null;
      _failed = false;
    });
    try {
      final data = await context.read<AdminState>().searchStats(range);
      if (mounted && range == widget.range) setState(() => _data = data);
    } catch (_) {
      if (mounted && range == widget.range) setState(() => _failed = true);
    }
  }

  static const _muted = TextStyle(
    fontSize: 12,
    color: AdminColors.mutedForeground,
  );

  @override
  Widget build(BuildContext context) {
    if (_failed) return const SizedBox.shrink();
    final d = _data;
    final rows = d == null ? const <SearchTerm>[] : (_zero ? d.zero : d.top);
    final visible = _expanded ? rows : rows.take(_collapsed).toList();
    final top = rows.isEmpty
        ? 1
        : rows.map((r) => r.searchers).reduce((a, b) => a > b ? a : b);
    final diff = d == null ? 0 : d.searches - d.previousSearches;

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
                  child: Text(
                    tr('Хайлт'),
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                if (d != null) ...[
                  Text(
                    tr('{searches} хайлт · {people} хүн', {
                      'searches': d.searches,
                      'people': d.searchers,
                    }),
                    style: _muted,
                  ),
                  if (diff != 0) ...[
                    const SizedBox(width: 6),
                    Text(
                      '${diff > 0 ? '+' : '−'}${diff.abs()}',
                      style: TextStyle(
                        fontFamily: mono,
                        fontSize: 12,
                        color: diff > 0
                            ? AdminColors.success
                            : AdminColors.destructive,
                      ),
                    ),
                  ],
                ],
              ],
            ),
          ),
          Container(
            decoration: const BoxDecoration(
              border: Border(bottom: BorderSide(color: AdminColors.border)),
            ),
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: PillTabs<bool>(
              value: _zero,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              onChanged: (v) => setState(() {
                _zero = v;
                _expanded = false;
              }),
              options: [
                PillOption(false, tr('Их хайсан'), count: d?.top.length),
                PillOption(
                  true,
                  tr('Илэрц олдоогүй'),
                  count: d?.zero.length,
                  badgeColor: AdminColors.destructive,
                ),
              ],
            ),
          ),
          if (d == null)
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
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
              child: Text(
                _zero
                    ? tr('Хайсан бүх үгэнд бараа олдсон байна')
                    : tr('Энэ хугацаанд хайлт алга'),
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 14,
                  color: AdminColors.mutedForeground,
                ),
              ),
            )
          else ...[
            if (_zero)
              Container(
                color: AdminColors.muted.withValues(alpha: 0.4),
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 10,
                ),
                child: Text(
                  tr(
                    'Эдгээр үгээр хайхад нэг ч бараа олдоогүй. Ийм бараа нэмэх эсвэл барааны нэрийг тохируулж болно.',
                  ),
                  style: _muted,
                ),
              ),
            for (final (i, r) in visible.indexed) ...[
              if (i > 0 || _zero)
                const Divider(height: 1, color: AdminColors.border),
              _row(i, r, top, showBar: rows.length > 1),
            ],
            if (rows.length > _collapsed)
              InkWell(
                onTap: () => setState(() => _expanded = !_expanded),
                child: Container(
                  decoration: const BoxDecoration(
                    border: Border(top: BorderSide(color: AdminColors.border)),
                  ),
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  alignment: Alignment.center,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        _expanded
                            ? tr('Хураах')
                            : tr('Бусад {n} үг', {
                                'n': rows.length - _collapsed,
                              }),
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: AdminColors.primaryInk,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Icon(
                        _expanded ? Icons.expand_less : Icons.expand_more,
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
    );
  }

  Widget _row(int i, SearchTerm r, int top, {required bool showBar}) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 22,
          child: Text(
            '${i + 1}',
            textAlign: TextAlign.right,
            style: const TextStyle(
              fontFamily: mono,
              fontSize: 12,
              color: AdminColors.mutedForeground,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          r.query,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 15),
                        ),
                        Text(
                          r.results > 0
                              ? tr('{n} бараа олдсон', {'n': r.results})
                              : tr('Бараа олдоогүй'),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 12,
                            color: r.results > 0
                                ? AdminColors.mutedForeground
                                : AdminColors.destructive,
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
                        tr('{n} хүн', {'n': r.searchers}),
                        style: const TextStyle(
                          fontFamily: mono,
                          fontSize: 14,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      if (r.searches > r.searchers)
                        Text(
                          tr('{n} удаа', {'n': r.searches}),
                          style: const TextStyle(
                            fontSize: 11,
                            color: AdminColors.mutedForeground,
                          ),
                        ),
                    ],
                  ),
                ],
              ),
              if (showBar) ...[
                const SizedBox(height: 8),
                ClipRRect(
                  borderRadius: BorderRadius.circular(99),
                  child: LinearProgressIndicator(
                    value: r.searchers / top,
                    minHeight: 6,
                    backgroundColor: AdminColors.muted,
                    valueColor: AlwaysStoppedAnimation(
                      (_zero ? AdminColors.destructive : AdminColors.primary)
                          .withValues(alpha: 0.55),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    ),
  );
}
