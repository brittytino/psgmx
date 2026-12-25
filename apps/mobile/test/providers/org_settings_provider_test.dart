import 'package:flutter_test/flutter_test.dart';
import 'package:psgmx_mobile/models/org_settings.dart';
import 'package:psgmx_mobile/providers/org_settings_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _live = {
  'branding': {'app_name': 'Career Hub'},
  'features': {'squads': false},
};

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('live settings are kept for the next, possibly offline, start',
      () async {
    final online = OrgSettingsProvider(fetch: () async => _live);
    await online.refresh();
    expect(online.settings.appName, 'Career Hub');

    final offline =
        OrgSettingsProvider(fetch: () async => throw Exception('offline'));
    await offline.loadCached();
    await offline.refresh();
    expect(offline.settings.appName, 'Career Hub');
    expect(offline.isEnabled(OrgFeature.squads), isFalse);
  });

  test('first start without a connection uses the defaults', () async {
    final provider =
        OrgSettingsProvider(fetch: () async => throw Exception('offline'));
    await provider.loadCached();
    await provider.refresh();
    expect(provider.settings.appName, 'Placement Platform');
  });

  test('refreshes at most once per interval unless forced', () async {
    var calls = 0;
    final provider = OrgSettingsProvider(fetch: () async {
      calls++;
      return _live;
    });
    await provider.refresh();
    await provider.refresh();
    expect(calls, 1);
    await provider.refresh(force: true);
    expect(calls, 2);
  });
}
