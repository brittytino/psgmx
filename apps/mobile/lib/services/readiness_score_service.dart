import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/readiness_score.dart';

/// Computes, stores, and retrieves the student readiness score.
///
/// Computation is done server-side via a Postgres RPC function
/// (`compute_readiness_score`) which reads from all component tables.
class ReadinessScoreService {
  final SupabaseClient _supabase;

  ReadinessScoreService(this._supabase);

  // ── Compute ────────────────────────────────────────────────────────────────

  /// Triggers server-side score computation and returns the stored snapshot.
  ///
  /// The computation happens inside the Postgres `compute_readiness_score()`
  /// function which writes to `readiness_scores`. We then fetch the latest
  /// row back to display the result.
  Future<ReadinessScore> computeAndStore(String userId) async {
    try {
      await _supabase.rpc('compute_readiness_score', params: {
        'p_user_id': userId,
      });
      debugPrint('[ReadinessScoreService] Score computed for $userId');
      return (await fetchLatestScore(userId))!;
    } catch (e) {
      debugPrint('[ReadinessScoreService] computeAndStore error: $e');
      rethrow;
    }
  }

  // ── Fetch ──────────────────────────────────────────────────────────────────

  /// Returns the most recently computed score for a user, or null if none.
  Future<ReadinessScore?> fetchLatestScore(String userId) async {
    final response = await _supabase
        .from('readiness_scores')
        .select()
        .eq('user_id', userId)
        .order('computed_at', ascending: false)
        .limit(1)
        .maybeSingle();
    return response != null ? ReadinessScore.fromMap(response) : null;
  }

  /// Returns the score history for a user (for the trend-line chart).
  /// Returns up to [limit] snapshots, newest first.
  Future<List<ReadinessScore>> fetchScoreHistory(
    String userId, {
    int limit = 30,
  }) async {
    final response = await _supabase
        .from('readiness_scores')
        .select()
        .eq('user_id', userId)
        .order('computed_at', ascending: false)
        .limit(limit);
    return (response as List)
        .map((r) => ReadinessScore.fromMap(r))
        .toList()
        .reversed
        .toList(); // Oldest first for chart rendering
  }
}
