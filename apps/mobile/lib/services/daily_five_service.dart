import 'dart:math';
import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/daily_five.dart';
import 'readiness_score_service.dart';
import 'dart:convert';
import '../data/local_database.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:drift/drift.dart' as drift;
import 'package:shared_preferences/shared_preferences.dart';

/// Daily Five: today's question set, grading, streaks and freezes.
///
/// The server picks the questions and grades the answers. This client never
/// sees the correct options before submitting and never reports a score.
class DailyFiveService {
  final SupabaseClient _supabase;

  DailyFiveService(this._supabase);

  // ── Questions ──────────────────────────────────────────────────────────────

  static const _cachedSetKey = 'daily_five_cached_set';

  /// Identifies one member's set for one day. The server's day is UTC.
  static String _setKey(String userId) =>
      '$userId|${DateTime.now().toUtc().toIso8601String().substring(0, 10)}';

  /// Today's five questions, chosen by the server.
  ///
  /// When the server cannot be reached, the set downloaded earlier today is
  /// used, because those are the questions the answers will be graded against.
  /// Throws if there is no such set.
  Future<DailyFiveSession> fetchTodaysSession(String userId) async {
    try {
      final rows = await _supabase
          .rpc('get_daily_five_questions', params: {'p_user_id': userId});
      final questions = (rows as List)
          .map((r) => DailyFiveQuestion.fromMap(Map<String, dynamic>.from(r)))
          .toList();
      await _cacheTodaysSet(userId, questions);
      return DailyFiveSession(questions: questions);
    } on PostgrestException {
      // The server answered: already completed, or too few questions.
      rethrow;
    } catch (error) {
      debugPrint('[DailyFiveService] Questions unavailable: $error');
      final cached = await _readTodaysCachedSet(userId);
      if (cached.isEmpty) rethrow;
      return DailyFiveSession(questions: cached);
    }
  }

  Future<List<DailyFiveQuestion>> _readTodaysCachedSet(String userId) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      if (prefs.getString(_cachedSetKey) != _setKey(userId)) return const [];
      final rows = await localDb.select(localDb.dailyFiveCache).get();
      return [
        for (final row in rows)
          DailyFiveQuestion(
            id: row.id,
            questionText: row.questionText,
            options: (jsonDecode(row.optionsJson) as List)
                .map((option) => option.toString())
                .toList(),
            correctOption: row.correctOption == -1 ? null : row.correctOption,
            topic: row.topic,
            difficulty: row.difficulty,
            isActive: row.isActive,
          ),
      ];
    } catch (error) {
      debugPrint('[DailyFiveService] Cached questions unavailable: $error');
      return const [];
    }
  }

  Future<void> _cacheTodaysSet(
    String userId,
    List<DailyFiveQuestion> questions,
  ) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_cachedSetKey);
      await localDb.delete(localDb.dailyFiveCache).go(); // Clear old cache
      await localDb.batch((batch) {
        batch.insertAll(
          localDb.dailyFiveCache,
          questions.map((q) => DailyFiveCacheCompanion.insert(
                id: q.id,
                questionText: q.questionText,
                optionsJson: jsonEncode(q.options),
                // -1 sentinel: the Drift column is non-nullable and
                // q.correctOption is null here by design (server strips it
                // pre-submission) — see the read-side translation above.
                correctOption: q.correctOption ?? -1,
                topic: q.topic,
                difficulty: q.difficulty,
                isActive: drift.Value(q.isActive),
              )),
        );
      });
      await prefs.setString(_cachedSetKey, _setKey(userId));
    } catch (e) {
      debugPrint('[DailyFiveService] Questions could not be cached: $e');
    }
  }

  // ── Streak ─────────────────────────────────────────────────────────────────

  /// Fetches the current streak state for a user.
  Future<DailyFiveStreak?> fetchStreak(String userId) async {
    try {
      final response = await _supabase
          .from('daily_five_streaks')
          .select()
          .eq('user_id', userId)
          .maybeSingle();
      return response != null ? DailyFiveStreak.fromMap(response) : null;
    } catch (e) {
      debugPrint('[DailyFiveService] fetchStreak error: $e');
      return null;
    }
  }

  /// Submits the answers. `submit_daily_five_answers` grades them, records the
  /// attempt and moves the streak. Offline, they are queued until the device
  /// reconnects.
  Future<DailyFiveStreak> submitSession({
    required String userId,
    required Map<String, int> answersByQuestionId,
  }) async {
    final connectivityResult = await Connectivity().checkConnectivity();
    final isOffline = connectivityResult.contains(ConnectivityResult.none);

    if (isOffline) {
      debugPrint(
          '[DailyFiveService] Offline mode: queueing answers for server-side grading on reconnect');
      await localDb.into(localDb.syncQueue).insert(SyncQueueCompanion.insert(
            actionType: 'submit_daily_five',
            payloadJson: jsonEncode({
              'user_id': userId,
              'answers': answersByQuestionId,
            }),
          ));

      // Optimistic UI: bump the locally-cached streak count, but the real
      // accuracy is unknown until this syncs and is server-graded — no
      // client-side score to show here anymore (there's no answer key on
      // this device to compute one from).
      final cachedStreak = await localDb.select(localDb.offlineStreaks).get();
      if (cachedStreak.isNotEmpty) {
        final st = cachedStreak.first;
        return DailyFiveStreak(
          userId: st.userId,
          currentStreak: st.currentStreak + 1, // optimistic UI increment
          longestStreak: st.longestStreak,
          freezesRemaining: st.freezesRemaining,
          freezesResetMonth: st.freezesResetMonth,
          lastCompletedDate: DateTime.now().toUtc(),
          lastAccuracyRate: null, // pending server grading
          updatedAt: DateTime.now(),
        );
      } else {
        return DailyFiveStreak(
          userId: userId,
          currentStreak: 1,
          longestStreak: 1,
          freezesRemaining: 2,
          freezesResetMonth: 'offline',
          lastCompletedDate: DateTime.now().toUtc(),
          lastAccuracyRate: null,
          updatedAt: DateTime.now(),
        );
      }
    }

    final previousStreak = await fetchStreak(userId);

    final grading = await _supabase.rpc('submit_daily_five_answers', params: {
      'p_user_id': userId,
      'p_answers': answersByQuestionId,
    });

    // Dynamically update readiness score
    try {
      await ReadinessScoreService(_supabase).computeAndStore(userId);
    } catch (e) {
      debugPrint(
          '[DailyFiveService] Could not dynamically update readiness score: $e');
    }

    final updated = await fetchStreak(userId);

    // Cache the updated streak for next offline run
    if (updated != null) {
      try {
        await localDb
            .into(localDb.offlineStreaks)
            .insertOnConflictUpdate(OfflineStreaksCompanion.insert(
              userId: updated.userId,
              currentStreak: updated.currentStreak,
              longestStreak: updated.longestStreak,
              freezesRemaining: updated.freezesRemaining,
              freezesResetMonth: updated.freezesResetMonth,
              lastCompletedDate:
                  drift.Value(updated.lastCompletedDate?.toIso8601String()),
              lastAccuracyRate: drift.Value(updated.lastAccuracyRate),
              updatedAt: updated.updatedAt,
            ));
      } catch (e) {
        debugPrint('[DailyFiveService] Could not cache streak: $e');
      }
    }

    if (updated != null) return updated;

    // The grading transaction has already succeeded. A brief follow-up read
    // failure must not crash the completion screen or invite a duplicate
    // submission. Preserve a truthful local result until the next refresh.
    final gradingMap = grading is Map
        ? Map<String, dynamic>.from(grading)
        : const <String, dynamic>{};
    final accuracy =
        double.tryParse(gradingMap['accuracy_rate']?.toString() ?? '');
    final nextStreak = (previousStreak?.completedToday ?? false)
        ? previousStreak!.currentStreak
        : (previousStreak?.currentStreak ?? 0) + 1;
    return DailyFiveStreak(
      userId: userId,
      currentStreak: nextStreak,
      longestStreak: max(previousStreak?.longestStreak ?? 0, nextStreak),
      freezesRemaining: previousStreak?.freezesRemaining ?? 2,
      freezesResetMonth: previousStreak?.freezesResetMonth ??
          '${DateTime.now().year}-${DateTime.now().month.toString().padLeft(2, '0')}',
      lastCompletedDate: DateTime.now().toUtc(),
      lastAccuracyRate: accuracy,
      updatedAt: DateTime.now(),
    );
  }

  /// Reveals correct_option for today's already-submitted attempt only —
  /// powers the post-submission "why was I wrong" AI explanation. Returns
  /// a map of question id → correct option index.
  Future<Map<String, int>> fetchTodaysResults(String userId) async {
    final response = await _supabase
        .rpc('get_daily_five_results', params: {'p_user_id': userId});
    return {
      for (final row in (response as List))
        row['id'] as String: row['correct_option'] as int
    };
  }

  /// Fetches the completed Daily Five session for today, including the questions,
  /// the student's selected options, and the revealed correct options.
  /// Powers the full Q&A review screen when the user revisits later in the day.
  Future<DailyFiveSession?> fetchCompletedTodaysSession(String userId) async {
    try {
      final res = await _supabase.rpc('get_daily_five_completed_review',
          params: {'p_user_id': userId});
      if (res != null && res is Map) {
        final qList = res['questions'] as List?;
        if (qList != null && qList.isNotEmpty) {
          final questions = <DailyFiveQuestion>[];
          final selected = <int?>[];
          for (final raw in qList) {
            final m = Map<String, dynamic>.from(raw as Map);
            final rawOptions = m['options'];
            List<String> opts;
            if (rawOptions is List) {
              opts = rawOptions.map((e) => e.toString()).toList();
            } else {
              opts = ['A', 'B', 'C', 'D'];
            }
            questions.add(DailyFiveQuestion(
              id: m['id'] as String,
              questionText: m['question_text'] as String,
              options: opts,
              correctOption: m['correct_option'] as int?,
              topic: m['topic'] as String? ?? 'GENERAL',
              difficulty: m['difficulty'] as String? ?? 'medium',
            ));
            selected.add(m['selected_option'] as int?);
          }
          return DailyFiveSession(
            questions: questions,
            selectedAnswers: selected,
            isComplete: true,
          );
        }
      }
    } catch (e) {
      debugPrint('[DailyFiveService] fetchCompletedTodaysSession error: $e');
    }
    return null;
  }

  /// Ends today's attempt after too many proctoring warnings. The attempt
  /// counts as taken with no answers, and the streak goes back to zero.
  Future<DailyFiveStreak?> terminateExam(String userId) async {
    await _supabase.rpc('submit_daily_five_answers',
        params: {'p_user_id': userId, 'p_answers': <String, int>{}});
    await _supabase.rpc('reset_daily_five_streak_violation',
        params: {'p_user_id': userId});

    try {
      await ReadinessScoreService(_supabase).computeAndStore(userId);
    } catch (e) {
      debugPrint(
          '[DailyFiveService] Could not dynamically update readiness score: $e');
    }
    return fetchStreak(userId);
  }

  /// Spends a freeze to preserve the streak after a missed day.
  ///
  /// Returns a string: 'ok', 'no_freezes', 'already_completed', or 'no_streak'.
  Future<String> applyFreeze(String userId) async {
    try {
      final result = await _supabase.rpc('apply_streak_freeze', params: {
        'p_user_id': userId,
      });
      debugPrint('[DailyFiveService] applyFreeze result: $result');
      return result?.toString() ?? 'error';
    } catch (e) {
      debugPrint('[DailyFiveService] applyFreeze error: $e');
      return 'error';
    }
  }
}
