'use client'

import React, { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { GraduationCap, LogOut, PanelLeftClose, PanelLeftOpen, Settings, ShieldCheck, Users, X } from 'lucide-react'
import Avatar from '@/components/basic/Avatar'
import Logo from '@/components/basic/Logo'
import { useSettings } from '@/components/providers/settings-provider'
import { homePath, isStaff } from '@/lib/access'
import { activeHref, type NavGroup, type Portal } from './navigation'
import { useSession } from './session-context'

const COLLAPSED_KEY = 'sidebar_collapsed'
const COLLAPSED_EVENT = 'sidebar-collapsed'

function useCollapsed(): [boolean, () => void] {
  const collapsed = useSyncExternalStore(
    (notify) => {
      window.addEventListener(COLLAPSED_EVENT, notify)
      return () => window.removeEventListener(COLLAPSED_EVENT, notify)
    },
    () => localStorage.getItem(COLLAPSED_KEY) === '1',
    () => false,
  )
  return [collapsed, () => {
    localStorage.setItem(COLLAPSED_KEY, collapsed ? '0' : '1')
    window.dispatchEvent(new Event(COLLAPSED_EVENT))
  }]
}

interface SidebarProps {
  portal: Portal
  title: string
  subtitle: string
  groups: NavGroup[]
  /** On phones the sidebar is a drawer. */
  open: boolean
  onClose: () => void
  onLogout: () => void
}

export default function Sidebar({ portal, title, subtitle, groups, open, onClose, onLogout }: SidebarProps) {
  const pathname = usePathname()
  const session = useSession()
  const { labels } = useSettings()
  const [collapsed, toggleCollapsed] = useCollapsed()

  // Collapsing only applies from the "lg" breakpoint; the drawer is always full width.
  const hideWhenCollapsed = collapsed ? 'lg:hidden' : ''
  const settingsHref = portal === 'alumni' ? '/alumni/settings' : portal === 'faculty' ? '/faculty/settings' : null
  const accountHref = settingsHref ?? (session.roleLabel === 'Student' ? '/student/settings' : `${homePath(session.roleLabel)}/settings`)

  const switches = [
    portal !== 'admin' && session.isAdmin && { href: '/admin', label: 'Admin console', icon: ShieldCheck },
    portal === 'admin' && { href: homePath(session.roleLabel), label: `${labels[session.roleLabel === 'Student' ? 'student' : session.roleLabel === 'Alumni' ? 'alumni' : 'faculty']} view`, icon: GraduationCap },
    portal !== 'faculty' && session.isSuperadmin && !isStaff(session) && { href: '/faculty', label: `${labels.faculty} view`, icon: Users },
  ].filter((entry): entry is { href: string; label: string; icon: typeof Users } => Boolean(entry))

  const current = activeHref(pathname, groups.flatMap((group) => group.items), portal)

  const itemClass = (active: boolean) => `group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm lg:min-h-10 transition-colors ${collapsed ? 'lg:justify-center lg:px-0' : ''} ${
    active ? 'bg-brand-100 font-bold text-text-main' : 'font-semibold text-text-muted hover:bg-black/[.035] hover:text-text-main'}`

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`fixed inset-y-0 left-0 z-50 pb-[env(safe-area-inset-bottom)] lg:pb-0 flex w-[272px] flex-col border-r border-border-light bg-white transition-[transform,width,visibility] duration-200 lg:static lg:visible lg:translate-x-0 ${open ? 'visible translate-x-0 shadow-2xl lg:shadow-none' : 'invisible -translate-x-full'} ${collapsed ? 'lg:w-[72px]' : 'lg:w-[256px]'}`}
        aria-label="Main navigation"
      >
        <div className={`flex h-16 shrink-0 items-center gap-3 border-b border-border-light px-4 ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}>
          <Link href={groups[0]?.items[0]?.href ?? '/'} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-3 lg:flex-initial" aria-label={`${title}, home`}>
            <Logo size={36} />
            <span className={`min-w-0 ${hideWhenCollapsed}`}>
              <span className="block truncate font-heading text-[15px] font-bold leading-tight text-text-main">{title}</span>
              <span className="block truncate text-xs font-medium text-text-muted">{subtitle}</span>
            </span>
          </Link>
          <button type="button" onClick={onClose} aria-label="Close menu" className="flex h-10 w-10 items-center justify-center rounded-xl text-text-muted hover:bg-black/5 lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Pages" className="custom-scrollbar flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {groups.map((group) => (
            <div key={group.title}>
              <p className={`px-3 pb-1.5 text-xs font-semibold text-text-muted ${hideWhenCollapsed}`}>{group.title}</p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = item.href === current
                  return (
                    <li key={item.href}>
                      <Link href={item.href} onClick={onClose} title={collapsed ? item.name : undefined} aria-current={active ? 'page' : undefined} className={itemClass(active)}>
                        <item.icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-brand' : 'text-text-muted group-hover:text-text-main'}`} aria-hidden="true" />
                        <span className={`truncate ${hideWhenCollapsed}`}>{item.name}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          {switches.length > 0 && (
            <ul className="space-y-0.5 border-t border-border-light pt-3">
              {switches.map((entry) => (
                <li key={entry.href}>
                  <Link href={entry.href} onClick={onClose} title={collapsed ? entry.label : undefined} className={itemClass(false)}>
                    <entry.icon className="h-[18px] w-[18px] shrink-0 text-brand" aria-hidden="true" />
                    <span className={`truncate ${hideWhenCollapsed}`}>{entry.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-border-light p-3">
          <div className={`flex items-center gap-3 px-2 py-1.5 ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}>
            <Avatar name={session.name} avatarUrl={session.avatarUrl} size={34} className="rounded-xl" />
            <span className={`min-w-0 ${hideWhenCollapsed}`}>
              <span className="block truncate text-[13px] font-bold leading-tight text-text-main">{session.name}</span>
              <span className="block truncate text-xs font-medium text-text-muted">{session.regNo || session.email}</span>
            </span>
          </div>
          <div className={`flex gap-1 ${collapsed ? 'lg:flex-col' : ''}`}>
            <Link href={accountHref} onClick={onClose} title="Account settings" aria-label="Account settings" className="flex h-9 flex-1 items-center justify-center rounded-lg text-text-muted hover:bg-black/5 lg:min-h-9">
              <Settings className="h-4 w-4" />
            </Link>
            <button type="button" onClick={onLogout} title="Sign out" aria-label="Sign out" className="flex h-9 flex-1 items-center justify-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600 lg:min-h-9">
              <LogOut className="h-4 w-4" />
            </button>
            <button type="button" onClick={toggleCollapsed} title={collapsed ? 'Expand menu' : 'Collapse menu'} aria-label={collapsed ? 'Expand menu' : 'Collapse menu'} className="hidden h-9 flex-1 items-center justify-center rounded-lg text-text-muted hover:bg-black/5 lg:flex lg:min-h-9">
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
