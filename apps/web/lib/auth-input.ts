import type { OrgSettings } from '@/lib/settings/schema'

export const EMAIL_PATTERN = /^[A-Z0-9.!#$%&'*+/=?^_{}|~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i

export type IdentityRules = Pick<
  OrgSettings['identity'],
  'register_number_pattern' | 'college_email_template' | 'sections'
>

const NO_RULES: IdentityRules = { register_number_pattern: '', college_email_template: '', sections: [] }

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return null
  return email
}

/** Upper case, without spaces. Checked against the college's own pattern if one is set. */
export function normalizeRegisterNumber(value: unknown, rules: IdentityRules = NO_RULES): string | null {
  if (typeof value !== 'string') return null
  const regNo = value.trim().toUpperCase()
  if (!/^[A-Z0-9][A-Z0-9/._-]{0,39}$/.test(regNo)) return null
  if (rules.register_number_pattern) {
    try {
      if (!new RegExp(rules.register_number_pattern, 'i').test(regNo)) return null
    } catch {
      // The database accepts patterns that JavaScript may not. Do not lock people out.
    }
  }
  return regNo
}

const PLACEHOLDER = '{reg_no}'

/** For colleges whose addresses follow the register number, e.g. "{reg_no}@college.edu". */
export function collegeEmailForRegisterNumber(value: unknown, rules: IdentityRules): string | null {
  const regNo = normalizeRegisterNumber(value, rules)
  if (!regNo || !rules.college_email_template.includes(PLACEHOLDER)) return null
  return normalizeEmail(rules.college_email_template.replace(PLACEHOLDER, regNo))
}

/** The reverse: which register number does this college address belong to? */
export function registerNumberFromCollegeEmail(value: unknown, rules: IdentityRules): string | null {
  const email = normalizeEmail(value)
  const [before, after, ...rest] = rules.college_email_template.trim().toLowerCase().split(PLACEHOLDER)
  if (!email || after === undefined || rest.length > 0) return null
  if (!email.startsWith(before) || !email.endsWith(after) || email.length <= before.length + after.length) return null
  return normalizeRegisterNumber(email.slice(before.length, email.length - after.length), rules)
}

export interface RosterStudentInput {
  name: string
  reg_no: string
  personal_email?: string
  college_email?: string
  alternate_personal_emails?: string[]
  section?: string
  team_code?: string
  gender?: string
  leetcode_username?: string
}

function normalizeEmailList(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\s*[/;,]\s*/) : []
  return [...new Set(raw.map(normalizeEmail).filter((email): email is string => Boolean(email)))]
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

/**
 * One row of a roster import. Null when it has no name or no valid register
 * number. A row without an email is accepted: that person can sign in once an
 * address is added.
 */
export function normalizeRosterStudent(value: unknown, rules: IdentityRules = NO_RULES): RosterStudentInput | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const name = text(row.name) ?? text(row.full_name)
  const regNo = normalizeRegisterNumber(row.reg_no ?? row.register_number, rules)
  if (!name || !regNo) return null

  const personal = normalizeEmail(row.personal_email) ?? undefined
  const college = normalizeEmail(row.college_email) ?? undefined
  const alternates = normalizeEmailList(
    row.alternate_personal_emails ?? row.alternate_personal_email ?? row.alternate_email ?? row.email_aliases,
  ).filter((email) => email !== personal && email !== college)

  const wantedSection = text(row.section) ?? text(row.batch)
  const section = rules.sections.length
    ? rules.sections.find((known) => known.toLowerCase() === wantedSection?.toLowerCase())
    : wantedSection

  return {
    name,
    reg_no: regNo,
    personal_email: personal,
    college_email: college,
    alternate_personal_emails: alternates.length ? alternates : undefined,
    section,
    team_code: text(row.team_code)?.toUpperCase(),
    gender: text(row.gender),
    leetcode_username: text(row.leetcode_username),
  }
}
