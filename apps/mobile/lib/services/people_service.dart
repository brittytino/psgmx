import 'package:supabase_flutter/supabase_flutter.dart';

/// Looks up other members' public details. Profiles are private: members see
/// each other only through `get_people`, which returns the public fields.
class PeopleService {
  final SupabaseClient _supabase;

  PeopleService(this._supabase);

  /// Display names by profile id. Ids that cannot be shown are left out.
  Future<Map<String, String>> fetchNames(Iterable<String> ids) async {
    final unique = ids.toSet().toList();
    if (unique.isEmpty) return const {};
    final rows = await _supabase.rpc('get_people', params: {'p_ids': unique});
    return {
      for (final row in rows as List)
        if (row['name'] is String) row['id'] as String: row['name'] as String,
    };
  }
}
