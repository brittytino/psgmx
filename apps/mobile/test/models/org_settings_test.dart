import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:psgmx_mobile/models/org_settings.dart';

void main() {
  test('uses neutral defaults when nothing is configured', () {
    final settings = OrgSettings.fromMap(const {});
    expect(settings.appName, 'Placement Platform');
    expect(settings.institutionLine, isEmpty);
    expect(settings.labels.superadmin, 'Placement Representative');
    expect(settings.labels.admin, 'Coordinator');
    expect(settings.identity.emailHint, 'you@example.com');
    expect(settings.communityDisclaimer, isNotEmpty);
    expect(settings.isEnabled(OrgFeature.dailyFive), isTrue);
    expect(settings.isEnabled(OrgFeature.ecampus), isFalse);
  });

  test('reads what the institution configured', () {
    final settings = OrgSettings.fromMap(const {
      'branding': {
        'app_name': ' Career Hub ',
        'primary_color': '#123abc',
        'support_email': 'help@example.edu',
      },
      'institution': {'name': 'Example College', 'department': 'Computing'},
      'labels': {'admin': 'Volunteer', 'team_leader': 'Captain'},
      'features': {
        'squads': false,
        'ecampus': true,
        'auto_mock_exams': true,
        'added_later': false,
      },
      'identity': {
        'email_domains': ['@Students.Example.edu'],
        'register_number_label': 'Roll number',
      },
    });
    expect(settings.appName, 'Career Hub');
    expect(settings.primaryColor, const Color(0xFF123ABC));
    expect(settings.supportEmail, 'help@example.edu');
    expect(settings.institutionLine, 'Computing · Example College');
    expect(settings.labels.admin, 'Volunteer');
    expect(settings.labels.teamLeader, 'Captain');
    expect(settings.labels.student, 'Student');
    expect(settings.isEnabled(OrgFeature.squads), isFalse);
    expect(settings.isEnabled(OrgFeature.ecampus), isTrue);
    expect(settings.identity.emailHint, 'you@students.example.edu');
    expect(settings.identity.registerNumberLabel, 'Roll number');
  });

  test('ignores blank and malformed values', () {
    final settings = OrgSettings.fromMap(const {
      'branding': {'app_name': '  ', 'primary_color': 'orange'},
      'institution': {'name': 'Your Institution'},
      'features': {'daily_five': 'no'},
      'identity': 'broken',
      'labels': null,
    });
    expect(settings.appName, 'Placement Platform');
    expect(settings.primaryColor, isNull);
    expect(settings.institutionName, isEmpty);
    expect(settings.isEnabled(OrgFeature.dailyFive), isTrue);
    expect(settings.identity.registerNumberLabel, 'Register number');
  });

  test('register number check follows the configured pattern', () {
    const identity = OrgIdentity(registerNumberPattern: r'^[0-9]{2}[A-Z]{2}$');
    expect(identity.isValidRegisterNumber(' 12ab '), isTrue);
    expect(identity.isValidRegisterNumber('12345'), isFalse);
    expect(identity.isValidRegisterNumber(''), isFalse);
    expect(const OrgIdentity().isValidRegisterNumber('anything'), isTrue);
    expect(
        const OrgIdentity(registerNumberPattern: '(')
            .isValidRegisterNumber('anything'),
        isTrue);
  });
}
