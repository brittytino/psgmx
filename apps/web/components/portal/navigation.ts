import {
  Activity, Award, BarChart3, BookOpen, BrainCircuit, Briefcase, Building2, CalendarCheck, CalendarClock, CheckSquare,
  FileText, MessageCircleQuestion,
  ClipboardCheck, ClipboardList, Code2, Flame, Folder, GraduationCap, Home, Inbox, LayoutDashboard, LibraryBig, LifeBuoy,
  ListTodo, Megaphone, MessagesSquare, Mic, Palette, PenLine, Plug, Route, ScrollText, ShieldCheck, Target, Timer,
  UserCog, UserRoundCog, Users, UsersRound, type LucideIcon,
} from 'lucide-react'
import { canOpen } from '@/lib/access'
import type { PortalSession } from '@/lib/session'
import { isPathEnabled, type OrgSettings } from '@/lib/settings/schema'

export type Portal = 'admin' | 'student' | 'faculty' | 'alumni'

export interface NavItem {
  name: string
  href: string
  icon: LucideIcon
  /** Coordinators need this permission; superadmins always have it. */
  permission?: string
}

export interface NavGroup {
  title: string
  items: NavItem[]
}

const NAVIGATION: Record<Portal, NavGroup[]> = {
  admin: [
    { title: 'Overview', items: [
      { name: 'Command centre', href: '/admin', icon: LayoutDashboard },
      { name: 'Readiness pulse', href: '/admin/pulse', icon: Activity, permission: 'view_batch_analytics' },
      { name: 'Preparation reports', href: '/admin/reports', icon: BarChart3, permission: 'view_batch_analytics' },
    ] },
    { title: 'People', items: [
      { name: 'Members', href: '/admin/members', icon: UserRoundCog, permission: 'manage_members' },
      { name: 'Attendance', href: '/admin/attendance', icon: ClipboardCheck, permission: 'mark_preparation_participation' },
      { name: 'Squads and mentors', href: '/admin/squads', icon: Users, permission: 'configure_teams' },
    ] },
    { title: 'Placements', items: [
      { name: 'Companies', href: '/admin/companies', icon: Briefcase, permission: 'manage_company_records' },
    ] },
    { title: 'Programme', items: [
      { name: 'Daily tasks', href: '/admin/tasks', icon: CheckSquare, permission: 'publish_quests' },
      { name: 'Sessions', href: '/admin/sessions', icon: CalendarClock, permission: 'schedule_preparation_sessions' },
      { name: 'Preparation tracks', href: '/admin/tracks', icon: Route, permission: 'manage_preparation_tracks' },
      { name: 'Quest studio', href: '/admin/quest-studio', icon: ListTodo, permission: 'publish_quests' },
      { name: 'Question bank', href: '/admin/question-bank', icon: LibraryBig, permission: 'publish_quests' },
      { name: 'Announcements', href: '/admin/announcements', icon: Megaphone, permission: 'publish_announcements' },
    ] },
    { title: 'Installation', items: [
      { name: 'Settings', href: '/admin/settings', icon: Palette },
      { name: 'Admins', href: '/admin/roles', icon: ShieldCheck },
      { name: 'Batches', href: '/admin/batches', icon: UsersRound },
      { name: 'Integrations', href: '/admin/integrations', icon: Plug },
      { name: 'Activity log', href: '/admin/audit-log', icon: ScrollText },
    ] },
  ],
  student: [
    { title: 'Placements', items: [
      { name: 'Today', href: '/student', icon: Home },
      { name: 'Companies', href: '/student/companies', icon: Briefcase },
      { name: 'My resume', href: '/student/resume', icon: FileText },
      { name: 'Mock interviews', href: '/student/mock-interviews', icon: MessageCircleQuestion },
      { name: 'Interview patterns', href: '/student/interview-patterns', icon: Building2 },
    ] },
    { title: 'Practise', items: [
      { name: 'Daily Five', href: '/student/train', icon: Flame },
      { name: 'Quick sprint', href: '/student/train/sprint', icon: Timer },
      { name: 'CodeBox', href: '/student/codebox', icon: Code2 },
      { name: 'Speaking', href: '/student/train/communication', icon: Mic },
      { name: 'Mock exams', href: '/student/exams', icon: ClipboardList },
      { name: 'My progress', href: '/student/readiness', icon: Award },
    ] },
    { title: 'Learn', items: [
      { name: 'Knowledge Brain', href: '/student/knowledge-brain', icon: BookOpen },
      { name: 'AI Senior', href: '/student/ai-senior', icon: BrainCircuit },
      { name: 'Final-year project', href: '/student/fyp', icon: Folder },
    ] },
    { title: 'Together', items: [
      { name: 'My squad', href: '/student/squads', icon: Users },
      { name: 'My mentor', href: '/student/lineage', icon: GraduationCap },
      { name: 'Community', href: '/student/community-board', icon: MessagesSquare },
      { name: 'Get help', href: '/student/recovery-hub', icon: LifeBuoy },
      { name: 'Class attendance', href: '/student/campus', icon: CalendarCheck },
      { name: 'Inbox', href: '/student/inbox', icon: Inbox },
    ] },
  ],
  faculty: [
    { title: 'Teaching', items: [
      { name: 'Dashboard', href: '/faculty', icon: Home },
      { name: 'AI Senior', href: '/faculty/ai-insights', icon: BrainCircuit },
      { name: 'Mock exams', href: '/faculty/assessment-studio', icon: ClipboardList },
      { name: 'Review articles', href: '/faculty/knowledge-brain', icon: BookOpen },
    ] },
    { title: 'Mentoring', items: [
      { name: 'Students', href: '/faculty/students', icon: Users },
      { name: 'Mentoring', href: '/faculty/mentorship', icon: GraduationCap },
      { name: 'Final-year projects', href: '/faculty/fyp-repository', icon: Folder },
      { name: 'Support plans', href: '/faculty/recovery-hub', icon: Target },
    ] },
    { title: 'Reports', items: [
      { name: 'Companies', href: '/faculty/companies', icon: Briefcase },
      { name: 'Analytics', href: '/faculty/analytics', icon: BarChart3 },
      { name: 'Announcements', href: '/faculty/announcements', icon: Megaphone },
    ] },
    { title: 'Department', items: [
      { name: 'Batches', href: '/faculty/batch-management', icon: UsersRound },
      { name: 'Faculty', href: '/faculty/faculty-management', icon: UserCog },
      { name: 'Governance', href: '/faculty/governance', icon: ShieldCheck },
    ] },
  ],
  alumni: [
    { title: 'Network', items: [
      { name: 'Dashboard', href: '/alumni', icon: Home },
      { name: 'Knowledge Brain', href: '/alumni/knowledge-brain', icon: BookOpen },
      { name: 'My journey', href: '/alumni/journey', icon: Award },
      { name: 'My juniors', href: '/alumni/lineage', icon: Users },
    ] },
    { title: 'Give back', items: [
      { name: 'Share a story', href: '/alumni/contribute', icon: PenLine },
      { name: 'Community', href: '/alumni/community-board', icon: Briefcase },
      { name: 'Inbox', href: '/alumni/announcements', icon: Inbox },
    ] },
  ],
}

/** Only what this person may open and what is switched on here. */
export function navigationFor(portal: Portal, session: PortalSession, settings: OrgSettings): NavGroup[] {
  return NAVIGATION[portal]
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        isPathEnabled(item.href, settings)
        && canOpen(item.href, session)
        && (!item.permission || session.isSuperadmin || session.permissions.includes(item.permission))),
    }))
    .filter((group) => group.items.length > 0)
}

/** The bar at the bottom of a phone, most useful first; the rest is under "More". */
const TABS: Record<Portal, Array<[href: string, name: string]>> = {
  admin: [['/admin', 'Home'], ['/admin/companies', 'Companies'], ['/admin/members', 'Members'], ['/admin/tasks', 'Tasks'], ['/admin/announcements', 'News'], ['/admin/sessions', 'Sessions'], ['/admin/reports', 'Reports']],
  student: [['/student', 'Today'], ['/student/companies', 'Companies'], ['/student/train', 'Daily Five'], ['/student/codebox', 'Code'], ['/student/squads', 'Squad'], ['/student/exams', 'Exams'], ['/student/readiness', 'Progress']],
  faculty: [['/faculty', 'Home'], ['/faculty/students', 'Students'], ['/faculty/assessment-studio', 'Exams'], ['/faculty/mentorship', 'Mentoring'], ['/faculty/analytics', 'Reports']],
  alumni: [['/alumni', 'Home'], ['/alumni/lineage', 'Juniors'], ['/alumni/contribute', 'Share'], ['/alumni/community-board', 'Community'], ['/alumni/journey', 'Journey']],
}

export function tabsFor(portal: Portal, groups: NavGroup[]): NavItem[] {
  const items = groups.flatMap((group) => group.items)
  return TABS[portal]
    .flatMap(([href, name]) => {
      const item = items.find((entry) => entry.href === href)
      return item ? [{ ...item, name }] : []
    })
    .slice(0, 4)
}

/** The entry for the current page: the longest address it starts with. */
export function activeHref(pathname: string, items: NavItem[], portal: Portal): string | undefined {
  return items
    .filter(({ href }) => pathname === href || (href !== `/${portal}` && pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href
}
