import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:psgmx_mobile/ui/train/communication_practice_screen.dart';

Future<void> _show(WidgetTester tester, Map<String, dynamic> result) =>
    tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: CommunicationResultCard(result: result, seconds: 75),
      ),
    ));

void main() {
  testWidgets('a recording without scores shows the reason and no numbers',
      (tester) async {
    await _show(tester, const {
      'transcript': null,
      'scores': null,
      'model_used': null,
      'message': 'Your recording was saved.',
    });
    expect(find.text('Recording saved · 01:15'), findsOneWidget);
    expect(find.text('Your recording was saved.'), findsOneWidget);
    expect(find.byType(Chip), findsNothing);
    expect(find.text('TRANSCRIPT'), findsNothing);
  });

  testWidgets('a missing filler count is left out', (tester) async {
    await _show(tester, const {
      'transcript': 'Hello',
      'scores': {
        'clarity_score': 7,
        'structure_score': 6,
        'relevance_score': 8,
        'filler_word_count': null,
        'brief_feedback': 'Clear.',
        'suggested_improvement': '',
      },
    });
    expect(find.text('Clarity: 7/10'), findsOneWidget);
    expect(find.textContaining('Fillers'), findsNothing);
    expect(find.textContaining('Next attempt'), findsNothing);
    expect(find.text('Hello'), findsOneWidget);
  });
}
