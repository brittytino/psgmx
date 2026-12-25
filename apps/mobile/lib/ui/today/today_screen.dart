import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../core/theme/app_dimens.dart';
import '../../core/theme/app_theme.dart';
import '../../models/org_settings.dart';
import '../../providers/announcement_provider.dart';
import '../../providers/daily_five_provider.dart';
import '../../providers/navigation_provider.dart';
import '../../providers/org_settings_provider.dart';
import '../../providers/user_provider.dart';
import '../widgets/premium_card.dart';
import '../widgets/companion_page_header.dart';

class TodayScreen extends StatefulWidget {
  const TodayScreen({super.key});
  @override
  State<TodayScreen> createState() => _TodayScreenState();
}

class _TodayScreenState extends State<TodayScreen> {
  double? readiness;
  bool communicationDoneToday = false;
  bool loading = true;
  String? loadError;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final user = context.read<UserProvider>().currentUser;
    if (user == null) {
      if (mounted) setState(() => loading = false);
      return;
    }
    if (mounted) {
      setState(() {
        loading = true;
        loadError = null;
      });
    }
    final settings = context.read<OrgSettingsProvider>().settings;
    try {
      await Future.wait([
        if (settings.isEnabled(OrgFeature.dailyFive))
          context.read<DailyFiveProvider>().loadState(user.uid),
        if (settings.isEnabled(OrgFeature.announcements))
          context.read<AnnouncementProvider>().fetchAnnouncements(),
      ]);
      final supabase = Supabase.instance.client;
      final now = DateTime.now();
      final today =
          DateTime(now.year, now.month, now.day).toUtc().toIso8601String();
      final scoreResult = await supabase
          .from('current_readiness_scores')
          .select('score')
          .eq('user_id', user.uid)
          .maybeSingle();
      // Communication practice is the second half of the five-minute loop.
      final communicationAttempts = settings.isEnabled(OrgFeature.communication)
          ? await supabase
              .from('communication_attempts')
              .select('id')
              .eq('student_id', user.uid)
              .gte('created_at', today)
              .limit(1)
          : const [];
      if (!mounted) return;
      setState(() {
        readiness = scoreResult == null
            ? null
            : double.tryParse(scoreResult['score'].toString());
        communicationDoneToday = communicationAttempts.isNotEmpty;
        loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        loading = false;
        loadError =
            'Today could not be refreshed. Check your connection and try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<UserProvider>().currentUser!;
    final dailyFive = context.watch<DailyFiveProvider>();
    final announcements = context.watch<AnnouncementProvider>().announcements;
    final hour = DateTime.now().hour;
    final greeting = hour < 12
        ? 'Good morning'
        : hour < 17
            ? 'Good afternoon'
            : 'Good evening';
    final settings = context.watch<OrgSettingsProvider>().settings;
    final showDailyFive = settings.isEnabled(OrgFeature.dailyFive);
    final showCommunication = settings.isEnabled(OrgFeature.communication);
    final showAiSenior = settings.isEnabled(OrgFeature.aiSenior);
    final loop = [
      if (showDailyFive) dailyFive.completedToday,
      if (showCommunication) communicationDoneToday,
    ];
    final showAnnouncement = announcements.isNotEmpty &&
        settings.isEnabled(OrgFeature.announcements);

    return Scaffold(
      backgroundColor: const Color(0xFFF7F8FA),
      body: RefreshIndicator(
          onRefresh: _load,
          child: CustomScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              slivers: [
                SliverToBoxAdapter(
                    child: Padding(
                        padding: const EdgeInsets.fromLTRB(20, 22, 20, 12),
                        child: CompanionPageHeader(
                          eyebrow: '$greeting 👋',
                          title: user.name.trim().split(RegExp(r'\s+')).first,
                          subtitle: user.isActiveSenior
                              ? 'Ready to turn preparation into proof?'
                              : 'Let\'s build one strong step today.',
                          actions: [
                            if (user.batchCode.isNotEmpty)
                              Container(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 10, vertical: 7),
                                  decoration: BoxDecoration(
                                      color: Colors.white,
                                      borderRadius: BorderRadius.circular(99),
                                      border: Border.all(
                                          color: AppTheme.cardBorder)),
                                  child: Text(user.batchCode,
                                      style: GoogleFonts.sora(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w800,
                                          color: AppTheme.accentCoral))),
                          ],
                        ))),
                if (showDailyFive)
                  SliverToBoxAdapter(
                      child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 20),
                          child: _HeroCard(
                              completed: dailyFive.completedToday,
                              streak: dailyFive.streak?.currentStreak ?? 0,
                              onTap: () => context.push('/daily-five')))),
                if (settings.isEnabled(OrgFeature.leetcode) &&
                    user.isActiveJunior &&
                    (user.leetcodeUsername == null ||
                        user.leetcodeUsername!.isEmpty))
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(18),
                        onTap: () =>
                            context.read<NavigationProvider>().setIndex(4),
                        child: Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFFF8F3),
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: const Color(0xFFFFD4BF)),
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 42,
                                height: 42,
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  color: AppTheme.accentCoral
                                      .withValues(alpha: .12),
                                  borderRadius: BorderRadius.circular(13),
                                ),
                                child: Icon(LucideIcons.code2,
                                    color: AppTheme.accentCoral, size: 21),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text('Connect your LeetCode profile',
                                        style: GoogleFonts.inter(
                                            fontSize: 13,
                                            fontWeight: FontWeight.w800)),
                                    const SizedBox(height: 3),
                                    Text(
                                        'Enter it once in You to activate live progress.',
                                        style: GoogleFonts.inter(
                                            fontSize: 11,
                                            color: AppTheme.mutedText)),
                                  ],
                                ),
                              ),
                              Icon(LucideIcons.chevronRight,
                                  size: 18, color: AppTheme.accentCoral),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                if (loadError != null)
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
                      child: Material(
                        color: const Color(0xFFFFF4ED),
                        borderRadius: BorderRadius.circular(16),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(16),
                          onTap: _load,
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Row(children: [
                              Icon(LucideIcons.wifiOff,
                                  size: 19, color: AppTheme.accentCoral),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(loadError!,
                                    style: GoogleFonts.inter(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w600,
                                        color: const Color(0xFF7C2D12))),
                              ),
                              const SizedBox(width: 8),
                              Text('Retry',
                                  style: GoogleFonts.inter(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w800,
                                      color: AppTheme.accentCoral)),
                            ]),
                          ),
                        ),
                      ),
                    ),
                  ),
                if (loop.isNotEmpty || showAiSenior)
                  SliverToBoxAdapter(
                      child: Padding(
                          padding: const EdgeInsets.fromLTRB(20, 22, 20, 10),
                          child: Row(children: [
                            Text('Your five-minute loop',
                                style: GoogleFonts.sora(
                                    fontSize: 17, fontWeight: FontWeight.w800)),
                            const Spacer(),
                            if (loop.isNotEmpty)
                              Text(
                                  loading
                                      ? '…'
                                      : '${loop.where((done) => done).length}/${loop.length}',
                                  style: GoogleFonts.inter(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w800,
                                      color: AppTheme.accentCoral))
                          ]))),
                SliverToBoxAdapter(
                    child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        child: Column(children: [
                          if (showDailyFive)
                            _LoopTile(
                                icon: LucideIcons.brain,
                                title: 'Complete Daily Five',
                                subtitle: dailyFive.completedToday
                                    ? 'Done for today · ${dailyFive.streak?.currentStreak ?? 0} day streak'
                                    : 'Five focused questions · about 3 minutes',
                                done: dailyFive.completedToday,
                                primary: !dailyFive.completedToday,
                                onTap: () => context.push('/daily-five')),
                          if (showDailyFive &&
                              !dailyFive.completedToday &&
                              (dailyFive.streak?.currentStreak ?? 0) > 0 &&
                              (dailyFive.streak?.hasFreeze ?? false)) ...[
                            const SizedBox(height: 10),
                            _StreakFreezeBanner(
                                freezesRemaining:
                                    dailyFive.streak!.freezesRemaining,
                                onUseFreeze: () async {
                                  final result = await context
                                      .read<DailyFiveProvider>()
                                      .applyFreeze(user.uid);
                                  if (!context.mounted) return;
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                        content: Text(result == 'ok'
                                            ? 'Streak protected for today.'
                                            : 'Could not use a freeze right now.')),
                                  );
                                }),
                          ],
                          if (showCommunication) ...[
                            const SizedBox(height: 10),
                            _LoopTile(
                                icon: LucideIcons.mic,
                                title: 'Interview Audio Practice',
                                subtitle: communicationDoneToday
                                    ? 'Done for today · keep the streak going tomorrow'
                                    : '2-min response practice evaluated on clarity & structure',
                                done: communicationDoneToday,
                                onTap: () =>
                                    context.push('/train/communication')),
                          ],
                          if (showAiSenior) ...[
                            const SizedBox(height: 10),
                            _LoopTile(
                                icon: LucideIcons.bot,
                                title: 'Ask AI Senior',
                                subtitle:
                                    'Instant guidance grounded in approved Knowledge Brain',
                                done: false,
                                onTap: () => context.push('/ai-mentor')),
                          ],
                        ]))),
                SliverToBoxAdapter(
                    child: Padding(
                        padding: const EdgeInsets.fromLTRB(20, 22, 20, 10),
                        child: Text('Progress',
                            style: GoogleFonts.sora(
                                fontSize: 17, fontWeight: FontWeight.w800)))),
                SliverToBoxAdapter(
                    child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        child: PremiumCard(
                            padding: const EdgeInsets.all(18),
                            radius: AppRadius.card,
                            child: Row(children: [
                              Container(
                                  width: 58,
                                  height: 58,
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: AppTheme.accentCoral
                                          .withValues(alpha: .1)),
                                  child: Text(
                                      readiness == null
                                          ? '—'
                                          : '${readiness!.round()}',
                                      style: GoogleFonts.sora(
                                          fontSize: 20,
                                          fontWeight: FontWeight.w900,
                                          color: AppTheme.accentCoral))),
                              const SizedBox(width: 14),
                              Expanded(
                                  child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                    Text('Readiness progress',
                                        style: GoogleFonts.inter(
                                            fontSize: 14,
                                            fontWeight: FontWeight.w800)),
                                    const SizedBox(height: 3),
                                    Text(
                                        readiness == null
                                            ? 'Your score appears as you build a routine.'
                                            : 'Open Progress to see the evidence behind this score.',
                                        style: GoogleFonts.inter(
                                            fontSize: 12,
                                            color: AppTheme.mutedText))
                                  ])),
                              IconButton(
                                  tooltip: 'Open progress',
                                  onPressed: () => context
                                      .read<NavigationProvider>()
                                      .setIndex(2),
                                  icon: const Icon(LucideIcons.chevronRight,
                                      color: Color(0xFF16A34A)))
                            ])))),
                if (showAnnouncement)
                  SliverToBoxAdapter(
                      child: Padding(
                          padding: const EdgeInsets.fromLTRB(20, 22, 20, 120),
                          child: Container(
                              padding: const EdgeInsets.all(18),
                              decoration: BoxDecoration(
                                  color: announcements.first.isPriority
                                      ? const Color(0xFFFFF0EA)
                                      : Colors.white,
                                  borderRadius: BorderRadius.circular(20),
                                  border: Border.all(
                                      color: announcements.first.isPriority
                                          ? const Color(0xFFFFCAB8)
                                          : AppTheme.cardBorder)),
                              child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Icon(LucideIcons.megaphone,
                                        size: 19, color: AppTheme.accentCoral),
                                    const SizedBox(width: 12),
                                    Expanded(
                                        child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                          Text(announcements.first.title,
                                              style: GoogleFonts.inter(
                                                  fontSize: 14,
                                                  fontWeight: FontWeight.w800)),
                                          const SizedBox(height: 4),
                                          Text(announcements.first.message,
                                              maxLines: 3,
                                              overflow: TextOverflow.ellipsis,
                                              style: GoogleFonts.inter(
                                                  fontSize: 12,
                                                  height: 1.45,
                                                  color: AppTheme.mutedText))
                                        ]))
                                  ])))),
                if (!showAnnouncement)
                  const SliverToBoxAdapter(child: SizedBox(height: 120)),
              ])),
    );
  }
}

class _HeroCard extends StatelessWidget {
  const _HeroCard(
      {required this.completed, required this.streak, required this.onTap});
  final bool completed;
  final int streak;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Container(
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
          gradient: const LinearGradient(
              colors: [Color(0xFF241B47), Color(0xFF4A2E80)]),
          borderRadius: BorderRadius.circular(26),
          boxShadow: [
            BoxShadow(
                color: const Color(0xFF241B47).withValues(alpha: .22),
                blurRadius: 26,
                offset: const Offset(0, 14))
          ]),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                  color: Colors.white12,
                  borderRadius: BorderRadius.circular(99)),
              child: Text('TODAY',
                  style: GoogleFonts.inter(
                      fontSize: 10,
                      letterSpacing: 1.2,
                      fontWeight: FontWeight.w900,
                      color: Colors.white70))),
          const Spacer(),
          const Icon(LucideIcons.flame, color: Color(0xFFFFB35C)),
          Text(' $streak',
              style: GoogleFonts.sora(
                  fontWeight: FontWeight.w900, color: Colors.white))
        ]),
        const SizedBox(height: 18),
        Text(completed ? 'Daily Five complete.' : 'Build today’s edge.',
            style: GoogleFonts.sora(
                fontSize: 24,
                fontWeight: FontWeight.w900,
                color: Colors.white)),
        const SizedBox(height: 6),
        Text(
            completed
                ? 'Come back tomorrow to continue your streak.'
                : 'Five questions. Immediate feedback. Three focused minutes.',
            style: GoogleFonts.inter(
                fontSize: 13, height: 1.45, color: Colors.white70)),
        const SizedBox(height: 18),
        FilledButton.icon(
            onPressed: completed ? null : onTap,
            style: FilledButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: const Color(0xFF241B47),
                disabledBackgroundColor: Colors.white24,
                disabledForegroundColor: Colors.white70),
            icon: Icon(completed ? LucideIcons.check : LucideIcons.play,
                size: 16),
            label: Text(completed ? 'Completed today' : 'Start Daily Five',
                style: GoogleFonts.inter(fontWeight: FontWeight.w900)))
      ]));
}

class _StreakFreezeBanner extends StatelessWidget {
  const _StreakFreezeBanner(
      {required this.freezesRemaining, required this.onUseFreeze});
  final int freezesRemaining;
  final VoidCallback onUseFreeze;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
            color: const Color(0xFFFFF4ED),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFFFD4BF))),
        child: Row(children: [
          Icon(LucideIcons.snowflake, size: 18, color: AppTheme.accentCoral),
          const SizedBox(width: 10),
          Expanded(
              child: Text(
                  "Your streak is at risk — you haven't done today's five yet.",
                  style: GoogleFonts.inter(
                      fontSize: 11, color: const Color(0xFF7C2D12)))),
          const SizedBox(width: 8),
          TextButton(
              onPressed: onUseFreeze,
              child: Text('Use freeze ($freezesRemaining)',
                  style: GoogleFonts.inter(
                      fontSize: 11, fontWeight: FontWeight.w800))),
        ]),
      );
}

class _LoopTile extends StatelessWidget {
  const _LoopTile(
      {required this.icon,
      required this.title,
      required this.subtitle,
      required this.done,
      required this.onTap,
      this.primary = false});
  final IconData icon;
  final String title;
  final String subtitle;
  final bool done;
  final bool primary;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Material(
        color: primary ? const Color(0xFFFFF0EA) : Colors.white,
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(18),
          child: Container(
            padding: const EdgeInsets.all(15),
            decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(18),
                border: Border.all(
                    color: primary
                        ? const Color(0xFFFFCAB8)
                        : AppTheme.cardBorder)),
            child: Row(children: [
              Container(
                  width: 42,
                  height: 42,
                  decoration: BoxDecoration(
                      color: primary
                          ? AppTheme.accentCoral
                          : const Color(0xFFF1EEFA),
                      borderRadius: BorderRadius.circular(13)),
                  child: Icon(icon,
                      size: 19,
                      color: primary ? Colors.white : const Color(0xFF5B3D91))),
              const SizedBox(width: 13),
              Expanded(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                    Text(title,
                        style: GoogleFonts.inter(
                            fontSize: 14, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 3),
                    Text(subtitle,
                        style: GoogleFonts.inter(
                            fontSize: 11.5, color: AppTheme.mutedText))
                  ])),
              Icon(done ? LucideIcons.circleCheckBig : LucideIcons.chevronRight,
                  size: 19,
                  color:
                      done ? const Color(0xFF16A34A) : const Color(0xFF94A3B8)),
            ]),
          ),
        ),
      );
}
