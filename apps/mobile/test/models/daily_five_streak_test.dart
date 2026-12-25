import 'package:flutter_test/flutter_test.dart';
import 'package:psgmx_mobile/models/daily_five.dart';

DailyFiveStreak _streak(DateTime? lastCompleted) => DailyFiveStreak(
      userId: 'student-id',
      currentStreak: 1,
      longestStreak: 1,
      freezesRemaining: 2,
      freezesResetMonth: '',
      lastCompletedDate: lastCompleted,
      updatedAt: DateTime.now(),
    );

void main() {
  test('today is the UTC day that the server records', () {
    final now = DateTime.now().toUtc();
    final serverDay = DateTime.parse(now.toIso8601String().substring(0, 10));
    expect(_streak(serverDay).completedToday, isTrue);
    expect(_streak(serverDay.subtract(const Duration(days: 1))).completedToday,
        isFalse);
    expect(_streak(null).completedToday, isFalse);
  });
}
