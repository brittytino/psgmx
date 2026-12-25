import type { AllSettings } from './schema'

export interface SettingField {
  key: string
  label: string
  hint?: string
  type?: 'text' | 'textarea' | 'list' | 'number' | 'color' | 'image' | 'toggle' | 'email' | 'url'
  placeholder?: string
  min?: number
  max?: number
}

export interface SettingGroup {
  section: Exclude<keyof AllSettings, 'roles'>
  title: string
  description: string
  fields: SettingField[]
}

/** The settings page is drawn from this list. Permissions live on the Admins page. */
export const SETTING_GROUPS: SettingGroup[] = [
  {
    section: 'branding', title: 'Branding', description: 'How the platform looks and what it is called.',
    fields: [
      { key: 'app_name', label: 'Name' },
      { key: 'short_name', label: 'Short name', hint: 'Shown in the menu and under the icon on a phone.' },
      { key: 'tagline', label: 'Tagline' },
      { key: 'primary_color', label: 'Main colour', type: 'color' },
      { key: 'logo_url', label: 'Logo', type: 'image' },
      { key: 'favicon_url', label: 'Browser icon', type: 'image', hint: 'The logo is used if this is empty.' },
      { key: 'support_email', label: 'Contact address', type: 'email', hint: 'Shown to people who cannot sign in.' },
      { key: 'footer_text', label: 'Footer text' },
    ],
  },
  {
    section: 'institution', title: 'Institution', description: 'Your college and department.',
    fields: [
      { key: 'name', label: 'College' },
      { key: 'department', label: 'Department' },
      { key: 'programme', label: 'Programme', placeholder: 'Master of Computer Applications' },
      { key: 'city', label: 'City' },
      { key: 'website', label: 'Website', type: 'url' },
      { key: 'timezone', label: 'Time zone', placeholder: 'Asia/Kolkata' },
    ],
  },
  {
    section: 'identity', title: 'Members and register numbers', description: 'Rules for register numbers and college addresses.',
    fields: [
      { key: 'register_number_label', label: 'What you call a register number', placeholder: 'Roll number' },
      { key: 'register_number_example', label: 'Example', placeholder: '24CS101' },
      { key: 'register_number_pattern', label: 'Pattern', placeholder: '^[0-9]{2}CS[0-9]{3}$', hint: 'A regular expression. Leave empty to accept anything.' },
      { key: 'college_email_template', label: 'College address from the register number', placeholder: '{reg_no}@college.edu', hint: 'If your addresses follow the register number, people on the roster can sign in with theirs at once.' },
      { key: 'email_domains', label: 'College email domains', type: 'list', placeholder: 'college.edu' },
      { key: 'sections', label: 'Sections', type: 'list', placeholder: 'A, B' },
      { key: 'academic_year_start_month', label: 'Month the academic year starts', type: 'number', min: 1, max: 12, hint: 'Batches move up a year and graduate on the first of this month.' },
      { key: 'lineage_suffix_length', label: 'Digits that pair a student with a senior', type: 'number', min: 1, max: 6, hint: 'With 3, number …107 is paired with last year’s …107.' },
    ],
  },
  {
    section: 'labels', title: 'Role names', description: 'What each role is called here. This does not change what a role may do.',
    fields: [
      { key: 'superadmin', label: 'Superadmin' },
      { key: 'admin', label: 'Admin' },
      { key: 'team_leader', label: 'Team leader' },
      { key: 'student', label: 'Student' },
      { key: 'alumni', label: 'Alumni' },
      { key: 'faculty', label: 'Faculty' },
      { key: 'hod', label: 'Head of department' },
    ],
  },
  {
    section: 'features', title: 'Features', description: 'Switch off what you do not use. Its pages and menu entries disappear; nothing is deleted.',
    fields: [
      { key: 'daily_five', label: 'Daily Five', hint: 'Five quick questions a day.', type: 'toggle' },
      { key: 'tasks', label: 'Daily tasks', type: 'toggle' },
      { key: 'codebox', label: 'CodeBox', hint: 'Coding practice. Needs a code runner under Integrations.', type: 'toggle' },
      { key: 'mock_exams', label: 'Mock exams', type: 'toggle' },
      { key: 'auto_mock_exams', label: 'Weekly AI mock exams', hint: 'An AI model writes a ten-question exam twice a week. Have faculty check it before it opens.', type: 'toggle' },
      { key: 'communication', label: 'Communication practice', hint: 'Needs speech to text and an AI model.', type: 'toggle' },
      { key: 'knowledge_brain', label: 'Knowledge Brain', type: 'toggle' },
      { key: 'interview_patterns', label: 'Interview patterns', type: 'toggle' },
      { key: 'ai_senior', label: 'AI Senior', hint: 'Needs an AI model under Integrations.', type: 'toggle' },
      { key: 'leetcode', label: 'LeetCode statistics', type: 'toggle' },
      { key: 'squads', label: 'Squads', type: 'toggle' },
      { key: 'lineage', label: 'Lineage mentors', type: 'toggle' },
      { key: 'community', label: 'Community board', type: 'toggle' },
      { key: 'fyp', label: 'Final-year projects', type: 'toggle' },
      { key: 'recovery_hub', label: 'Recovery support', type: 'toggle' },
      { key: 'announcements', label: 'Announcements', type: 'toggle' },
      { key: 'faculty_portal', label: 'Faculty portal', type: 'toggle' },
      { key: 'alumni_portal', label: 'Alumni portal', type: 'toggle' },
      { key: 'birthdays', label: 'Birthday wishes', type: 'toggle' },
      { key: 'mobile_app', label: 'Mobile app', hint: 'Shows the download page and the rollout controls.', type: 'toggle' },
      { key: 'ecampus', label: 'Academic portal sync', hint: 'Needs the eCampus service.', type: 'toggle' },
    ],
  },
  {
    section: 'landing', title: 'Front page', description: 'What visitors see before they sign in.',
    fields: [
      { key: 'enabled', label: 'Show the front page', hint: 'When off, visitors go straight to the sign-in page.', type: 'toggle' },
      { key: 'badge', label: 'Small line above the headline' },
      { key: 'headline', label: 'Headline' },
      { key: 'subheadline', label: 'Introduction', type: 'textarea' },
      { key: 'cta_label', label: 'Button text' },
      { key: 'android_url', label: 'Android app link', type: 'url' },
      { key: 'ios_url', label: 'iPhone app link', type: 'url' },
    ],
  },
  {
    section: 'scoring', title: 'Preparation score', description: 'How much each activity counts. The weights are relative, so they need not add up to 100.',
    fields: [
      { key: 'session_attendance', label: 'Session attendance', type: 'number', min: 0, max: 100 },
      { key: 'daily_streak', label: 'Daily streak', type: 'number', min: 0, max: 100 },
      { key: 'task_completion', label: 'Tasks done', type: 'number', min: 0, max: 100 },
      { key: 'daily_accuracy', label: 'Daily Five accuracy', type: 'number', min: 0, max: 100 },
      { key: 'leetcode', label: 'LeetCode', type: 'number', min: 0, max: 100 },
    ],
  },
  {
    section: 'messages', title: 'Messages', description: 'Emails and automatic notifications.',
    fields: [
      { key: 'email_from_name', label: 'Email sender name', hint: 'The platform name is used if this is empty.' },
      { key: 'email_signature', label: 'Email signature' },
      { key: 'birthday_title', label: 'Birthday title', hint: 'You can use {first_name} and {app_name}.' },
      { key: 'birthday_message', label: 'Birthday message', type: 'textarea' },
    ],
  },
  {
    section: 'legal', title: 'Legal texts', description: 'Written in Markdown. A plain default is shown while a text is empty; have your college check it.',
    fields: [
      { key: 'privacy_policy', label: 'Privacy policy', type: 'textarea' },
      { key: 'terms_of_use', label: 'Terms of use', type: 'textarea' },
      { key: 'community_disclaimer', label: 'Note under community posts', type: 'textarea' },
    ],
  },
]
