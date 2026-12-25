/// Capabilities the database can grant to a member.
///
/// The Placement Representative holds all of them, a Coordinator holds the set
/// configured in the admin console, and anyone can be given extra ones.
enum UserPermission {
  manageMembers('manage_members', 'Manage members'),
  configureTeams('configure_teams', 'Configure teams'),
  schedulePreparationSessions(
      'schedule_preparation_sessions', 'Schedule preparation sessions'),
  markPreparationParticipation(
      'mark_preparation_participation', 'Mark preparation participation'),
  publishQuests('publish_quests', 'Publish quests'),
  publishAnnouncements('publish_announcements', 'Publish announcements'),
  managePreparationTracks(
      'manage_preparation_tracks', 'Manage preparation tracks'),
  moderateInterviewPatterns(
      'moderate_interview_patterns', 'Moderate interview patterns'),
  manageCompanyRecords('manage_company_records', 'Manage company records'),
  viewBatchAnalytics('view_batch_analytics', 'View batch analytics'),
  viewAiMentor('view_ai_mentor', 'View AI mentor'),
  governanceAdmin('governance_admin', 'Manage governance');

  const UserPermission(this.dbKey, this.displayName);

  /// Value of `user_permissions.permission_key`.
  final String dbKey;
  final String displayName;

  /// The permission stored as [key], or null for one this version of the app
  /// does not know.
  static UserPermission? fromDbKey(String key) {
    for (final permission in values) {
      if (permission.dbKey == key) return permission;
    }
    return null;
  }
}
