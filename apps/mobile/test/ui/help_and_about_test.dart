import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:provider/provider.dart';
import 'package:psgmx_mobile/providers/org_settings_provider.dart';
import 'package:psgmx_mobile/ui/profile/credits_screen.dart';
import 'package:psgmx_mobile/ui/profile/help_support_screen.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<void> _show(
    WidgetTester tester, Widget screen, Map<String, Object> settings) async {
  final provider = OrgSettingsProvider(fetch: () async => settings);
  await provider.refresh();
  await tester.pumpWidget(ChangeNotifierProvider.value(
    value: provider,
    child: MaterialApp(home: screen),
  ));
  await tester.pump();
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
    PackageInfo.setMockInitialValues(
      appName: '',
      packageName: '',
      version: '1.2.3',
      buildNumber: '4',
      buildSignature: '',
    );
  });

  testWidgets('help offers email only when an address is configured',
      (tester) async {
    await _show(tester, const HelpSupportScreen(), const {});
    expect(find.text('Report a problem'), findsOneWidget);
    expect(find.text('Send an email'), findsNothing);

    await _show(tester, const HelpSupportScreen(), const {
      'branding': {'support_email': 'help@example.edu'},
    });
    expect(find.text('help@example.edu'), findsOneWidget);
  });

  testWidgets('about shows the configured names', (tester) async {
    await _show(tester, const CreditsScreen(), const {
      'branding': {'app_name': 'Career Hub'},
      'institution': {'name': 'Example College'},
      'features': {'daily_five': false},
    });
    expect(find.text('Career Hub'), findsOneWidget);
    expect(find.text('Example College'), findsOneWidget);
    expect(find.text('Daily Five'), findsNothing);
    expect(tester.takeException(), isNull);
  });
}
