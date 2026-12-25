import 'package:flutter/foundation.dart';

import '../core/safe_change_notifier.dart';
import '../models/placement_session.dart';
import '../services/supabase_service.dart';

/// Lets an administrator correct attendance of a scheduled session.
///
/// Attendance belongs to a session, not to a day: a day can have several
/// sessions, and each has its own batch and its own lock.
class AttendanceProvider with ChangeNotifier, SafeChangeNotifier {
  final SupabaseService _supabaseService;

  AttendanceProvider(this._supabaseService);

  List<PlacementSession> _sessions = const [];
  PlacementSession? _selected;
  List<SessionStudent> _students = const [];
  final Map<String, String> _saved = {};
  final Map<String, String> _changes = {};
  bool _isLoading = false;
  String? _error;

  List<PlacementSession> get sessions => _sessions;
  PlacementSession? get selected => _selected;
  List<SessionStudent> get students => _students;
  bool get isLoading => _isLoading;
  String? get error => _error;
  bool get hasChanges => _changes.isNotEmpty;

  /// `present`, `absent` or `excused`; null while nobody has marked it.
  String? statusOf(String studentId) =>
      _changes[studentId] ?? _saved[studentId];

  /// Loads the sessions that start on [day]. [batchId] limits them to one
  /// batch; null lists every batch the member can read.
  Future<void> loadDay(DateTime day, {String? batchId}) async {
    _reset();
    _isLoading = true;
    notifyListeners();
    try {
      final from = DateTime(day.year, day.month, day.day);
      final to = DateTime(day.year, day.month, day.day + 1);
      var query = _supabaseService.client
          .from('placement_sessions')
          .select('id, batch_id, topic, session_type, session_datetime, '
              'is_locked, target_team_ids, batches(batch_code)')
          .gte('session_datetime', from.toUtc().toIso8601String())
          .lt('session_datetime', to.toUtc().toIso8601String());
      if (batchId != null) query = query.eq('batch_id', batchId);
      final rows = await query.order('session_datetime');
      _sessions = rows.map(PlacementSession.fromMap).toList();
      if (_sessions.length == 1) await _loadSession(_sessions.single);
    } catch (error) {
      debugPrint('[Attendance] Sessions could not be loaded: $error');
      _error = 'Sessions could not be loaded. Try again.';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> select(PlacementSession session) async {
    _isLoading = true;
    _error = null;
    notifyListeners();
    try {
      await _loadSession(session);
    } catch (error) {
      debugPrint('[Attendance] Session could not be loaded: $error');
      _error = 'This session could not be loaded. Try again.';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> _loadSession(PlacementSession session) async {
    _selected = session;
    _students = const [];
    _saved.clear();
    _changes.clear();

    final client = _supabaseService.client;
    final studentRows = await client
        .from('users')
        .select('id, name, reg_no, team_id, team_uuid')
        .eq('batch_id', session.batchId)
        .eq('role_label', 'Student')
        .order('reg_no');
    final attendanceRows = await client
        .from('placement_attendance')
        .select('user_id, status')
        .eq('session_id', session.id);

    final squads = session.targetTeamIds.toSet();
    _students = [
      for (final row in studentRows)
        if (squads.isEmpty ||
            squads.contains(row['team_uuid']) ||
            squads.contains(row['team_id']))
          SessionStudent.fromMap(row),
    ];
    for (final row in attendanceRows) {
      _saved[row['user_id'] as String] = row['status'] as String;
    }
  }

  void setStatus(String studentId, String status) {
    if (_saved[studentId] == status) {
      _changes.remove(studentId);
    } else {
      _changes[studentId] = status;
    }
    notifyListeners();
  }

  /// Saves the changed records only. Throws if the server refuses them.
  Future<void> save({required String markedBy}) async {
    final session = _selected;
    if (session == null || _changes.isEmpty) return;
    await _supabaseService.client.from('placement_attendance').upsert([
      for (final entry in _changes.entries)
        {
          'session_id': session.id,
          'user_id': entry.key,
          'status': entry.value,
          'marked_by': markedBy,
        },
    ], onConflict: 'session_id,user_id');
    _saved.addAll(_changes);
    _changes.clear();
    notifyListeners();
  }

  /// Locks or unlocks the selected session. Throws if it was not changed.
  Future<void> setLocked(bool locked) async {
    final session = _selected;
    if (session == null) return;
    final updated = await _supabaseService.client
        .from('placement_sessions')
        .update({'is_locked': locked})
        .eq('id', session.id)
        .select('id');
    // Row-level security skips a row silently instead of raising an error.
    if (updated.isEmpty) throw StateError('The session was not updated.');
    final changed = session.copyWith(isLocked: locked);
    _selected = changed;
    _sessions = [
      for (final item in _sessions) item.id == changed.id ? changed : item,
    ];
    notifyListeners();
  }

  void _reset() {
    _sessions = const [];
    _selected = null;
    _students = const [];
    _saved.clear();
    _changes.clear();
    _error = null;
  }
}
