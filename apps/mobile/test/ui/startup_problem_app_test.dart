import 'package:flutter_test/flutter_test.dart';
import 'package:psgmx_mobile/ui/startup/startup_problem_app.dart';

void main() {
  testWidgets('names the build settings that are missing', (tester) async {
    await tester.pumpWidget(
        StartupProblemApp.missingConfiguration(const ['WEB_APP_URL']));
    expect(find.textContaining('WEB_APP_URL'), findsOneWidget);
    expect(find.textContaining('SUPABASE_URL'), findsNothing);
  });
}
