import 'dart:async';
import 'dart:convert';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../data/local_database.dart';

class SyncService {
  final SupabaseClient _supabase;
  final AppDatabase _db;
  bool _isSyncing = false;

  SyncService(this._supabase, this._db) {
    _init();
  }

  void _init() {
    Connectivity()
        .onConnectivityChanged
        .listen((List<ConnectivityResult> results) {
      final isOnline = results.any((r) => r != ConnectivityResult.none);
      if (isOnline) {
        _syncPendingActions();
      }
    });
    // Pending submissions can survive a restart while the phone is already
    // online. The connectivity stream does not guarantee an initial event.
    unawaited(_syncIfAlreadyOnline());
  }

  Future<void> _syncIfAlreadyOnline() async {
    final results = await Connectivity().checkConnectivity();
    if (results.any((result) => result != ConnectivityResult.none)) {
      await _syncPendingActions();
    }
  }

  Future<void> _syncPendingActions() async {
    if (_isSyncing) return;
    _isSyncing = true;

    try {
      final pendingActions = await _db.select(_db.syncQueue).get();
      if (pendingActions.isEmpty) {
        _isSyncing = false;
        return;
      }

      debugPrint(
          '[SyncService] Processing ${pendingActions.length} offline actions');

      for (final action in pendingActions) {
        try {
          final payload =
              jsonDecode(action.payloadJson) as Map<String, dynamic>;

          if (action.actionType == 'submit_daily_five') {
            // Answers count only for the day they were given (UTC, like the
            // server). Sent later, they would be graded against another day's
            // questions and use up that day's attempt.
            if (!_isToday(action.queuedAt)) {
              await (_db.delete(_db.syncQueue)
                    ..where((t) => t.id.equals(action.id)))
                  .go();
              continue;
            }
            await _supabase.rpc('submit_daily_five_answers', params: {
              'p_user_id': payload['user_id'],
              'p_answers': payload['answers'],
            });
            await (_db.delete(_db.syncQueue)
                  ..where((t) => t.id.equals(action.id)))
                .go();
          } else if (action.actionType == 'mark_attendance') {
            // Future implementation for attendance
            await (_db.delete(_db.syncQueue)
                  ..where((t) => t.id.equals(action.id)))
                .go();
          } else {
            // Unknown action type, delete to prevent infinite loops
            await (_db.delete(_db.syncQueue)
                  ..where((t) => t.id.equals(action.id)))
                .go();
          }
        } catch (e) {
          debugPrint('[SyncService] Failed to sync action ${action.id}: $e');
          // Leave it in the queue for next time
        }
      }
    } finally {
      _isSyncing = false;
    }
  }

  static bool _isToday(DateTime moment) {
    final day = moment.toUtc();
    final now = DateTime.now().toUtc();
    return day.year == now.year && day.month == now.month && day.day == now.day;
  }

  /// Manually trigger a sync
  Future<void> triggerSync() => _syncPendingActions();
}
