import 'package:flutter_test/flutter_test.dart';
import 'package:psgmx_mobile/models/app_user.dart';

void main() {
  test('a batch that is being onboarded gets the junior experience', () {
    final user = AppUser.fromMap({
      'id': 'student-id',
      'email': 'student@example.com',
      'reg_no': '2026001',
      'name': 'Student',
      'roles': {'isStudent': true},
      'batches': {'status': 'pending_onboarding'},
    });
    expect(user.isActiveJunior, isTrue);
    expect(user.isActiveSenior, isFalse);
  });

  test('an active senior batch gets the senior experience', () {
    final user = AppUser.fromMap({
      'id': 'student-id',
      'email': 'student@example.com',
      'reg_no': '2025001',
      'name': 'Student',
      'roles': {'isStudent': true},
      'batches': {'status': 'active_senior'},
    });
    expect(user.isActiveSenior, isTrue);
    expect(user.isActiveJunior, isFalse);
  });

  test('connected GitHub profile survives profile hydration', () {
    final user = AppUser.fromMap({
      'id': 'student-id',
      'email': 'student@example.com',
      'reg_no': '2025001',
      'name': 'Student',
      'roles': {'isStudent': true},
      'github_url': 'https://github.com/example-student',
      'batches': {'status': 'active_senior'},
    });

    expect(user.githubUrl, 'https://github.com/example-student');
    expect(user.toMap()['github_url'], 'https://github.com/example-student');
  });
}
