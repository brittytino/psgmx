import 'package:flutter/painting.dart' show Color;

/// Optional parts of the product that the Placement Representative can switch
/// on or off in the web admin console.
enum OrgFeature {
  dailyFive('daily_five'),
  tasks('tasks'),
  codebox('codebox'),
  mockExams('mock_exams'),
  communication('communication'),
  knowledgeBrain('knowledge_brain'),
  interviewPatterns('interview_patterns'),
  aiSenior('ai_senior'),
  leetcode('leetcode'),
  squads('squads'),
  lineage('lineage'),
  community('community'),
  announcements('announcements'),
  birthdays('birthdays'),
  ecampus('ecampus', enabledByDefault: false);

  const OrgFeature(this.key, {this.enabledByDefault = true});

  /// Key under `features` in `get_public_settings()`.
  final String key;
  final bool enabledByDefault;
}

/// Names shown for each role. The access rules behind them are fixed; only the
/// wording is configurable.
class OrgLabels {
  final String superadmin;
  final String admin;
  final String teamLeader;
  final String student;
  final String alumni;
  final String faculty;
  final String hod;

  const OrgLabels({
    this.superadmin = 'Placement Representative',
    this.admin = 'Coordinator',
    this.teamLeader = 'Team Leader',
    this.student = 'Student',
    this.alumni = 'Alumni',
    this.faculty = 'Faculty',
    this.hod = 'Head of Department',
  });

  factory OrgLabels.fromMap(Map<String, dynamic> map) {
    const d = OrgLabels();
    return OrgLabels(
      superadmin: _text(map, 'superadmin', d.superadmin),
      admin: _text(map, 'admin', d.admin),
      teamLeader: _text(map, 'team_leader', d.teamLeader),
      student: _text(map, 'student', d.student),
      alumni: _text(map, 'alumni', d.alumni),
      faculty: _text(map, 'faculty', d.faculty),
      hod: _text(map, 'hod', d.hod),
    );
  }
}

/// How this institution identifies its members.
class OrgIdentity {
  final List<String> emailDomains;
  final String registerNumberLabel;
  final String registerNumberPattern;
  final String registerNumberExample;

  const OrgIdentity({
    this.emailDomains = const [],
    this.registerNumberLabel = 'Register number',
    this.registerNumberPattern = '',
    this.registerNumberExample = '',
  });

  factory OrgIdentity.fromMap(Map<String, dynamic> map) {
    const d = OrgIdentity();
    final domains = map['email_domains'];
    return OrgIdentity(
      emailDomains: domains is List
          ? domains
              .map((e) => e.toString().trim().toLowerCase())
              .where((e) => e.isNotEmpty)
              .toList(growable: false)
          : const [],
      registerNumberLabel:
          _text(map, 'register_number_label', d.registerNumberLabel),
      registerNumberPattern: _text(map, 'register_number_pattern', ''),
      registerNumberExample: _text(map, 'register_number_example', ''),
    );
  }

  /// Example address for the sign-in field.
  String get emailHint => emailDomains.isEmpty
      ? 'you@example.com'
      : 'you@${emailDomains.first.replaceFirst('@', '')}';

  /// Whether [value] looks like one of this institution's register numbers.
  /// With no pattern, or a pattern Dart cannot read, any value is accepted: the
  /// server has the final say.
  bool isValidRegisterNumber(String value) {
    final candidate = value.trim();
    if (candidate.isEmpty) return false;
    if (registerNumberPattern.isEmpty) return true;
    try {
      return RegExp(registerNumberPattern, caseSensitive: false)
          .hasMatch(candidate);
    } on FormatException {
      return true;
    }
  }
}

/// Everything about the institution that the app shows, read from
/// `get_public_settings()`. The defaults are neutral, so the app is usable
/// before the first successful fetch.
class OrgSettings {
  final String appName;
  final String shortName;
  final String tagline;
  final String logoUrl;
  final Color? primaryColor;
  final String supportEmail;
  final String footerText;

  final String institutionName;
  final String department;
  final String programme;
  final String website;

  final OrgIdentity identity;
  final OrgLabels labels;

  final String privacyPolicy;
  final String termsOfUse;
  final String communityDisclaimer;

  final String androidUrl;
  final String iosUrl;

  final Map<String, bool> _features;

  const OrgSettings({
    this.appName = 'Placement Platform',
    this.shortName = 'Placement',
    this.tagline = 'Prepare together. Get placed.',
    this.logoUrl = '',
    this.primaryColor,
    this.supportEmail = '',
    this.footerText = '',
    this.institutionName = '',
    this.department = '',
    this.programme = '',
    this.website = '',
    this.identity = const OrgIdentity(),
    this.labels = const OrgLabels(),
    this.privacyPolicy = '',
    this.termsOfUse = '',
    this.communityDisclaimer = _defaultDisclaimer,
    this.androidUrl = '',
    this.iosUrl = '',
    Map<String, bool> features = const {},
  }) : _features = features;

  static const _defaultDisclaimer =
      'Community information only. This is not an official placement drive; '
      'confirm every opportunity with your placement office.';

  /// Placeholder the database uses until setup is finished. Never shown.
  static const _unsetInstitution = 'Your Institution';

  factory OrgSettings.fromMap(Map<String, dynamic> map) {
    const d = OrgSettings();
    final branding = _section(map, 'branding');
    final institution = _section(map, 'institution');
    final legal = _section(map, 'legal');
    final landing = _section(map, 'landing');
    final name = _text(institution, 'name', '');
    return OrgSettings(
      appName: _text(branding, 'app_name', d.appName),
      shortName: _text(branding, 'short_name', d.shortName),
      tagline: _text(branding, 'tagline', d.tagline),
      logoUrl: _text(branding, 'logo_url', ''),
      primaryColor: parseHexColor(_text(branding, 'primary_color', '')),
      supportEmail: _text(branding, 'support_email', ''),
      footerText: _text(branding, 'footer_text', ''),
      institutionName: name == _unsetInstitution ? '' : name,
      department: _text(institution, 'department', ''),
      programme: _text(institution, 'programme', ''),
      website: _text(institution, 'website', ''),
      identity: OrgIdentity.fromMap(_section(map, 'identity')),
      labels: OrgLabels.fromMap(_section(map, 'labels')),
      privacyPolicy: _text(legal, 'privacy_policy', ''),
      termsOfUse: _text(legal, 'terms_of_use', ''),
      communityDisclaimer:
          _text(legal, 'community_disclaimer', _defaultDisclaimer),
      androidUrl: _text(landing, 'android_url', ''),
      iosUrl: _text(landing, 'ios_url', ''),
      features: {
        for (final entry in _section(map, 'features').entries)
          if (entry.value is bool) entry.key: entry.value as bool,
      },
    );
  }

  bool isEnabled(OrgFeature feature) =>
      _features[feature.key] ?? feature.enabledByDefault;

  /// "Department · Institution", using whichever parts are configured.
  String get institutionLine => [department, institutionName]
      .where((part) => part.isNotEmpty)
      .join(' · ');
}

/// Parses `#RRGGBB`. Returns null for anything else.
Color? parseHexColor(String value) {
  final match = RegExp(r'^#?([0-9a-fA-F]{6})$').firstMatch(value.trim());
  if (match == null) return null;
  return Color(0xFF000000 | int.parse(match.group(1)!, radix: 16));
}

Map<String, dynamic> _section(Map<String, dynamic> map, String key) {
  final value = map[key];
  return value is Map ? Map<String, dynamic>.from(value) : const {};
}

String _text(Map<String, dynamic> map, String key, String fallback) {
  final value = map[key];
  if (value is! String) return fallback;
  final trimmed = value.trim();
  return trimmed.isEmpty ? fallback : trimmed;
}
