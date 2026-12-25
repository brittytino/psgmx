// The role rules, in one place. The database enforces them (row level security
// and set_admin_role); this decides which screens to show.
//
//   superadmin  the Placement Representative  roles.isPlacementRep
//   admin       a Coordinator                 roles.isCoordinator
//
// Both are independent of role_label: a student, a faculty member or an alumnus
// can hold them next to their normal account.

export interface RoleFlags {
  isStudent?: boolean
  isTeamLeader?: boolean
  isCoordinator?: boolean
  isPlacementRep?: boolean
}

export interface RoleHolder {
  roleLabel: string | null | undefined
  roles: RoleFlags | null | undefined
}

export const isSuperadmin = (person: RoleHolder) => person.roles?.isPlacementRep === true
export const isAdmin = (person: RoleHolder) => isSuperadmin(person) || person.roles?.isCoordinator === true
export const isStaff = (person: RoleHolder) => ['faculty', 'hod'].includes((person.roleLabel || '').toLowerCase())

/** The portal of someone's own account, ignoring administrative roles. */
export function homePath(roleLabel: string | null | undefined): string {
  switch ((roleLabel || '').toLowerCase()) {
    case 'faculty':
    case 'hod':
      return '/faculty'
    case 'alumni':
      return '/alumni'
    default:
      return '/student'
  }
}

/** Where to go after signing in. */
export function dashboardPath(roleLabel: string | null | undefined, roles?: RoleFlags | null): string {
  return isAdmin({ roleLabel, roles }) ? '/admin' : homePath(roleLabel)
}

type Rule = (person: RoleHolder) => boolean
const label = (...labels: string[]): Rule => (person) => labels.includes((person.roleLabel || 'student').toLowerCase())
const any = (...rules: Rule[]): Rule => (person) => rules.some((rule) => rule(person))

/** First match wins, so specific paths come before their parents. */
const ROUTE_RULES: Array<[prefix: string, rule: Rule]> = [
  ['/admin/settings', isSuperadmin],
  ['/admin/integrations', isSuperadmin],
  ['/admin/roles', isSuperadmin],
  ['/admin/batches', isSuperadmin],
  ['/admin/audit-log', isSuperadmin],
  ['/admin/rollout', isSuperadmin],
  ['/admin', isAdmin],
  ['/faculty/batch-management', any(label('hod'), isSuperadmin)],
  ['/faculty/faculty-management', any(label('hod'), isSuperadmin)],
  ['/faculty/governance', any(label('hod'), isSuperadmin)],
  ['/faculty', any(label('faculty', 'hod'), isSuperadmin)],
  ['/alumni', label('alumni')],
  ['/student', label('student')],
  ['/exam', label('student')],
  ['/onboarding', label('student')],
]

export function canOpen(pathname: string, person: RoleHolder): boolean {
  const match = ROUTE_RULES.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  return match ? match[1](person) : true
}
