import 'package:flutter_test/flutter_test.dart';
import 'package:psgmx_mobile/core/app_router.dart';
import 'package:psgmx_mobile/models/org_settings.dart';

void main() {
  test('pages of a feature that is off are not reachable', () {
    const settings = OrgSettings(features: {'daily_five': false});
    expect(AppRouter.isRouteEnabled('/train/daily-five', settings), isFalse);
    expect(AppRouter.isRouteEnabled('/train/communication', settings), isTrue);
    expect(AppRouter.isRouteEnabled('/campus', settings), isFalse);
  });

  test('a shared page stays while one of its features is on', () {
    const one = OrgSettings(features: {'codebox': false});
    const none = OrgSettings(features: {'codebox': false, 'mock_exams': false});
    expect(AppRouter.isRouteEnabled('/train/deep-work', one), isTrue);
    expect(AppRouter.isRouteEnabled('/train/deep-work', none), isFalse);
  });

  test('pages without a feature are always reachable', () {
    const settings = OrgSettings();
    expect(AppRouter.isRouteEnabled('/settings', settings), isTrue);
    expect(AppRouter.isRouteEnabled('/help-support', settings), isTrue);
  });
}
