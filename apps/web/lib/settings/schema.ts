// The installation's settings. The database is the authority: defaults and
// validation live in default_org_settings() and update_org_settings(). The copy
// of the defaults here is what people see while the database is unreachable, and
// tests/unit/settings.test.ts keeps the two in step.

export interface OrgSettings {
  branding: {
    app_name: string
    short_name: string
    tagline: string
    logo_url: string
    favicon_url: string
    primary_color: string
    support_email: string
    footer_text: string
    show_mascot: boolean
  }
  institution: {
    name: string
    department: string
    programme: string
    city: string
    website: string
    timezone: string
  }
  identity: {
    email_domains: string[]
    register_number_label: string
    register_number_pattern: string
    register_number_example: string
    college_email_template: string
    sections: string[]
    academic_year_start_month: number
    lineage_suffix_length: number
  }
  labels: {
    superadmin: string
    admin: string
    team_leader: string
    student: string
    alumni: string
    faculty: string
    hod: string
  }
  features: {
    companies: boolean
    resume: boolean
    mock_interviews: boolean
    daily_five: boolean
    tasks: boolean
    codebox: boolean
    mock_exams: boolean
    auto_mock_exams: boolean
    communication: boolean
    knowledge_brain: boolean
    interview_patterns: boolean
    ai_senior: boolean
    leetcode: boolean
    squads: boolean
    lineage: boolean
    community: boolean
    fyp: boolean
    recovery_hub: boolean
    announcements: boolean
    faculty_portal: boolean
    alumni_portal: boolean
    birthdays: boolean
    ecampus: boolean
  }
  landing: {
    enabled: boolean
    badge: string
    headline: string
    subheadline: string
    cta_label: string
  }
  legal: {
    privacy_policy: string
    terms_of_use: string
    community_disclaimer: string
  }
  placements: {
    grade_label: string
    pay_unit: string
    after_offer: string
    better_times: number
    checked_marks_only: boolean
    show_results: boolean
  }
  scoring: {
    session_attendance: number
    daily_streak: number
    task_completion: number
    daily_accuracy: number
    leetcode: number
  }
  messages: {
    email_from_name: string
    email_signature: string
    birthday_title: string
    birthday_message: string
  }
}

export type Feature = keyof OrgSettings['features']

/** Only superadmins can read this section. */
export interface RoleSettings {
  coordinator_scope: 'batch' | 'all'
  coordinator_permissions: string[]
  hod_can_appoint_superadmin: boolean
}

export type AllSettings = OrgSettings & { roles: RoleSettings }
export type SettingsSection = keyof AllSettings

export const DEFAULT_SETTINGS: OrgSettings = {
  branding: {
    app_name: 'Placement Platform',
    short_name: 'Placement',
    tagline: 'Prepare together. Get placed.',
    logo_url: '',
    favicon_url: '',
    primary_color: '#FF5A1F',
    support_email: '',
    footer_text: '',
    show_mascot: true,
  },
  institution: {
    name: 'Your Institution',
    department: '',
    programme: '',
    city: '',
    website: '',
    timezone: 'Asia/Kolkata',
  },
  identity: {
    email_domains: [],
    register_number_label: 'Register number',
    register_number_pattern: '',
    register_number_example: '',
    college_email_template: '',
    sections: [],
    academic_year_start_month: 7,
    lineage_suffix_length: 3,
  },
  labels: {
    superadmin: 'Placement Representative',
    admin: 'Coordinator',
    team_leader: 'Team Leader',
    student: 'Student',
    alumni: 'Alumni',
    faculty: 'Faculty',
    hod: 'Head of Department',
  },
  features: {
    companies: true,
    resume: true,
    mock_interviews: true,
    daily_five: true,
    tasks: true,
    codebox: true,
    mock_exams: true,
    auto_mock_exams: true,
    communication: true,
    knowledge_brain: true,
    interview_patterns: true,
    ai_senior: true,
    leetcode: true,
    squads: true,
    lineage: true,
    community: true,
    fyp: true,
    recovery_hub: true,
    announcements: true,
    faculty_portal: true,
    alumni_portal: true,
    birthdays: true,
    ecampus: false,
  },
  landing: {
    enabled: true,
    badge: '',
    headline: 'Placement preparation, together.',
    subheadline: 'Daily practice, mock tests, squads and senior guidance in one place, run by your own placement team.',
    cta_label: 'Sign in',
  },
  legal: {
    privacy_policy: '',
    terms_of_use: '',
    community_disclaimer:
      'Community information only. This is not an official placement drive; confirm every opportunity with your placement office.',
  },
  placements: { grade_label: 'CGPA', pay_unit: 'LPA', after_offer: 'open', better_times: 1.5, checked_marks_only: false, show_results: true },
  scoring: { session_attendance: 30, daily_streak: 20, task_completion: 20, daily_accuracy: 15, leetcode: 15 },
  messages: {
    email_from_name: '',
    email_signature: '',
    birthday_title: 'Happy Birthday, {first_name}! 🎂',
    birthday_message: 'Have a wonderful day and a great year ahead, from everyone at {app_name}.',
  },
}

/** Fills gaps in what the database returned, so callers never check for missing fields. */
export function withDefaults(stored: unknown): OrgSettings {
  const source = (stored && typeof stored === 'object' ? stored : {}) as Record<string, unknown>
  const merged = Object.entries(DEFAULT_SETTINGS).map(([section, defaults]) => {
    const values = source[section]
    return [section, { ...defaults, ...(values && typeof values === 'object' ? values : {}) }]
  })
  return Object.fromEntries(merged) as OrgSettings
}

/** Which features a page belongs to. A page under two prefixes needs both. */
const FEATURE_ROUTES: Array<[prefix: string, feature: Feature]> = [
  ['/student/train/communication', 'communication'],
  ['/student/train/sprint', 'daily_five'],
  ['/student/campus', 'ecampus'],
  ['/student/community-board', 'community'],
  ['/student/codebox', 'codebox'],
  ['/student/exams', 'mock_exams'],
  ['/exam', 'mock_exams'],
  ['/student/knowledge-brain', 'knowledge_brain'],
  ['/knowledge', 'knowledge_brain'],
  ['/student/interview-patterns', 'interview_patterns'],
  ['/student/ai-senior', 'ai_senior'],
  ['/student/squads', 'squads'],
  ['/student/lineage', 'lineage'],
  ['/student/fyp', 'fyp'],
  ['/student/companies', 'companies'],
  ['/student/resume', 'resume'],
  ['/student/mock-interviews', 'mock_interviews'],
  ['/admin/companies', 'companies'],
  ['/faculty/companies', 'companies'],
  ['/student/recovery-hub', 'recovery_hub'],
  ['/student/announcements', 'announcements'],
  ['/alumni/lineage', 'lineage'],
  ['/alumni/marketplace', 'community'],
  ['/alumni/community', 'community'],
  ['/alumni/community-board', 'community'],
  ['/alumni/knowledge-brain', 'knowledge_brain'],
  ['/alumni/contribute', 'knowledge_brain'],
  ['/alumni/announcements', 'announcements'],
  ['/alumni', 'alumni_portal'],
  ['/faculty/fyp-repository', 'fyp'],
  ['/faculty/knowledge-brain', 'knowledge_brain'],
  ['/faculty/recovery-hub', 'recovery_hub'],
  ['/faculty/assessments', 'mock_exams'],
  ['/faculty/assessment-studio', 'mock_exams'],
  ['/faculty/announcements', 'announcements'],
  ['/faculty/ai-insights', 'ai_senior'],
  ['/faculty', 'faculty_portal'],
  ['/admin/quest-studio', 'codebox'],
  ['/admin/question-bank', 'daily_five'],
  ['/admin/tasks', 'tasks'],
  ['/admin/squads', 'squads'],
  ['/admin/announcements', 'announcements'],
]

export function featuresForPath(pathname: string): Feature[] {
  return FEATURE_ROUTES
    .filter(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))
    .map(([, feature]) => feature)
}

/** A page is reachable when every feature it belongs to is switched on. */
export function isPathEnabled(pathname: string, settings: OrgSettings): boolean {
  return featuresForPath(pathname).every((feature) => settings.features[feature])
}
