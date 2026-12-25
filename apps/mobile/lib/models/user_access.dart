import 'user_permission.dart';

/// What the signed-in member may do, as decided by the database
/// (`get_my_access()`).
///
/// The app never derives access from role labels or email addresses. This only
/// decides what to show: the database checks every call again.
class UserAccess {
  /// Placement Representative: full control of the deployment.
  final bool isSuperadmin;

  /// Superadmin or Coordinator: has at least one management area.
  final bool isAdmin;

  /// Whether the member manages every batch or only their own.
  final bool allBatches;

  final Set<UserPermission> permissions;

  const UserAccess({
    this.isSuperadmin = false,
    this.isAdmin = false,
    this.allBatches = false,
    this.permissions = const {},
  });

  /// An ordinary member. Also used whenever access could not be read.
  static const none = UserAccess();

  factory UserAccess.fromMap(Map<String, dynamic> map) {
    final keys = map['permissions'];
    return UserAccess(
      isSuperadmin: map['is_superadmin'] == true,
      isAdmin: map['is_admin'] == true,
      allBatches: map['all_batches'] == true,
      permissions: keys is List
          ? keys
              .map((key) => UserPermission.fromDbKey(key.toString()))
              .whereType<UserPermission>()
              .toSet()
          : const {},
    );
  }

  bool can(UserPermission permission) => permissions.contains(permission);

  /// Batch that a new announcement or quest should be addressed to. Null means
  /// every batch, which only an all-batch administrator may choose.
  String? targetBatchId(String? ownBatchId) => allBatches ? null : ownBatchId;
}
