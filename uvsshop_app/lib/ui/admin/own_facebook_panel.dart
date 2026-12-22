import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../state/admin_state.dart';
import '../common.dart';
import 'admin_widgets.dart';
import 'package:uvsshop_app/i18n.dart';

final _facebookHosts = RegExp(r'^(?:[a-z0-9-]+\.)?(?:facebook\.com|fb\.com|fb\.me)$', caseSensitive: false);

/// backend-ийн cleanFacebook-тэй ижил: хоосон бол '' , буруу бол null, зөв бол https://...
String? cleanFacebook(String value) {
  final raw = value.trim();
  if (raw.isEmpty) return '';
  if (raw.length > 255) return null;
  final uri = Uri.tryParse(RegExp(r'^https?://', caseSensitive: false).hasMatch(raw) ? raw : 'https://$raw');
  if (uri == null || !_facebookHosts.hasMatch(uri.host)) return null;
  if (uri.path.replaceAll(RegExp(r'/+$'), '').isEmpty && uri.query.isEmpty) return null;
  return uri.removeFragment().replace(scheme: 'https').toString();
}

/// Борлуулагчийн профайл: өөрийн дэлгүүрийн Facebook холбоос (web-ийн OwnFacebookCard).
/// Хадгалахаас өмнө баталгаажуулж, дараа нь мэдэгдэнэ.
class OwnFacebookPanel extends StatefulWidget {
  final int storeId;
  const OwnFacebookPanel({super.key, required this.storeId});

  @override
  State<OwnFacebookPanel> createState() => _OwnFacebookPanelState();
}

class _OwnFacebookPanelState extends State<OwnFacebookPanel> {
  final _ctrl = TextEditingController();
  // Хадгалсан холбоос ('' = байхгүй); null бол ачаалж байна
  String? _saved;
  bool _tried = false;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _ctrl.addListener(() => setState(() {}));
    context.read<AdminState>().store(widget.storeId).then((s) {
      if (!mounted) return;
      setState(() {
        _saved = s?.facebook ?? '';
        _ctrl.text = _saved!;
      });
    }).catchError((_) {
      if (mounted) setState(() => _saved = '');
    });
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _paste() async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    final text = data?.text?.trim() ?? '';
    if (text.isNotEmpty) _ctrl.text = text;
  }

  Future<void> _save() async {
    setState(() => _tried = true);
    final next = cleanFacebook(_ctrl.text);
    if (next == null) return;
    final removing = next.isEmpty;
    final ok = await confirmAction(
      context,
      title: removing ? tr('Facebook холбоосыг арилгах уу?') : tr('Facebook холбоосыг хадгалах уу?'),
      description: removing
          ? tr('Дэлгүүрийн хуудаснаас Facebook товч арилна.')
          : tr('Дэлгүүрийн хуудсан дээр худалдан авагчдад харагдана.'),
      confirmLabel: tr('Хадгалах'),
      danger: removing,
    );
    if (!ok || !mounted) return;
    setState(() => _saving = true);
    final done = await runAction(
      context,
      () => context.read<AdminState>().saveOwnFacebook(removing ? null : next),
      tr('Хадгаллаа'),
    );
    if (!mounted) return;
    setState(() {
      _saving = false;
      if (done) {
        _saved = next;
        _ctrl.text = next;
        _tried = false;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final next = cleanFacebook(_ctrl.text);
    final invalid = next == null && _ctrl.text.trim().isNotEmpty;
    final dirty = _saved != null && next != null && next != _saved;
    return Panel(
      padding: const EdgeInsets.all(16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: const Color(0xFF1877F2).withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Icon(Icons.facebook, color: Color(0xFF1877F2)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(tr('Facebook хуудас'), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
              Text(
                tr('Дэлгүүрийн хуудсан дээр худалдан авагчдад харагдана.'),
                maxLines: 2,
                style: TextStyle(fontSize: 13, color: Colors.grey.shade600),
              ),
            ]),
          ),
        ]),
        const SizedBox(height: 12),
        if (_saved == null)
          const Pulse(child: Bone(width: double.infinity, height: 52, radius: 26))
        else
          TextField(
            controller: _ctrl,
            keyboardType: TextInputType.url,
            autocorrect: false,
            decoration: fieldDecoration(
              tr('Facebook хуудас'),
              helper: tr('Facebook хуудасныхаа холбоосыг хуулж тавина уу'),
              error: invalid && (_tried || _ctrl.text.length > 8) ? tr('Facebook хуудасны холбоос буруу байна') : null,
              suffix: Row(mainAxisSize: MainAxisSize.min, children: [
                IconButton(tooltip: tr('Буулгах'), icon: const Icon(Icons.content_paste), onPressed: _paste),
                if (next != null && next.isNotEmpty)
                  IconButton(
                    tooltip: tr('Нээж шалгах'),
                    icon: const Icon(Icons.open_in_new),
                    onPressed: () => launchUrl(Uri.parse(next), mode: LaunchMode.externalApplication),
                  ),
              ]),
            ),
          ),
        const SizedBox(height: 12),
        FilledButton(
          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
          onPressed: dirty && !_saving ? _save : null,
          child: _saving
              ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
              : Text(tr('Хадгалах')),
        ),
      ]),
    );
  }
}
