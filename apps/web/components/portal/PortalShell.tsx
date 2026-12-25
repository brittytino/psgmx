'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, Menu } from 'lucide-react'
import { forgetDevice } from '@/components/app/device'
import { AlumniHeaderSearch } from '@/components/alumni/AlumniHeaderSearch'
import { AlumniNotificationDrawer } from '@/components/alumni/AlumniNotificationDrawer'
import { BatchProvider, BatchSelect } from '@/components/admin/active-batch'
import { NotificationDrawer } from '@/components/student/NotificationDrawer'
import { StudentHeaderSearch } from '@/components/student/StudentHeaderSearch'
import { useSettings } from '@/components/providers/settings-provider'
import type { PortalSession } from '@/lib/session'
import type { OrgSettings } from '@/lib/settings/schema'
import { navigationFor, type Portal } from './navigation'
import { SessionProvider } from './session-context'
import Sidebar from './Sidebar'
import TabBar from './TabBar'

function roleName(portal: Portal, session: PortalSession, labels: OrgSettings['labels']): string {
  if (portal === 'admin') return session.isSuperadmin ? labels.superadmin : labels.admin
  if (portal === 'faculty') return session.roleLabel === 'HOD' ? labels.hod : labels.faculty
  if (portal === 'alumni') return labels.alumni
  return [labels.student, session.batchCode].filter(Boolean).join(' · ')
}

/** The frame around every portal page: menu, header, search and notifications. */
export default function PortalShell({ portal, session, children }: { portal: Portal; session: PortalSession; children: React.ReactNode }) {
  const router = useRouter()
  const settings = useSettings()
  const [menuOpen, setMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [unread, setUnread] = useState(0)

  async function logout() {
    await forgetDevice()
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined)
    router.replace('/login')
    router.refresh()
  }

  const Drawer = portal === 'alumni' ? AlumniNotificationDrawer : portal === 'student' ? NotificationDrawer : null
  const place = [settings.institution.name, settings.institution.department].filter(Boolean).join(' · ')

  const groups = navigationFor(portal, session, settings)

  const page = (
    <div className="flex h-dvh overflow-hidden text-text-main selection:bg-brand/20">
      <Sidebar
        portal={portal}
        title={settings.branding.short_name || settings.branding.app_name}
        subtitle={roleName(portal, session, settings.labels)}
        groups={groups}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onLogout={() => void logout()}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border-light bg-white px-4 sm:px-6 lg:px-8">
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-text-main hover:bg-black/5 lg:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            {portal === 'student' ? <StudentHeaderSearch />
              : portal === 'alumni' ? <AlumniHeaderSearch />
                : <p className="truncate text-sm font-semibold text-text-muted">{place}</p>}
          </div>
          {portal === 'admin' && <BatchSelect />}
          {Drawer && (
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label={unread ? `Open notifications, ${unread} unread` : 'Open notifications'}
              className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-light bg-white text-text-main hover:bg-black/5"
            >
              <Bell className="h-4 w-4" />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-on-brand">
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </button>
          )}
        </header>
        <main className="custom-scrollbar flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-6xl space-y-5 sm:space-y-6">{children}</div>
        </main>
        <TabBar portal={portal} groups={groups} onMore={() => setMenuOpen(true)} />
      </div>
      {Drawer && <Drawer isOpen={notificationsOpen} onClose={() => setNotificationsOpen(false)} onUnreadCountChange={setUnread} />}
    </div>
  )

  return (
    <SessionProvider value={session}>
      {portal === 'admin' ? <BatchProvider>{page}</BatchProvider> : page}
    </SessionProvider>
  )
}
