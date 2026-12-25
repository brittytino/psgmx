import 'package:flutter_test/flutter_test.dart';
import 'package:psgmx_mobile/models/user_access.dart';
import 'package:psgmx_mobile/models/user_permission.dart';

void main() {
  test('a member without a grant has no access', () {
    for (final access in [UserAccess.none, UserAccess.fromMap(const {})]) {
      expect(access.isSuperadmin, isFalse);
      expect(access.isAdmin, isFalse);
      expect(UserPermission.values.where(access.can), isEmpty);
    }
  });

  test('a coordinator gets only the permissions that were granted', () {
    final access = UserAccess.fromMap(const {
      'is_superadmin': false,
      'is_admin': true,
      'all_batches': false,
      'permissions': ['publish_announcements', 'added_in_a_later_version'],
    });
    expect(access.isAdmin, isTrue);
    expect(access.permissions, {UserPermission.publishAnnouncements});
    expect(access.can(UserPermission.manageMembers), isFalse);
  });

  test('only an administrator of every batch addresses everyone', () {
    expect(const UserAccess(isAdmin: true).targetBatchId('own'), 'own');
    expect(
        const UserAccess(isAdmin: true, allBatches: true).targetBatchId('own'),
        isNull);
  });
}
