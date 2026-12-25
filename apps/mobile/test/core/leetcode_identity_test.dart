import 'package:flutter_test/flutter_test.dart';
import 'package:psgmx_mobile/core/leetcode_identity.dart';

void main() {
  test('accepts a LeetCode username entered in the app', () {
    expect(LeetCodeIdentity.requireValid('sample_user'), 'sample_user');
  });

  test('extracts username from a LeetCode profile URL', () {
    expect(
      LeetCodeIdentity.requireValid('https://leetcode.com/u/sample-user/'),
      'sample-user',
    );
  });

  test('rejects values that cannot be LeetCode identities', () {
    expect(
      () => LeetCodeIdentity.requireValid('not a username'),
      throwsFormatException,
    );
  });
}
