import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../api/admin_models.dart';
import '../../state/admin_state.dart';
import '../common.dart';
import 'admin_design.dart';
import 'admin_widgets.dart';
import 'product_form_page.dart';
import 'package:uvsshop_app/i18n.dart';

/// Вэб дээр харагдаж буй ч үлдэгдэлгүй бараа (самбарын "Нөөц дууссан" карт).
bool isSoldOut(AdminProduct p) => p.isActive && p.remain <= 0;

/// web-ийн /out-of-stock: нөөц дууссан барааны жагсаалт. Мөр дарахад нөөц нэмэх /
/// вэбээс нуух цонх нээгдэнэ; аль нь ч хийгдвэл бараа жагсаалтаас гарна.
/// Өөрчлөлт хийгдсэн бол pop-д true буцаана (самбар шинэчлэгдэнэ).
class OutOfStockPage extends StatefulWidget {
  const OutOfStockPage({super.key});
  @override
  State<OutOfStockPage> createState() => _OutOfStockPageState();
}

class _OutOfStockPageState extends State<OutOfStockPage> {
  List<AdminProduct>? _rows;
  Object? _error;
  bool _changed = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final all = await context.read<AdminState>().allProducts();
      if (mounted) setState(() => _rows = all.where(isSoldOut).toList());
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _open(AdminProduct p) async {
    final result = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      builder: (_) => _StockSheet(product: p),
    );
    if (!mounted || result == null) return;
    if (result == 'edit') {
      final changed = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => ProductFormPage(productId: p.id)));
      if (changed == true) {
        _changed = true;
        _load();
      }
      return;
    }
    // 'added' / 'hidden'
    _changed = true;
    setState(() => _rows = _rows?.where((r) => r.id != p.id).toList());
  }

  @override
  Widget build(BuildContext context) => PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) Navigator.of(context).pop(_changed);
        },
        child: Scaffold(
          appBar: AppBar(
            title: Text(tr('Нөөц дууссан бараа')),
            actions: [
              if (_rows != null)
                Padding(
                  padding: const EdgeInsets.only(right: 16),
                  child: Center(child: Text('${_rows!.length}', style: TextStyle(fontFamily: mono, color: Colors.grey.shade600))),
                ),
            ],
          ),
          body: RefreshIndicator(
            onRefresh: _load,
            child: ListView(children: [
              if (_rows == null && _error != null)
                Padding(padding: const EdgeInsets.all(16), child: ErrorView(_error!, onRetry: _load))
              else if (_rows == null)
                const LoadingView(count: 6)
              else if (_rows!.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 40),
                  child: EmptyView(
                    icon: Icons.inventory_2_outlined,
                    text: '${tr('Нөөц дууссан бараа алга')}\n${tr('Вэб дээр харагдаж буй бүх барааны нөөц байна.')}',
                  ),
                )
              else
                AdminList(children: [for (final p in _rows!) _row(p)]),
            ]),
          ),
        ),
      );

  Widget _row(AdminProduct p) => InkWell(
        onTap: () => _open(p),
        child: IntrinsicHeight(
          child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            SizedBox(
              width: 80,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 72),
                child: p.images.isEmpty
                    ? Container(color: AdminColors.muted, child: const Icon(Icons.image_outlined, color: AdminColors.mutedForeground))
                    : NetImage(p.image, width: 80),
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 12, 8, 12),
                child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(p.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                  if ((p.storeName ?? '').trim().isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 2),
                      child: Text(p.storeName!,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 12, color: AdminColors.foreground.withValues(alpha: 0.7))),
                    ),
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(mnt(p.price), style: const TextStyle(fontFamily: mono, fontSize: 12, color: AdminColors.mutedForeground)),
                  ),
                ]),
              ),
            ),
            Padding(
              padding: const EdgeInsets.only(right: 16),
              child: Center(child: soldOutBadge()),
            ),
          ]),
        ),
      );
}

/// Улаан "Дууссан" шошго.
Widget soldOutBadge() => Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: AdminColors.destructive.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        tr('Дууссан'),
        style: const TextStyle(fontFamily: mono, fontSize: 12, fontWeight: FontWeight.bold, color: AdminColors.destructive),
      ),
    );

/// Нөөц нэмэх / вэбээс нуух цонх. Pop: 'added', 'hidden', 'edit' эсвэл null.
class _StockSheet extends StatefulWidget {
  final AdminProduct product;
  const _StockSheet({required this.product});
  @override
  State<_StockSheet> createState() => _StockSheetState();
}

class _StockSheetState extends State<_StockSheet> {
  late final _fields = {for (final v in widget.product.variants) v.id: TextEditingController()};
  String? _busy;
  bool _missing = false;

  @override
  void dispose() {
    for (final c in _fields.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _add() async {
    final add = <int, int>{
      for (final e in _fields.entries)
        if ((int.tryParse(e.value.text.trim()) ?? 0) > 0) e.key: int.parse(e.value.text.trim()),
    };
    if (add.isEmpty) return setState(() => _missing = true);
    setState(() => _busy = 'add');
    final ok = await runAction(
      context,
      () => context.read<AdminState>().updateStock(widget.product.id, add: add),
      tr('Нөөц нэмэгдлээ'),
    );
    if (!mounted) return;
    setState(() => _busy = null);
    if (ok) Navigator.pop(context, 'added');
  }

  Future<void> _hide() async {
    final sure = await confirmAction(
      context,
      title: tr('Барааг вэб дээр нуух уу?'),
      description: tr('Бараа вэб дээр харагдахгүй болно. Барааны хуудаснаас "Нийтлэх"-ийг асааж буцаан харуулна.'),
      confirmLabel: tr('Вэб дээр харуулахгүй'),
      danger: true,
    );
    if (!sure || !mounted) return;
    setState(() => _busy = 'hide');
    final ok = await runAction(
      context,
      () => context.read<AdminState>().updateStock(widget.product.id, isActive: false),
      tr('Барааг вэб дээр нууллаа'),
    );
    if (!mounted) return;
    setState(() => _busy = null);
    if (ok) Navigator.pop(context, 'hidden');
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.product;
    final single = p.variants.length == 1;
    const spinner = SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2));
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: SizedBox(
                width: 56,
                height: 56,
                child: p.images.isEmpty
                    ? Container(color: AdminColors.muted, child: const Icon(Icons.image_outlined, color: AdminColors.mutedForeground))
                    : NetImage(p.image, width: 56, height: 56),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(p.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                const SizedBox(height: 2),
                Text(tr('Дууссан'), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AdminColors.destructive)),
              ]),
            ),
          ]),
          const SizedBox(height: 18),
          Text(single ? tr('Нэмэх тоо') : tr('Хувилбар бүрт нэмэх тоогоо оруулна уу.'),
              style: const TextStyle(fontSize: 14, color: AdminColors.mutedForeground)),
          const SizedBox(height: 8),
          for (final v in p.variants)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(children: [
                if (!single) ...[
                  Expanded(child: Text(v.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15))),
                  const SizedBox(width: 12),
                ],
                SizedBox(
                  width: single ? MediaQuery.sizeOf(context).width - 40 : 120,
                  child: TextField(
                    controller: _fields[v.id],
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    textAlign: single ? TextAlign.start : TextAlign.end,
                    onChanged: (_) {
                      if (_missing) setState(() => _missing = false);
                    },
                    decoration: fieldDecoration('').copyWith(labelText: null, hintText: tr('Нэмэх тоо'), isDense: true),
                  ),
                ),
              ]),
            ),
          if (_missing)
            Text(tr('Нэмэх тоо оруулна уу'), style: const TextStyle(fontSize: 13, color: AdminColors.destructive)),
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: _busy != null ? null : _add,
            icon: _busy == 'add' ? spinner : const Icon(Icons.add_box_outlined),
            label: Text(tr('Нөөц нэмэх')),
          ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              foregroundColor: AdminColors.destructive,
              side: BorderSide(color: AdminColors.destructive.withValues(alpha: 0.3)),
            ),
            onPressed: _busy != null ? null : _hide,
            icon: _busy == 'hide' ? spinner : const Icon(Icons.visibility_off_outlined),
            label: Text(tr('Вэб дээр харуулахгүй')),
          ),
          TextButton.icon(
            onPressed: _busy != null ? null : () => Navigator.pop(context, 'edit'),
            icon: const Icon(Icons.edit_outlined, size: 18),
            label: Text(tr('Барааг бүтнээр засах')),
          ),
        ]),
      ),
    );
  }
}
