import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../core/supabase_config.dart';
import '../../core/theme/app_dimens.dart';
import '../../core/theme/app_theme.dart';
import '../../models/batch.dart';
import '../../models/org_settings.dart';
import '../../models/placement_session.dart';
import '../../models/user_permission.dart';
import '../../providers/announcement_provider.dart';
import '../../providers/attendance_provider.dart';
import '../../providers/org_settings_provider.dart';
import '../../providers/user_provider.dart';
import '../../services/batch_service.dart';
import '../../services/trusted_api_response.dart';
import '../widgets/premium_card.dart';

class CommandCenterScreen extends StatefulWidget {
  const CommandCenterScreen({super.key});

  @override
  State<CommandCenterScreen> createState() => _CommandCenterScreenState();
}

class _CommandCenterScreenState extends State<CommandCenterScreen> {
  bool _loading = true;
  String? _error;
  Map<String, dynamic>? _pulse;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!context
        .read<UserProvider>()
        .hasPermission(UserPermission.viewBatchAnalytics)) {
      setState(() => _loading = false);
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final token = Supabase.instance.client.auth.currentSession?.accessToken;
      if (token == null) {
        throw const TrustedApiException(
            'Your session has expired. Sign in again to continue.');
      }
      final response = await http.get(
        Uri.parse('${SupabaseConfig.webAppUrl}/api/placement-rep/pulse'),
        headers: {'Authorization': 'Bearer $token'},
      ).timeout(const Duration(seconds: 20));
      final body = decodeTrustedJson(
        response,
        fallbackMessage: 'Could not load the live batch pulse.',
      );
      if (!mounted) return;
      setState(() {
        _pulse = body;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = trustedApiErrorMessage(error,
            fallbackMessage: 'The live batch pulse could not be refreshed.');
      });
    }
  }

  num? _number(String key) => _pulse?[key] as num?;

  void _openSheet(Widget sheet) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => sheet,
    );
  }

  /// The actions this administrator is allowed to use.
  List<Widget> _quickActions(OrgSettings settings) {
    final access = context.watch<UserProvider>().access;
    final canPublishQuests = access.can(UserPermission.publishQuests);
    return [
      if (canPublishQuests && settings.isEnabled(OrgFeature.codebox))
        _QuickActionTile(
          icon: LucideIcons.pauseCircle,
          title: 'Pause or resume a quest',
          subtitle: access.isSuperadmin
              ? 'Hide or show any published quest'
              : 'Hide or show quests you authored',
          onTap: () => _openSheet(const _QuestPauseSheet()),
        ),
      if (access.can(UserPermission.markPreparationParticipation))
        _QuickActionTile(
          icon: LucideIcons.calendarCheck2,
          title: 'Correct session attendance',
          subtitle: 'Fix a participation record for a past session',
          onTap: () => _openSheet(const _AttendanceCorrectionSheet()),
        ),
      if (access.can(UserPermission.publishAnnouncements) &&
          settings.isEnabled(OrgFeature.announcements))
        _QuickActionTile(
          icon: LucideIcons.megaphone,
          title: 'Send an announcement',
          subtitle: access.allBatches
              ? 'Post an update to everyone or to one batch'
              : 'Post an update to your batch',
          onTap: () => _openSheet(const _AnnouncementSheet()),
        ),
      if ((canPublishQuests || access.can(UserPermission.configureTeams)) &&
          settings.isEnabled(OrgFeature.squads))
        _QuickActionTile(
          icon: LucideIcons.target,
          title: 'Set a squad objective',
          subtitle: 'Set the weekly objective a squad sees',
          onTap: () => _openSheet(const _SquadObjectiveSheet()),
        ),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final batch = _pulse?['batchCode']?.toString() ?? '—';
    final bands =
        Map<String, dynamic>.from((_pulse?['bandCounts'] as Map?) ?? const {});
    final settings = context.watch<OrgSettingsProvider>().settings;
    final access = context.watch<UserProvider>().access;
    final quickActions = _quickActions(settings);
    return Scaffold(
      backgroundColor: const Color(0xFFF7F8FA),
      appBar: AppBar(
        backgroundColor: const Color(0xFFF7F8FA),
        leading: IconButton(
            icon: const Icon(LucideIcons.chevronLeft),
            onPressed: () => context.pop()),
        title: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Command Center',
              style:
                  GoogleFonts.sora(fontSize: 16, fontWeight: FontWeight.w800)),
          Text(
              access.isSuperadmin
                  ? settings.labels.superadmin
                  : settings.labels.admin,
              style:
                  GoogleFonts.inter(fontSize: 10, color: AppTheme.mutedText)),
        ]),
        actions: [
          IconButton(
              tooltip: 'Refresh',
              onPressed: _loading ? null : _load,
              icon: const Icon(LucideIcons.refreshCw, size: 19))
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 40),
          children: [
            if (quickActions.isNotEmpty) ...[
              Text('Quick actions',
                  style: GoogleFonts.sora(
                      fontSize: 15, fontWeight: FontWeight.w800)),
              const SizedBox(height: 5),
              Text(
                  'For urgent changes. Members, settings and everything else are in the web admin console.',
                  style: GoogleFonts.inter(
                      fontSize: 10, color: AppTheme.mutedText)),
              const SizedBox(height: 12),
              for (final action in quickActions) ...[
                action,
                const SizedBox(height: 10),
              ],
              const SizedBox(height: 10),
            ],
            if (_loading) const LinearProgressIndicator(minHeight: 3),
            if (_error != null) _Notice(message: _error!, onRetry: _load),
            if (_pulse != null) ...[
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                    color: const Color(0xFF17132D),
                    borderRadius: BorderRadius.circular(22)),
                child: Row(children: [
                  Container(
                      width: 46,
                      height: 46,
                      decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: .12),
                          borderRadius: BorderRadius.circular(14)),
                      child: const Icon(LucideIcons.shieldCheck,
                          color: Colors.white)),
                  const SizedBox(width: 14),
                  Expanded(
                      child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                        Text('$batch live pulse',
                            style: GoogleFonts.sora(
                                color: Colors.white,
                                fontSize: 17,
                                fontWeight: FontWeight.w800)),
                        const SizedBox(height: 4),
                        Text(
                            'Aggregate signals only. Individual readiness stays private.',
                            style: GoogleFonts.inter(
                                color: Colors.white70,
                                fontSize: 10,
                                height: 1.4))
                      ])),
                ]),
              ),
              const SizedBox(height: 16),
              GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
                childAspectRatio: 1.35,
                children: [
                  _Metric(
                      label: 'Students',
                      value: '${_number('totalStudents') ?? 0}',
                      note:
                          '${_number('activeThisWeekPct') ?? 0}% active this week',
                      icon: LucideIcons.users),
                  _Metric(
                      label: 'Readiness',
                      value: _number('avgReadinessScore') == null
                          ? '—'
                          : '${_number('avgReadinessScore')}/100',
                      note: 'Verified evidence',
                      icon: LucideIcons.activity),
                  _Metric(
                      label: 'Attendance',
                      value: _number('avgAttendance') == null
                          ? '—'
                          : '${(_number('avgAttendance')!).round()}%',
                      note: 'Preparation sessions',
                      icon: LucideIcons.calendarCheck),
                  _Metric(
                      label: 'Upcoming',
                      value: '${_number('upcomingSessions') ?? 0}',
                      note: 'Scheduled sessions',
                      icon: LucideIcons.calendarClock),
                ],
              ),
              const SizedBox(height: 20),
              Text('Readiness distribution',
                  style: GoogleFonts.sora(
                      fontSize: 15, fontWeight: FontWeight.w800)),
              const SizedBox(height: 5),
              Text(
                  'Counts guide batch preparation without exposing student scores.',
                  style: GoogleFonts.inter(
                      fontSize: 10, color: AppTheme.mutedText)),
              const SizedBox(height: 12),
              _BandCard(bands: bands),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(15),
                decoration: BoxDecoration(
                    color: const Color(0xFFFFF7ED),
                    border: Border.all(color: const Color(0xFFFED7AA)),
                    borderRadius: BorderRadius.circular(17)),
                child: Row(children: [
                  const Icon(LucideIcons.shieldAlert,
                      size: 19, color: Color(0xFFEA580C)),
                  const SizedBox(width: 11),
                  Expanded(
                      child: Text(
                          '${_number('declineSignalCount') ?? 0} recovery signals were routed privately to faculty. Individual scores are not shown here.',
                          style: GoogleFonts.inter(
                              fontSize: 10,
                              height: 1.45,
                              fontWeight: FontWeight.w600,
                              color: const Color(0xFF9A3412))))
                ]),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _Metric extends StatelessWidget {
  final String label;
  final String value;
  final String note;
  final IconData icon;
  const _Metric(
      {required this.label,
      required this.value,
      required this.note,
      required this.icon});

  @override
  Widget build(BuildContext context) => PremiumCard(
        padding: const EdgeInsets.all(14),
        radius: AppRadius.card,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, color: AppTheme.accentCoral, size: 18),
          const Spacer(),
          Text(value,
              style:
                  GoogleFonts.sora(fontSize: 20, fontWeight: FontWeight.w900)),
          Text(label,
              style:
                  GoogleFonts.inter(fontSize: 10, fontWeight: FontWeight.w700)),
          Text(note,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: GoogleFonts.inter(fontSize: 8, color: AppTheme.mutedText))
        ]),
      );
}

class _BandCard extends StatelessWidget {
  final Map<String, dynamic> bands;
  const _BandCard({required this.bands});

  @override
  Widget build(BuildContext context) {
    const entries = [
      ('strong', 'Strong', Color(0xFF2563EB)),
      ('building', 'Building', Color(0xFFF59E0B)),
      ('needs_attention', 'Needs attention', Color(0xFF7C3AED)),
      ('at_risk', 'At risk', Color(0xFFDC2626))
    ];
    final total = entries.fold<int>(
        0, (sum, item) => sum + ((bands[item.$1] as num?)?.toInt() ?? 0));
    return PremiumCard(
      padding: const EdgeInsets.all(16),
      radius: AppRadius.card,
      child: total == 0
          ? Text('No readiness evidence has been computed yet.',
              style: GoogleFonts.inter(fontSize: 11, color: AppTheme.mutedText))
          : Column(
              children: entries.map((item) {
              final count = (bands[item.$1] as num?)?.toInt() ?? 0;
              return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Column(children: [
                    Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(item.$2,
                              style: GoogleFonts.inter(
                                  fontSize: 10, fontWeight: FontWeight.w700)),
                          Text('$count',
                              style: GoogleFonts.sora(
                                  fontSize: 11, fontWeight: FontWeight.w900))
                        ]),
                    const SizedBox(height: 5),
                    LinearProgressIndicator(
                        value: count / total,
                        minHeight: 5,
                        borderRadius: BorderRadius.circular(8),
                        color: item.$3,
                        backgroundColor: const Color(0xFFF1F5F9))
                  ]));
            }).toList()),
    );
  }
}

class _QuickActionTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  const _QuickActionTile(
      {required this.icon,
      required this.title,
      required this.subtitle,
      required this.onTap});

  @override
  Widget build(BuildContext context) => PremiumCard(
        onTap: onTap,
        radius: AppRadius.card,
        padding: const EdgeInsets.all(14),
        child: Row(children: [
          Container(
              width: 38,
              height: 38,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                  color: AppTheme.primaryPurple.withValues(alpha: .09),
                  borderRadius: BorderRadius.circular(12)),
              child: Icon(icon, size: 18, color: AppTheme.primaryPurple)),
          const SizedBox(width: 12),
          Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                Text(title,
                    style: GoogleFonts.inter(
                        fontSize: 12, fontWeight: FontWeight.w800)),
                const SizedBox(height: 2),
                Text(subtitle,
                    style: GoogleFonts.inter(
                        fontSize: 10, color: AppTheme.mutedText)),
              ])),
          const Icon(LucideIcons.chevronRight,
              size: 18, color: AppTheme.mutedText),
        ]),
      );
}

class _SheetScaffold extends StatelessWidget {
  final String title;
  final Widget child;
  const _SheetScaffold({required this.title, required this.child});

  @override
  Widget build(BuildContext context) => DraggableScrollableSheet(
        initialChildSize: 0.75,
        minChildSize: 0.4,
        maxChildSize: 0.95,
        expand: false,
        builder: (context, controller) => Container(
          decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
          child: Column(children: [
            const SizedBox(height: 12),
            Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                    color: AppTheme.cardBorder,
                    borderRadius: BorderRadius.circular(2))),
            const SizedBox(height: 16),
            Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Align(
                    alignment: Alignment.centerLeft,
                    child: Text(title,
                        style: GoogleFonts.sora(
                            fontSize: 16, fontWeight: FontWeight.w800)))),
            const SizedBox(height: 12),
            Expanded(
                child: ListView(
                    controller: controller,
                    padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
                    children: [child])),
          ]),
        ),
      );
}

class _QuestPauseSheet extends StatefulWidget {
  const _QuestPauseSheet();
  @override
  State<_QuestPauseSheet> createState() => _QuestPauseSheetState();
}

class _QuestPauseSheetState extends State<_QuestPauseSheet> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _quests = const [];
  final Set<String> _updating = {};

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
      final user = context.read<UserProvider>().currentUser;
      if (user == null) throw Exception('Not signed in.');
      var query = Supabase.instance.client
          .from('quests')
          .select('id, title, status, type');
      if (!user.access.isSuperadmin) {
        query = query.eq('authored_by', user.uid);
      }
      final rows = await query.order('created_at', ascending: false).limit(50);
      if (!mounted) return;
      setState(() {
        _quests = List<Map<String, dynamic>>.from(rows);
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load the quests.';
      });
    }
  }

  Future<void> _toggle(Map<String, dynamic> quest) async {
    final id = quest['id'] as String;
    final next = quest['status'] == 'paused' ? 'published' : 'paused';
    setState(() => _updating.add(id));
    try {
      final updated = await Supabase.instance.client
          .from('quests')
          .update({'status': next})
          .eq('id', id)
          .select('id');
      // Row-level security skips a row silently instead of raising an error.
      if (updated.isEmpty) throw StateError('The quest was not updated.');
      if (!mounted) return;
      setState(() {
        quest['status'] = next;
        _updating.remove(id);
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _updating.remove(id));
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not update that quest.')));
    }
  }

  @override
  Widget build(BuildContext context) => _SheetScaffold(
        title: 'Pause or resume a quest',
        child: _loading
            ? const Padding(
                padding: EdgeInsets.all(24),
                child: Center(child: CircularProgressIndicator()))
            : _error != null
                ? Text(_error!, style: GoogleFonts.inter(fontSize: 12))
                : _quests.isEmpty
                    ? Text('There are no quests to manage yet.',
                        style: GoogleFonts.inter(
                            fontSize: 12, color: AppTheme.mutedText))
                    : Column(
                        children: _quests.map((quest) {
                        final status = quest['status'] as String;
                        final isPaused = status == 'paused';
                        final canToggle = isPaused || status == 'published';
                        final id = quest['id'] as String;
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: Container(
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(color: AppTheme.cardBorder)),
                            child: Row(children: [
                              Expanded(
                                  child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                    Text(quest['title']?.toString() ?? '',
                                        maxLines: 2,
                                        overflow: TextOverflow.ellipsis,
                                        style: GoogleFonts.inter(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w700)),
                                    const SizedBox(height: 2),
                                    Text('${quest['type']} · $status',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: GoogleFonts.inter(
                                            fontSize: 10,
                                            color: AppTheme.mutedText)),
                                  ])),
                              if (canToggle)
                                _updating.contains(id)
                                    ? const SizedBox(
                                        width: 18,
                                        height: 18,
                                        child: CircularProgressIndicator(
                                            strokeWidth: 2))
                                    : TextButton(
                                        onPressed: () => _toggle(quest),
                                        child: Text(
                                            isPaused ? 'Resume' : 'Pause')),
                            ]),
                          ),
                        );
                      }).toList()),
      );
}

class _AttendanceCorrectionSheet extends StatefulWidget {
  const _AttendanceCorrectionSheet();
  @override
  State<_AttendanceCorrectionSheet> createState() =>
      _AttendanceCorrectionSheetState();
}

class _AttendanceCorrectionSheetState
    extends State<_AttendanceCorrectionSheet> {
  DateTime _date = DateTime.now();
  bool _submitting = false;
  bool _togglingLock = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadFor(_date));
  }

  Future<void> _loadFor(DateTime date) async {
    if (!mounted) return;
    setState(() => _date = date);
    final user = context.read<UserProvider>().currentUser;
    if (user == null) return;
    await context
        .read<AttendanceProvider>()
        .loadDay(date, batchId: user.access.targetBatchId(user.batchId));
  }

  Future<void> _toggleLock(bool locked) async {
    setState(() => _togglingLock = true);
    try {
      await context.read<AttendanceProvider>().setLocked(!locked);
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not change the lock.')));
    } finally {
      if (mounted) setState(() => _togglingLock = false);
    }
  }

  Future<void> _submit() async {
    final user = context.read<UserProvider>().currentUser;
    if (user == null) return;
    setState(() => _submitting = true);
    try {
      await context.read<AttendanceProvider>().save(markedBy: user.uid);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Attendance corrected.')));
      Navigator.of(context).pop();
    } catch (error) {
      if (!mounted) return;
      // The database refuses attendance for a session that was locked after
      // this sheet was opened.
      final refused = error is PostgrestException && error.code == '42501';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(refused
              ? 'The change was refused. Check that the session is not locked.'
              : 'Attendance could not be saved. Try again.')));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  static String _sessionLabel(PlacementSession session) {
    final hour = session.startsAt.hour.toString().padLeft(2, '0');
    final minute = session.startsAt.minute.toString().padLeft(2, '0');
    return [
      '$hour:$minute',
      if (session.batchCode.isNotEmpty) session.batchCode,
      session.topic,
    ].join(' · ');
  }

  @override
  Widget build(BuildContext context) {
    final attendance = context.watch<AttendanceProvider>();
    final canLock = context
        .watch<UserProvider>()
        .hasPermission(UserPermission.schedulePreparationSessions);
    final session = attendance.selected;
    final isLocked = session?.isLocked ?? false;
    final hint = GoogleFonts.inter(fontSize: 12, color: AppTheme.mutedText);
    return _SheetScaffold(
      title: 'Correct session attendance',
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(
              child: Text(
                  'Session date: ${MaterialLocalizations.of(context).formatMediumDate(_date)}',
                  style: hint)),
          TextButton(
            onPressed: () async {
              final picked = await showDatePicker(
                  context: context,
                  initialDate: _date,
                  firstDate: DateTime.now().subtract(const Duration(days: 365)),
                  lastDate: DateTime.now());
              if (picked != null) await _loadFor(picked);
            },
            child: const Text('Change date'),
          ),
        ]),
        const SizedBox(height: 8),
        if (attendance.sessions.length > 1) ...[
          DropdownButtonFormField<String>(
            key: ValueKey(_date),
            initialValue: session?.id,
            isExpanded: true,
            decoration: const InputDecoration(
                labelText: 'Session', border: OutlineInputBorder()),
            items: [
              for (final item in attendance.sessions)
                DropdownMenuItem(
                  value: item.id,
                  child: Text(_sessionLabel(item),
                      overflow: TextOverflow.ellipsis),
                ),
            ],
            onChanged: (id) => attendance
                .select(attendance.sessions.firstWhere((s) => s.id == id)),
          ),
          const SizedBox(height: 12),
        ],
        if (attendance.isLoading)
          const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()))
        else if (attendance.error != null)
          Text(attendance.error!, style: hint)
        else if (attendance.sessions.isEmpty)
          Text(
              'No session was scheduled on this date. Sessions are created in the web admin console.',
              style: hint)
        else if (session == null)
          Text('Choose a session to see its students.', style: hint)
        else if (attendance.students.isEmpty)
          Text('No students found for this session.', style: hint)
        else ...[
          if (attendance.sessions.length == 1) ...[
            Text(_sessionLabel(session),
                style: GoogleFonts.inter(
                    fontSize: 13, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
          ],
          Container(
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
                color: isLocked
                    ? const Color(0xFFFEF2F2)
                    : const Color(0xFFF0FDF4),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                    color: isLocked
                        ? const Color(0xFFFECACA)
                        : const Color(0xFFBBF7D0))),
            child: Row(children: [
              Icon(isLocked ? LucideIcons.lock : LucideIcons.lockOpen,
                  size: 16,
                  color: isLocked
                      ? const Color(0xFFDC2626)
                      : const Color(0xFF16A34A)),
              const SizedBox(width: 8),
              Expanded(
                  child: Text(
                      isLocked
                          ? 'Attendance is finalized for this session.'
                          : 'This session is open for corrections.',
                      style: GoogleFonts.inter(
                          fontSize: 11, fontWeight: FontWeight.w600))),
              if (_togglingLock)
                const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2))
              else if (canLock)
                TextButton(
                    onPressed: () => _toggleLock(isLocked),
                    child: Text(isLocked ? 'Unlock' : 'Lock')),
            ]),
          ),
          ...attendance.students.map((student) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppTheme.cardBorder)),
                  child: Row(children: [
                    Expanded(
                        child: Text(
                            student.name.isNotEmpty
                                ? student.name
                                : student.regNo,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: GoogleFonts.inter(
                                fontSize: 12, fontWeight: FontWeight.w600))),
                    DropdownButton<String>(
                      value: attendance.statusOf(student.id),
                      hint: Text('Not marked', style: hint),
                      underline: const SizedBox.shrink(),
                      items: const [
                        DropdownMenuItem(
                            value: 'present', child: Text('Present')),
                        DropdownMenuItem(
                            value: 'absent', child: Text('Absent')),
                        DropdownMenuItem(
                            value: 'excused', child: Text('Excused')),
                      ],
                      onChanged: isLocked
                          ? null
                          : (status) {
                              if (status != null) {
                                attendance.setStatus(student.id, status);
                              }
                            },
                    ),
                  ]),
                ),
              )),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: _submitting || isLocked || !attendance.hasChanges
                  ? null
                  : _submit,
              child: _submitting
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                          strokeWidth: 2, color: Colors.white))
                  : Text(isLocked ? 'Locked' : 'Save corrections'),
            ),
          ),
        ],
      ]),
    );
  }
}

class _AnnouncementSheet extends StatefulWidget {
  const _AnnouncementSheet();
  @override
  State<_AnnouncementSheet> createState() => _AnnouncementSheetState();
}

class _AnnouncementSheetState extends State<_AnnouncementSheet> {
  final _titleCtrl = TextEditingController();
  final _messageCtrl = TextEditingController();
  bool _priority = false;
  bool _sending = false;

  /// Batches an all-batch administrator can choose from.
  List<Batch> _batches = const [];

  /// Batch the announcement is for. Null means everyone.
  String? _batchId;

  @override
  void initState() {
    super.initState();
    final user = context.read<UserProvider>().currentUser;
    if (user == null) return;
    _batchId = user.access.targetBatchId(user.batchId);
    if (user.access.allBatches) _loadBatches();
  }

  Future<void> _loadBatches() async {
    try {
      final batches =
          await BatchService(Supabase.instance.client).fetchActiveBatches();
      if (mounted) setState(() => _batches = batches);
    } catch (_) {
      // Without the list, the announcement goes to everyone, as shown.
    }
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _messageCtrl.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_titleCtrl.text.trim().isEmpty || _messageCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Add a title and message first.')));
      return;
    }
    final user = context.read<UserProvider>().currentUser;
    if (user == null) return;
    if (_batchId == null && !user.access.allBatches) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Your account is not assigned to a batch yet.')));
      return;
    }
    setState(() => _sending = true);
    try {
      await context.read<AnnouncementProvider>().createAnnouncement(
            title: _titleCtrl.text.trim(),
            message: _messageCtrl.text.trim(),
            isPriority: _priority,
            batchId: _batchId,
          );
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Announcement sent.')));
      Navigator.of(context).pop();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Could not send: $e')));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) => _SheetScaffold(
        title: 'Send an announcement',
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (context.watch<UserProvider>().access.allBatches) ...[
            DropdownButtonFormField<String?>(
              initialValue: _batchId,
              decoration: const InputDecoration(
                  labelText: 'Send to', border: OutlineInputBorder()),
              items: [
                const DropdownMenuItem(value: null, child: Text('Everyone')),
                for (final batch in _batches)
                  DropdownMenuItem(
                      value: batch.id, child: Text(batch.batchCode)),
              ],
              onChanged: (value) => setState(() => _batchId = value),
            ),
            const SizedBox(height: 12),
          ],
          TextField(
              controller: _titleCtrl,
              decoration: const InputDecoration(
                  labelText: 'Title', border: OutlineInputBorder())),
          const SizedBox(height: 12),
          TextField(
              controller: _messageCtrl,
              maxLines: 4,
              decoration: const InputDecoration(
                  labelText: 'Message', border: OutlineInputBorder())),
          const SizedBox(height: 8),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text('Mark as priority',
                style: GoogleFonts.inter(
                    fontSize: 12, fontWeight: FontWeight.w600)),
            subtitle: Text(
                'Priority announcements also trigger a push notification',
                style:
                    GoogleFonts.inter(fontSize: 10, color: AppTheme.mutedText)),
            value: _priority,
            onChanged: (value) => setState(() => _priority = value),
          ),
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: _sending ? null : _send,
              child: _sending
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                          strokeWidth: 2, color: Colors.white))
                  : const Text('Send announcement'),
            ),
          ),
        ]),
      );
}

class _SquadObjectiveSheet extends StatefulWidget {
  const _SquadObjectiveSheet();
  @override
  State<_SquadObjectiveSheet> createState() => _SquadObjectiveSheetState();
}

class _SquadObjectiveSheetState extends State<_SquadObjectiveSheet> {
  bool _loading = true;
  List<Map<String, dynamic>> _teams = const [];
  String? _selectedTeamId;
  final _objectiveCtrl = TextEditingController();
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _loadTeams();
  }

  @override
  void dispose() {
    _objectiveCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadTeams() async {
    try {
      // set_squad_objective refuses squads the member does not manage, so only
      // offer the ones that will work.
      final user = context.read<UserProvider>().currentUser;
      final batchId = user?.access.targetBatchId(user.batchId);
      var query = Supabase.instance.client
          .from('teams')
          .select('id, team_name, team_code, objective, batches(batch_code)');
      if (batchId != null) query = query.eq('batch_id', batchId);
      final rows = await query.order('team_name');
      if (!mounted) return;
      setState(() {
        _teams = List<Map<String, dynamic>>.from(rows);
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    if (_selectedTeamId == null) return;
    setState(() => _saving = true);
    try {
      await Supabase.instance.client.rpc('set_squad_objective', params: {
        'p_team_id': _selectedTeamId,
        'p_objective': _objectiveCtrl.text.trim(),
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Squad objective updated.')));
      Navigator.of(context).pop();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Could not save: $e')));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final allBatches = context.watch<UserProvider>().access.allBatches;
    return _SheetScaffold(
      title: 'Set a squad objective',
      child: _loading
          ? const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()))
          : _teams.isEmpty
              ? Text('No squads have been created yet.',
                  style: GoogleFonts.inter(
                      fontSize: 12, color: AppTheme.mutedText))
              : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  DropdownButtonFormField<String>(
                    initialValue: _selectedTeamId,
                    isExpanded: true,
                    decoration: const InputDecoration(
                        labelText: 'Squad', border: OutlineInputBorder()),
                    items: _teams
                        .map((t) => DropdownMenuItem(
                              value: t['id'] as String,
                              child: Text(
                                  [
                                    '${t['team_name']} (${t['team_code']})',
                                    if (allBatches)
                                      t['batches']?['batch_code'] ?? '',
                                  ].join(' · '),
                                  overflow: TextOverflow.ellipsis),
                            ))
                        .toList(),
                    onChanged: (value) {
                      final team = _teams.firstWhere((t) => t['id'] == value);
                      setState(() {
                        _selectedTeamId = value;
                        _objectiveCtrl.text =
                            team['objective']?.toString() ?? '';
                      });
                    },
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _objectiveCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(
                        labelText: 'This week\'s objective',
                        border: OutlineInputBorder(),
                        hintText: 'e.g. 15 verified quests as a squad'),
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed:
                          _selectedTeamId == null || _saving ? null : _save,
                      child: _saving
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                  strokeWidth: 2, color: Colors.white))
                          : const Text('Save objective'),
                    ),
                  ),
                ]),
    );
  }
}

class _Notice extends StatelessWidget {
  final String message;
  final Future<void> Function() onRetry;
  const _Notice({required this.message, required this.onRetry});
  @override
  Widget build(BuildContext context) => Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
              color: const Color(0xFFFEF2F2),
              borderRadius: BorderRadius.circular(16)),
          child: Row(children: [
            const Icon(LucideIcons.wifiOff, color: Color(0xFFDC2626)),
            const SizedBox(width: 10),
            Expanded(
                child: Text(message, style: GoogleFonts.inter(fontSize: 11))),
            TextButton(onPressed: onRetry, child: const Text('Retry'))
          ])));
}
