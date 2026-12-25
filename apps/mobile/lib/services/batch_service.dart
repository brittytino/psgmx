import 'package:supabase_flutter/supabase_flutter.dart';

import '../models/app_user.dart';
import '../models/batch.dart';
import '../models/team.dart';

/// Reads batches and squads, and changes squad membership.
///
/// Changes go through database functions: they check the caller's authority,
/// keep the roster in step and write the audit log.
class BatchService {
  final SupabaseClient _supabase;

  BatchService(this._supabase);

  // ── Batches ────────────────────────────────────────────────────────────────

  Future<List<Batch>> fetchActiveBatches() async {
    final rows = await _supabase
        .from('batches')
        .select()
        .neq('status', BatchStatus.graduated.dbValue)
        .order('start_year');
    return rows.map(Batch.fromMap).toList();
  }

  Future<List<Batch>> fetchAllBatches() async {
    final rows = await _supabase.from('batches').select().order('start_year');
    return rows.map(Batch.fromMap).toList();
  }

  // ── Teams ──────────────────────────────────────────────────────────────────

  Future<List<Team>> fetchTeamsForBatch(String batchId) async {
    final rows = await _supabase
        .from('teams')
        .select()
        .eq('batch_id', batchId)
        .order('team_name');
    return rows.map(Team.fromMap).toList();
  }

  Future<Team> fetchTeamWithMembers(String teamId) async {
    final team = Team.fromMap(
        await _supabase.from('teams').select().eq('id', teamId).single());
    final members = await _supabase
        .from('users')
        .select()
        .eq('team_uuid', teamId)
        .order('reg_no');
    return team.copyWith(members: members.map(AppUser.fromMap).toList());
  }

  /// Places every student who has no squad yet, creating squads as needed.
  /// Existing squads and members are left alone.
  Future<void> assignUnassignedStudents({
    required String batchId,
    required int targetSize,
  }) =>
      _supabase.rpc('auto_assign_unassigned_squads', params: {
        'p_target_size': targetSize,
        'p_batch_id': batchId,
      });

  Future<void> moveStudentToTeam({
    required String studentId,
    required String targetTeamId,
  }) =>
      _supabase.rpc('assign_team_member', params: {
        'p_user_id': studentId,
        'p_team_id': targetTeamId,
      });

  Future<void> assignTeamLeader({
    required String teamId,
    required String leaderId,
  }) =>
      _supabase.rpc('set_team_leader', params: {
        'p_team_id': teamId,
        'p_user_id': leaderId,
      });
}
