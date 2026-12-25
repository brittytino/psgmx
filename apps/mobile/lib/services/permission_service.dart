import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../models/user_access.dart';
import '../models/user_permission.dart';

/// The two administrative roles. Their display names are configurable; see
/// `OrgLabels`.
enum AdminRole { superadmin, admin }

/// Reads and changes what members may do. Every change goes through a database
/// function that checks the caller and writes the audit log.
class PermissionService {
  final SupabaseClient _supabase;

  PermissionService(this._supabase);

  /// Access of the signed-in member. Falls back to ordinary access if it
  /// cannot be read.
  Future<UserAccess> fetchMyAccess() async {
    try {
      final data = await _supabase.rpc('get_my_access');
      return data is Map
          ? UserAccess.fromMap(Map<String, dynamic>.from(data))
          : UserAccess.none;
    } catch (error) {
      debugPrint('[PermissionService] Access could not be read: $error');
      return UserAccess.none;
    }
  }

  /// Replaces the extra permissions of [userId]. Superadmin only.
  Future<void> setMemberPermissions(
    String userId,
    Set<UserPermission> permissions,
  ) =>
      _supabase.rpc('set_member_permissions', params: {
        'p_user_id': userId,
        'p_permissions': permissions.map((p) => p.dbKey).toList(),
      });

  /// Appoints or removes an administrator. Superadmin only.
  Future<void> setAdminRole(
    String userId,
    AdminRole role, {
    required bool enabled,
  }) =>
      _supabase.rpc('set_admin_role', params: {
        'p_user_id': userId,
        'p_role': role.name,
        'p_enabled': enabled,
      });
}
