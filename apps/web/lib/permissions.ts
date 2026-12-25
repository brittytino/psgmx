/** What a coordinator can be allowed to do. The keys are defined in the database. */
export const PERMISSIONS = [
  { key: 'manage_members', label: 'Members', hint: 'Add, edit and remove students of the batch' },
  { key: 'configure_teams', label: 'Squads and mentors', hint: 'Create squads, choose leaders, assign mentors' },
  { key: 'schedule_preparation_sessions', label: 'Sessions', hint: 'Plan preparation sessions' },
  { key: 'mark_preparation_participation', label: 'Attendance', hint: 'Mark who attended a session' },
  { key: 'publish_quests', label: 'Tasks and questions', hint: 'Daily tasks, question bank and CodeBox quests' },
  { key: 'publish_announcements', label: 'Announcements', hint: 'Publish updates to the batch' },
  { key: 'manage_preparation_tracks', label: 'Preparation tracks', hint: 'Create and pause learning tracks' },
  { key: 'moderate_interview_patterns', label: 'Interview patterns', hint: 'Approve what students and alumni submit' },
  { key: 'manage_company_records', label: 'Companies', hint: 'Add companies, check marks, move applicants through the rounds' },
  { key: 'view_batch_analytics', label: 'Reports', hint: 'See readiness and participation of the batch' },
  { key: 'view_ai_mentor', label: 'AI mentor insights', hint: 'See common questions, without names' },
] as const
