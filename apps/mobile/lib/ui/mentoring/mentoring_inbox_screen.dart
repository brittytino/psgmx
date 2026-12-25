import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../core/theme/app_dimens.dart';
import '../../core/theme/app_theme.dart';
import '../../providers/user_provider.dart';
import '../../services/people_service.dart';
import '../widgets/empty_state.dart';
import '../widgets/premium_card.dart';

/// Questions juniors have sent to this member. The junior's side is in
/// lineage_screen.dart.
class MentoringInboxScreen extends StatefulWidget {
  const MentoringInboxScreen({super.key});

  @override
  State<MentoringInboxScreen> createState() => _MentoringInboxScreenState();
}

class _MentoringInboxScreenState extends State<MentoringInboxScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _requests = const [];
  Map<String, String> _names = const {};
  final Set<String> _responding = {};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final userId = context.read<UserProvider>().currentUser?.uid;
      if (userId == null) throw Exception('Not signed in.');
      final client = Supabase.instance.client;
      final rows = await client
          .from('lineage_requests')
          .select('id, student_id, topic, question, status, created_at')
          .eq('alumni_id', userId)
          .order('created_at', ascending: false);
      final names = await PeopleService(client)
          .fetchNames(rows.map((row) => row['student_id']).whereType<String>());
      if (!mounted) return;
      setState(() {
        _requests = List<Map<String, dynamic>>.from(rows);
        _names = names;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Requests could not be refreshed. Pull down to try again.';
      });
    }
  }

  Future<void> _respond(String id, String status) async {
    setState(() => _responding.add(id));
    try {
      await Supabase.instance.client.from('lineage_requests').update({
        'status': status,
        'responded_at': DateTime.now().toUtc().toIso8601String()
      }).eq('id', id);
      if (!mounted) return;
      setState(() {
        final index = _requests.indexWhere((r) => r['id'] == id);
        if (index != -1) _requests[index]['status'] = status;
        _responding.remove(id);
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _responding.remove(id));
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not update — try again.')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final pending = _requests.where((r) => r['status'] == 'pending').toList();
    final resolved = _requests.where((r) => r['status'] != 'pending').toList();
    return Scaffold(
      backgroundColor: const Color(0xFFF7F8FA),
      appBar: AppBar(
        title: Text('Mentoring requests',
            style: GoogleFonts.sora(fontWeight: FontWeight.w900, fontSize: 18)),
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
            icon: const Icon(LucideIcons.chevronLeft),
            onPressed: () => context.pop()),
      ),
      body: _loading
          ? Center(
              child: CircularProgressIndicator(color: AppTheme.accentCoral))
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 40),
                children: [
                  if (_error != null)
                    EmptyState(
                      icon: LucideIcons.wifiOff,
                      title: 'Could not refresh',
                      message: _error!,
                    )
                  else if (pending.isEmpty && resolved.isEmpty)
                    const EmptyState(
                      icon: LucideIcons.handshake,
                      title: 'No requests yet',
                      message:
                          'When a junior asks you a specific question, it will show up here.',
                    )
                  else ...[
                    if (pending.isNotEmpty) ...[
                      Text('Pending (${pending.length})',
                          style: GoogleFonts.sora(
                              fontSize: 14, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 10),
                      ...pending.map((r) => _RequestCard(
                            request: r,
                            studentName: _names[r['student_id']],
                            responding: _responding.contains(r['id']),
                            onAccept: () =>
                                _respond(r['id'] as String, 'accepted'),
                            onDecline: () =>
                                _respond(r['id'] as String, 'declined'),
                          )),
                      const SizedBox(height: 20),
                    ],
                    if (resolved.isNotEmpty) ...[
                      Text('Past requests',
                          style: GoogleFonts.sora(
                              fontSize: 14, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 10),
                      ...resolved.map((r) => _RequestCard(
                          request: r,
                          studentName: _names[r['student_id']],
                          responding: false)),
                    ],
                  ],
                ],
              ),
            ),
    );
  }
}

class _RequestCard extends StatelessWidget {
  final Map<String, dynamic> request;
  final String? studentName;
  final bool responding;
  final VoidCallback? onAccept;
  final VoidCallback? onDecline;
  const _RequestCard(
      {required this.request,
      required this.studentName,
      required this.responding,
      this.onAccept,
      this.onDecline});

  @override
  Widget build(BuildContext context) {
    final status = request['status'] as String;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: PremiumCard(
        padding: const EdgeInsets.all(14),
        radius: AppRadius.card,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(
              child: Text('${studentName ?? 'A student'} · ${request['topic']}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: GoogleFonts.inter(
                      fontSize: 12, fontWeight: FontWeight.w800)),
            ),
            if (status != 'pending')
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                    color: AppTheme.cardBorder,
                    borderRadius: BorderRadius.circular(20)),
                child: Text(status,
                    style: GoogleFonts.inter(
                        fontSize: 9, fontWeight: FontWeight.w800)),
              ),
          ]),
          const SizedBox(height: 6),
          Text(request['question']?.toString() ?? '',
              style: GoogleFonts.inter(
                  fontSize: 12, height: 1.4, color: AppTheme.mutedText)),
          if (status == 'pending') ...[
            const SizedBox(height: 10),
            responding
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : Row(children: [
                    FilledButton(
                        onPressed: onAccept, child: const Text('Accept')),
                    const SizedBox(width: 8),
                    OutlinedButton(
                        onPressed: onDecline, child: const Text('Decline')),
                  ]),
          ],
        ]),
      ),
    );
  }
}
