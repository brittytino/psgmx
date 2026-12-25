import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/theme/app_theme.dart';
import '../../models/org_settings.dart';
import '../../providers/org_settings_provider.dart';

/// About the app, using the institution's own name and settings.
class CreditsScreen extends StatelessWidget {
  const CreditsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final settings = context.watch<OrgSettingsProvider>().settings;
    return Scaffold(
      backgroundColor: const Color(0xFFF7F8FA),
      appBar: AppBar(
        backgroundColor: const Color(0xFFF7F8FA),
        elevation: 0,
        leading: IconButton(
          tooltip: 'Back',
          icon: const Icon(LucideIcons.chevronLeft),
          onPressed: () => context.pop(),
        ),
        title: Text('About',
            style: GoogleFonts.sora(fontSize: 18, fontWeight: FontWeight.w800)),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 40),
        children: [
          _AppHeader(settings: settings),
          const SizedBox(height: 24),
          Text('One connected preparation loop',
              style:
                  GoogleFonts.sora(fontSize: 18, fontWeight: FontWeight.w800)),
          const SizedBox(height: 4),
          Text('Practise, reflect, and take the next useful step.',
              style: GoogleFonts.inter(
                  fontSize: 13, height: 1.4, color: AppTheme.mutedText)),
          const SizedBox(height: 12),
          if (settings.isEnabled(OrgFeature.dailyFive))
            const _FeatureTile(
              icon: LucideIcons.target,
              title: 'Daily Five',
              message: 'Five questions a day that show where to focus next.',
            ),
          if (settings.isEnabled(OrgFeature.aiSenior))
            const _FeatureTile(
              icon: LucideIcons.bot,
              title: 'AI Senior',
              message:
                  'Personal coaching online, with useful guidance offline.',
            ),
          const _FeatureTile(
            icon: LucideIcons.activity,
            title: 'Progress that means something',
            message: 'Readiness comes from recent evidence, not empty points.',
          ),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(17),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF4ED),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: const Color(0xFFFFD4BF)),
            ),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Icon(LucideIcons.shieldCheck,
                  color: AppTheme.accentCoral, size: 22),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  settings.communityDisclaimer,
                  style: GoogleFonts.inter(
                      fontSize: 13,
                      height: 1.45,
                      color: const Color(0xFF7C5B4A)),
                ),
              ),
            ]),
          ),
          const SizedBox(height: 24),
          FutureBuilder<PackageInfo>(
            future: PackageInfo.fromPlatform(),
            builder: (context, snapshot) => _InfoRow(
              icon: LucideIcons.badgeInfo,
              label: 'Installed version',
              value: snapshot.hasData
                  ? '${snapshot.data!.version} (${snapshot.data!.buildNumber})'
                  : 'Checking…',
            ),
          ),
          const SizedBox(height: 10),
          _InfoRow(
            icon: LucideIcons.lifeBuoy,
            label: 'Found a problem?',
            value: 'Get help',
            onTap: () => context.push('/help-support'),
          ),
          if (settings.website.isNotEmpty) ...[
            const SizedBox(height: 10),
            _InfoRow(
              icon: LucideIcons.globe,
              label: 'Website',
              value: Uri.tryParse(settings.website)?.host ?? settings.website,
              onTap: () => _openWebsite(context, settings.website),
            ),
          ],
          const SizedBox(height: 10),
          _InfoRow(
            icon: LucideIcons.scrollText,
            label: 'Open-source licences',
            value: 'View',
            onTap: () => showLicensePage(
                context: context, applicationName: settings.appName),
          ),
          if (settings.footerText.isNotEmpty) ...[
            const SizedBox(height: 28),
            Text(settings.footerText,
                textAlign: TextAlign.center,
                style:
                    GoogleFonts.inter(fontSize: 12, color: AppTheme.mutedText)),
          ],
        ],
      ),
    );
  }

  Future<void> _openWebsite(BuildContext context, String website) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final opened = await launchUrl(Uri.parse(website),
          mode: LaunchMode.externalApplication);
      if (opened) return;
    } catch (_) {
      // Reported below.
    }
    messenger.showSnackBar(
        SnackBar(content: Text('Could not open the page. Visit $website')));
  }
}

class _AppHeader extends StatelessWidget {
  final OrgSettings settings;
  const _AppHeader({required this.settings});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(22),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [Color(0xFF20163D), Color(0xFF613390)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
          borderRadius: BorderRadius.circular(26),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF5B2A86).withValues(alpha: .2),
              blurRadius: 22,
              offset: const Offset(0, 10),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(18),
                child: Image.asset('assets/images/logo.png',
                    width: 58, height: 58, cacheWidth: 174),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Text(settings.appName,
                    style: GoogleFonts.sora(
                        fontSize: 22,
                        fontWeight: FontWeight.w900,
                        color: Colors.white)),
              ),
            ]),
            const SizedBox(height: 20),
            Text(
              settings.tagline,
              style: GoogleFonts.inter(
                  fontSize: 15,
                  height: 1.55,
                  color: Colors.white,
                  fontWeight: FontWeight.w600),
            ),
            if (settings.institutionLine.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(settings.institutionLine,
                  style:
                      GoogleFonts.inter(fontSize: 13, color: Colors.white70)),
            ],
          ],
        ),
      );
}

class _FeatureTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String message;
  const _FeatureTile(
      {required this.icon, required this.title, required this.message});

  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(19),
          border: Border.all(color: AppTheme.cardBorder),
        ),
        child: Row(children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: AppTheme.accentCoral.withValues(alpha: .09),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(icon, color: AppTheme.accentCoral, size: 21),
          ),
          const SizedBox(width: 13),
          Expanded(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title,
                  style: GoogleFonts.inter(
                      fontSize: 14, fontWeight: FontWeight.w800)),
              const SizedBox(height: 3),
              Text(message,
                  style: GoogleFonts.inter(
                      fontSize: 12, height: 1.4, color: AppTheme.mutedText)),
            ]),
          ),
        ]),
      );
}

class _InfoRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final VoidCallback? onTap;
  const _InfoRow(
      {required this.icon,
      required this.label,
      required this.value,
      this.onTap});

  @override
  Widget build(BuildContext context) => Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(17),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(17),
          child: Container(
            padding: const EdgeInsets.all(15),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(17),
              border: Border.all(color: AppTheme.cardBorder),
            ),
            child: Row(children: [
              Icon(icon, size: 20, color: AppTheme.accentCoral),
              const SizedBox(width: 12),
              Expanded(
                child: Text(label,
                    style: GoogleFonts.inter(
                        fontSize: 13, fontWeight: FontWeight.w700)),
              ),
              Flexible(
                child: Text(value,
                    textAlign: TextAlign.end,
                    overflow: TextOverflow.ellipsis,
                    style: GoogleFonts.inter(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: onTap == null
                            ? AppTheme.mutedText
                            : AppTheme.accentCoral)),
              ),
              if (onTap != null) ...[
                const SizedBox(width: 5),
                Icon(LucideIcons.chevronRight,
                    size: 15, color: AppTheme.accentCoral),
              ],
            ]),
          ),
        ),
      );
}
