import {
  Activity, Award, BarChart3, BookOpen, BrainCircuit, Briefcase, Building2, CalendarClock, CheckSquare,
  ClipboardCheck, ClipboardList, Code2, Folder, GraduationCap, Home, Inbox, LayoutDashboard, LibraryBig, ListTodo,
  Megaphone, Palette, PenLine, Plug, Rocket, Route, ScrollText, ShieldCheck, Smartphone, Target, UserCog,
  UserRoundCog, Users, UsersRound, Zap, type LucideIcon,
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
      { name: 'Squads & mentors', href: '/admin/squads', icon: Users, permission: 'configure_teams' },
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
      { name: 'Mobile rollout', href: '/admin/rollout', icon: Rocket },
      { name: 'Activity log', href: '/admin/audit-log', icon: ScrollText },
    ] },
  ],
  student: [
    { title: 'Practice', items: [
      { name: 'Today', href: '/student', icon: Home },
      { name: 'Train', href: '/student/train', icon: Zap },
      { name: 'CodeBox', href: '/student/codebox', icon: Code2 },
      { name: 'Readiness', href: '/student/progress', icon: Award },
    ] },
    { title: 'Prepare', items: [
      { name: 'AI Senior', href: '/student/ai-senior', icon: BrainCircuit },
      { name: 'Mock exams', href: '/student/exams', icon: ClipboardList },
      { name: 'Interview patterns', href: '/student/interview-patterns', icon: Building2 },
      { name: 'Recovery support', href: '/student/recovery-hub', icon: Target },
    ] },
    { title: 'Community', items: [
      { name: 'Knowledge Brain', href: '/student/knowledge-brain', icon: BookOpen },
      { name: 'My squad', href: '/student/squads', icon: Users },
      { name: 'Lineage mentors', href: '/student/lineage', icon: GraduationCap },
      { name: 'Community board', href: '/student/community-board', icon: Megaphone },
      { name: 'Final-year project', href: '/student/fyp', icon: Folder },
      { name: 'Inbox', href: '/student/inbox', icon: Inbox },
    ] },
  ],
  faculty: [
    { title: 'Teaching', items: [
      { name: 'Dashboard', href: '/faculty', icon: Home },
      { name: 'AI Senior insights', href: '/faculty/ai-insights', icon: BrainCircuit },
      { name: 'Assessment studio', href: '/faculty/assessment-studio', icon: ClipboardList },
      { name: 'Knowledge Brain', href: '/faculty/knowledge-brain', icon: BookOpen },
    ] },
    { title: 'Mentoring', items: [
      { name: 'Students', href: '/faculty/students', icon: Users },
      { name: 'Mentorship', href: '/faculty/mentorship', icon: GraduationCap },
      { name: 'Final-year projects', href: '/faculty/fyp-repository', icon: Folder },
      { name: 'Recovery hub', href: '/faculty/recovery-hub', icon: Target },
    ] },
    { title: 'Reports', items: [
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
      { name: 'My lineage', href: '/alumni/lineage', icon: Users },
    ] },
    { title: 'Give back', items: [
      { name: 'Share a story', href: '/alumni/contribute', icon: PenLine },
      { name: 'Community board', href: '/alumni/community-board', icon: Briefcase },
      { name: 'Inbox', href: '/alumni/announcements', icon: Inbox },
    ] },
  ],
}

const MOBILE_APP: NavItem = { name: 'Mobile app', href: '/download', icon: Smartphone }

/** Only what this person may open and what is switched on here. */
export function navigationFor(portal: Portal, session: PortalSession, settings: OrgSettings): NavGroup[] {
  const groups = NAVIGATION[portal]
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        isPathEnabled(item.href, settings)
        && canOpen(item.href, session)
        && (!item.permission || session.isSuperadmin || session.permissions.includes(item.permission))),
    }))
    .filter((group) => group.items.length > 0)
  if (portal === 'student' && settings.features.mobile_app && groups.length) {
    groups[groups.length - 1] = { ...groups[groups.length - 1], items: [...groups[groups.length - 1].items, MOBILE_APP] }
  }
  return groups
}
