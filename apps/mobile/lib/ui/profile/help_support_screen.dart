import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:provider/provider.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/supabase_config.dart';
import '../../core/theme/app_dimens.dart';
import '../../core/theme/app_theme.dart';
import '../../models/org_settings.dart';
import '../../providers/org_settings_provider.dart';
import '../../providers/user_provider.dart';
import '../widgets/premium_card.dart';

/// Answers to common questions, and ways to reach the placement team.
class HelpSupportScreen extends StatelessWidget {
  const HelpSupportScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final settings = context.watch<OrgSettingsProvider>().settings;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          'Help & support',
          style: GoogleFonts.sora(fontWeight: FontWeight.w600),
        ),
        centerTitle: false,
      ),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.screenPadding),
        children: [
          _buildContactOptions(context, settings),
          const SizedBox(height: AppSpacing.xl),
          const _SectionTitle('Frequently asked questions'),
          const SizedBox(height: AppSpacing.md),
          for (final (question, answer) in _faqs(settings))
            _FaqItem(question: question, answer: answer),
          const SizedBox(height: AppSpacing.xl),
          const _SectionTitle('What is in the app'),
          const SizedBox(height: AppSpacing.md),
          for (final (icon, title, description) in _guide(settings))
            _GuideItem(icon: icon, title: title, description: description),
          const SizedBox(height: AppSpacing.xl),
          const _SectionTitle('Who can do what'),
          const SizedBox(height: AppSpacing.md),
          for (final (role, access) in _roles(settings))
            _RoleItem(role: role, access: access),
          const SizedBox(height: AppSpacing.xl),
          _buildAppInfo(context, settings),
          const SizedBox(height: AppSpacing.xxl),
        ],
      ),
    );
  }

  Widget _buildContactOptions(BuildContext context, OrgSettings settings) {
    return Column(
      children: [
        _ContactOption(
          icon: Icons.bug_report_outlined,
          color: Colors.orange,
          title: 'Report a problem',
          subtitle: 'Something is broken or shows the wrong information',
          onTap: () => _openRequest(
            context,
            title: 'Report a problem',
            hint: 'What were you doing, and what happened instead?',
            caseType: 'technical',
            caseTitle: 'Problem reported from the app',
          ),
        ),
        const SizedBox(height: 12),
        _ContactOption(
          icon: Icons.support_agent_rounded,
          color: Colors.purple,
          title: 'Ask your department',
          subtitle: 'Questions, corrections and suggestions',
          onTap: () => _openRequest(
            context,
            title: 'Ask your department',
            hint: 'What do you need?',
            caseType: 'student_request',
            caseTitle: 'Request from the app',
          ),
        ),
        if (settings.supportEmail.isNotEmpty) ...[
          const SizedBox(height: 12),
          _ContactOption(
            icon: Icons.email_outlined,
            color: Colors.blue,
            title: 'Send an email',
            subtitle: settings.supportEmail,
            onTap: () => _launchEmail(context, settings),
          ),
        ],
      ],
    );
  }

  List<(String, String)> _faqs(OrgSettings settings) => [
        if (settings.isEnabled(OrgFeature.leetcode)) ...[
          (
            'How do I update my LeetCode username?',
            'Open You, then Connected services, and edit your LeetCode username. Your stats sync on a schedule and count towards the Coding dimension of your readiness score.',
          ),
          (
            'Why is my LeetCode data not showing?',
            'Check that the username is right and that your LeetCode profile is public, then wait for the next scheduled sync.',
          ),
        ],
        (
          'How is my readiness score calculated?',
          'The server works it out from your activity in dimensions such as Coding, Core CS and Communication. It is never self-reported. Older evidence counts for less, so regular practice keeps the score up.',
        ),
        if (settings.isEnabled(OrgFeature.dailyFive))
          (
            'Why did my Daily Five streak not update?',
            'The server updates streaks and XP once it has graded your answers, not when you open the app. If you finished a set and it still does not show, pull to refresh.',
          ),
        (
          'How do I receive notifications?',
          'Allow notifications for ${settings.appName} in your phone settings. Choose which ones you receive in You, then Settings.',
        ),
        if (settings.isEnabled(OrgFeature.ecampus))
          (
            'How accurate is my campus attendance?',
            'It is read from your college portal with the credentials you entered, and refreshed when it syncs. If something looks wrong, check the portal: that is the official record.',
          ),
      ];

  List<(IconData, String, String)> _guide(OrgSettings settings) => [
        (
          Icons.dashboard_rounded,
          'Today',
          'Your best next action and anything urgent.',
        ),
        (
          Icons.fitness_center_rounded,
          'Train',
          'Practice that feeds your readiness score.',
        ),
        (
          Icons.analytics_rounded,
          'Progress',
          'Your readiness score, broken down by dimension.',
        ),
        if (settings.isEnabled(OrgFeature.community))
          (
            Icons.groups_rounded,
            'Community',
            'Updates and posts from your batch, seniors and alumni.',
          ),
        if (settings.isEnabled(OrgFeature.ecampus))
          (
            Icons.school_rounded,
            'Campus',
            'Your attendance and weekly timetable from the college portal.',
          ),
      ];

  List<(String, List<String>)> _roles(OrgSettings settings) => [
        (
          settings.labels.student,
          const [
            'Practice, track progress and take part in the community',
            'See their own readiness score and history',
          ],
        ),
        (
          settings.labels.admin,
          const [
            'Everything a student has',
            'The admin tools they have been given access to, for their batch',
          ],
        ),
        (
          settings.labels.superadmin,
          const [
            'Everything a coordinator has, for every batch',
            'Members, roles, features and all platform settings',
          ],
        ),
      ];

  Widget _buildAppInfo(BuildContext context, OrgSettings settings) {
    final muted = GoogleFonts.inter(fontSize: 11, color: AppTheme.mutedText);
    return PremiumCard(
      child: Column(
        children: [
          Text(
            settings.appName,
            style: GoogleFonts.sora(fontSize: 14, fontWeight: FontWeight.bold),
          ),
          if (settings.institutionLine.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(settings.institutionLine,
                textAlign: TextAlign.center, style: muted),
          ],
          const SizedBox(height: 8),
          FutureBuilder<PackageInfo>(
            future: PackageInfo.fromPlatform(),
            builder: (context, snapshot) => Text(
              snapshot.hasData
                  ? 'Version ${snapshot.data!.version} (${snapshot.data!.buildNumber})'
                  : 'Checking installed version…',
              style: muted,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            alignment: WrapAlignment.center,
            children: [
              TextButton(
                onPressed: () => _openWebPage(context, 'privacy'),
                child: const Text('Privacy policy'),
              ),
              TextButton(
                onPressed: () => _openWebPage(context, 'terms'),
                child: const Text('Terms of use'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  void _openRequest(
    BuildContext context, {
    required String title,
    required String hint,
    required String caseType,
    required String caseTitle,
  }) {
    showDialog<void>(
      context: context,
      builder: (_) => _SupportRequestDialog(
        title: title,
        hint: hint,
        caseType: caseType,
        caseTitle: caseTitle,
      ),
    );
  }

  Future<void> _openWebPage(BuildContext context, String page) async {
    final messenger = ScaffoldMessenger.of(context);
    final uri = Uri.parse('${SupabaseConfig.webAppUrl}/$page');
    if (!await _open(uri)) {
      messenger.showSnackBar(
          SnackBar(content: Text('Could not open the page. Visit $uri')));
    }
  }

  Future<void> _launchEmail(BuildContext context, OrgSettings settings) async {
    final messenger = ScaffoldMessenger.of(context);
    final uri = Uri(
      scheme: 'mailto',
      path: settings.supportEmail,
      // Uri.queryParameters would encode spaces as "+", which mail apps show.
      query: 'subject=${Uri.encodeComponent('${settings.appName} support')}',
    );
    if (!await _open(uri)) {
      messenger.showSnackBar(SnackBar(
          content: Text(
              'No email app found. Write to ${settings.supportEmail} instead.')));
    }
  }

  static Future<bool> _open(Uri uri) async {
    try {
      return await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      return false;
    }
  }
}

/// Sends a private request to the department as a support case.
class _SupportRequestDialog extends StatefulWidget {
  final String title;
  final String hint;
  final String caseType;
  final String caseTitle;

  const _SupportRequestDialog({
    required this.title,
    required this.hint,
    required this.caseType,
    required this.caseTitle,
  });

  @override
  State<_SupportRequestDialog> createState() => _SupportRequestDialogState();
}

class _SupportRequestDialogState extends State<_SupportRequestDialog> {
  final _controller = TextEditingController();
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final message = _controller.text.trim();
    final userId = context.read<UserProvider>().currentUser?.uid;
    if (message.isEmpty || userId == null) {
      setState(() => _error = 'Write a short description first.');
      return;
    }
    final messenger = ScaffoldMessenger.of(context);
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await Supabase.instance.client.from('support_cases').insert({
        'student_id': userId,
        'created_by': userId,
        'case_type': widget.caseType,
        'title': widget.caseTitle,
        'context': message,
      });
      if (!mounted) return;
      Navigator.of(context).pop();
      messenger.showSnackBar(
          const SnackBar(content: Text('Sent to your department.')));
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _sending = false;
        _error = 'Could not send it. Check your connection and try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
        title: Text(widget.title,
            style: GoogleFonts.sora(fontWeight: FontWeight.bold)),
        content: TextField(
          controller: _controller,
          autofocus: true,
          minLines: 3,
          maxLines: 6,
          maxLength: 2000,
          decoration: InputDecoration(
            hintText: widget.hint,
            hintMaxLines: 3,
            errorText: _error,
            errorMaxLines: 2,
            border: const OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: _sending ? null : () => Navigator.of(context).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: _sending ? null : _send,
            child: Text(_sending ? 'Sending…' : 'Send'),
          ),
        ],
      );
}

class _SectionTitle extends StatelessWidget {
  final String title;
  const _SectionTitle(this.title);

  @override
  Widget build(BuildContext context) => Text(
        title,
        style: GoogleFonts.sora(fontSize: 14, fontWeight: FontWeight.bold),
      );
}

class _ContactOption extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  const _ContactOption({
    required this.icon,
    required this.color,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) => PremiumCard(
        onTap: onTap,
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, color: color, size: 18),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title,
                      style: GoogleFonts.sora(
                          fontWeight: FontWeight.w600, fontSize: 13)),
                  const SizedBox(height: 4),
                  Text(subtitle,
                      style: GoogleFonts.inter(
                          fontSize: 11, color: AppTheme.mutedText)),
                ],
              ),
            ),
            const SizedBox(width: 8),
            const Icon(Icons.arrow_forward_ios, size: 12, color: Colors.grey),
          ],
        ),
      );
}

class _FaqItem extends StatelessWidget {
  final String question;
  final String answer;
  const _FaqItem({required this.question, required this.answer});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: PremiumCard(
          padding: EdgeInsets.zero,
          child: ExpansionTile(
            tilePadding:
                const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            shape: const RoundedRectangleBorder(side: BorderSide.none),
            collapsedShape: const RoundedRectangleBorder(side: BorderSide.none),
            title: Text(question,
                style: GoogleFonts.inter(
                    fontSize: 13, fontWeight: FontWeight.w600)),
            children: [
              Text(answer,
                  style: GoogleFonts.inter(
                      fontSize: 12, color: AppTheme.mutedText, height: 1.5)),
            ],
          ),
        ),
      );
}

class _GuideItem extends StatelessWidget {
  final IconData icon;
  final String title;
  final String description;
  const _GuideItem({
    required this.icon,
    required this.title,
    required this.description,
  });

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: PremiumCard(
          child: Row(
            children: [
              Icon(icon, color: Theme.of(context).primaryColor),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        style: GoogleFonts.sora(
                            fontSize: 13, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 2),
                    Text(description,
                        style: GoogleFonts.inter(
                            fontSize: 11, color: AppTheme.mutedText)),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
}

class _RoleItem extends StatelessWidget {
  final String role;
  final List<String> access;
  const _RoleItem({required this.role, required this.access});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: PremiumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(role,
                  style: GoogleFonts.sora(
                      fontSize: 13, fontWeight: FontWeight.w600)),
              const SizedBox(height: 8),
              for (final item in access)
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(Icons.check_circle,
                          color: Theme.of(context).primaryColor, size: 14),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(item,
                            style: GoogleFonts.inter(
                                fontSize: 12, color: AppTheme.mutedText)),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      );
}
