import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/daily_five.dart';
import '../services/daily_five_service.dart';
import '../core/safe_change_notifier.dart';

class DailyFiveProvider with ChangeNotifier, SafeChangeNotifier {
  final DailyFiveService _service;

  DailyFiveProvider() : _service = DailyFiveService(Supabase.instance.client);

  // ── State ──────────────────────────────────────────────────────────────────

  DailyFiveStreak? _streak;
  DailyFiveSession? _session;

  bool _isLoading = false;
  bool _isSubmitting = false;
  String? _error;
  Future<void>? _loadFuture;

  // ── Getters ────────────────────────────────────────────────────────────────

  DailyFiveStreak? get streak => _streak;
  DailyFiveSession? get session => _session;
  bool get isLoading => _isLoading;
  bool get isSubmitting => _isSubmitting;
  String? get error => _error;

  bool get completedToday => _streak?.completedToday ?? false;
  bool get sessionActive => _session != null && !sessionFinished;
  bool get sessionFinished =>
      _session != null && (_session!.isComplete || _session!.allAnswered);

  // ── Actions ────────────────────────────────────────────────────────────────

  /// Loads the streak for [userId] and (if not completed today) starts
  /// fetching questions so the quiz is ready to display.
  Future<void> loadState(String userId) {
    final activeLoad = _loadFuture;
    if (activeLoad != null) return activeLoad;

    final request = _loadState(userId);
    _loadFuture = request;
    return request.whenComplete(() {
      if (identical(_loadFuture, request)) _loadFuture = null;
    });
  }

  Future<void> _loadState(String userId) async {
    _setLoading(true);
    _error = null;
    try {
      _streak = await _service.fetchStreak(userId);

      if (completedToday) {
        // Already taken today: load the review of the answers.
        _session = await _service.fetchCompletedTodaysSession(userId);
      } else {
        _session = await _service.fetchTodaysSession(userId);
      }
    } catch (e) {
      debugPrint('[DailyFiveProvider] loadState error: $e');
      // The streak could not be read, or this device's clock is off, but the
      // server knows today's set has been taken.
      _session = _isAlreadyCompleted(e)
          ? await _service.fetchCompletedTodaysSession(userId)
          : null;
      if (_session == null) _error = _friendlyLoadError(e);
    } finally {
      _setLoading(false);
    }
  }

  static bool _isAlreadyCompleted(Object error) =>
      error.toString().toLowerCase().contains('already completed');

  String _friendlyLoadError(Object error) {
    final value = error.toString().toLowerCase();
    if (_isAlreadyCompleted(error)) {
      return 'Today\'s Daily Five is already complete. Refresh to see your result.';
    }
    if (value.contains('not authenticated') || value.contains('jwt')) {
      return 'Your session has expired. Sign in again to continue.';
    }
    if (value.contains('offline') ||
        value.contains('network') ||
        value.contains('socket') ||
        value.contains('failed to fetch') ||
        value.contains('clientexception')) {
      return 'Daily Five could not connect. Reconnect and tap retry.';
    }
    if (value.contains('active question')) {
      return 'Today\'s question set is being prepared. Please retry shortly.';
    }
    return 'Daily Five could not load right now. Your streak is safe; tap retry.';
  }

  /// Records the user's answer for the current question and advances the
  /// session state. If it was the last question, finalizes automatically.
  Future<void> submitAnswer({
    required String userId,
    required int optionIndex,
  }) async {
    if (_session == null) return;

    final updated = _session!.withAnswer(_session!.currentIndex, optionIndex);

    if (updated.isLastQuestion) {
      // Record the answer, mark complete
      _session = updated.copyWith(isComplete: true);
      notifyListeners();
      await finalizeSession(userId: userId);
    } else {
      // Advance to next question
      _session = updated.copyWith(currentIndex: updated.currentIndex + 1);
      notifyListeners();
    }
  }

  /// Terminates the exam due to proctoring violation.
  /// Calls the service to reset the streak and mark as completed.
  Future<void> handleTermination(String userId) async {
    if (_session == null || sessionFinished) return;
    _isSubmitting = true;
    notifyListeners();

    try {
      _streak = await _service.terminateExam(userId);
      _session = _session!.copyWith(isComplete: true);
    } catch (e) {
      _error = 'Failed to terminate: $e';
      debugPrint('[DailyFiveProvider] handleTermination error: $e');
    } finally {
      _isSubmitting = false;
      notifyListeners();
    }
  }

  /// Sends the answers for grading and shows the updated streak. The server
  /// also recomputes the readiness score.
  Future<void> finalizeSession({required String userId}) async {
    if (_session == null) return;
    _isSubmitting = true;
    notifyListeners();

    try {
      final answers = <String, int>{};
      for (var i = 0; i < _session!.questions.length; i++) {
        final selected = _session!.selectedAnswers[i];
        if (selected != null) answers[_session!.questions[i].id] = selected;
      }

      final updatedStreak = await _service.submitSession(
        userId: userId,
        answersByQuestionId: answers,
      );
      _streak = updatedStreak;

      // The attempt is submitted, so the correct answers can be shown. Offline
      // there is nothing to show until the queued answers have been graded.
      try {
        final results = await _service.fetchTodaysResults(userId);
        final revealed = _session!.questions
            .map((q) => results.containsKey(q.id)
                ? DailyFiveQuestion(
                    id: q.id,
                    questionText: q.questionText,
                    options: q.options,
                    correctOption: results[q.id],
                    topic: q.topic,
                    difficulty: q.difficulty,
                    isActive: q.isActive)
                : q)
            .toList();
        _session = _session!.copyWith(questions: revealed);
      } catch (e) {
        debugPrint(
            '[DailyFiveProvider] Could not reveal results (likely offline/pending sync): $e');
      }
    } catch (e) {
      _error =
          'Your answers could not be confirmed. Your progress is safe; tap retry.';
      debugPrint('[DailyFiveProvider] finalizeSession error: $e');
    } finally {
      _isSubmitting = false;
      notifyListeners();
    }
  }

  /// Spends a freeze token for [userId].
  Future<String> applyFreeze(String userId) async {
    final result = await _service.applyFreeze(userId);
    if (result == 'ok') {
      _streak = await _service.fetchStreak(userId);
      notifyListeners();
    }
    return result;
  }

  void clearError() {
    _error = null;
    notifyListeners();
  }

  void _setLoading(bool value) {
    _isLoading = value;
    notifyListeners();
  }
}
