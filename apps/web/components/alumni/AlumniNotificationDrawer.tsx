'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import { Button, EmptyState, Loading, Tabs } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'
import { getCurrentProfile } from '@/lib/current-profile'

export type AlumniNotificationItem = {
  id: string
  type: 'announcement' | 'community' | 'knowledge' | 'lineage' | 'system'
  title: string
  description: string
  timeAgo: string
  unread: boolean
  link: string
  actionLabel: string
}

type NotificationRow = {
  id: string
  title: string
  message: string
  notification_type: string
  category: string | null
  generated_at: string
  action_path: string | null
}

function relativeTime(value: string) {
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime())
  const minutes = Math.floor(elapsed / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return formatDate(value)
}

function displayType(row: NotificationRow): AlumniNotificationItem['type'] {
  if (row.category === 'community' || row.notification_type === 'community') return 'community'
  if (row.category === 'lineage' || row.notification_type === 'lineage') return 'lineage'
  if (row.category === 'knowledge' || row.notification_type === 'article') return 'knowledge'
  if (row.notification_type === 'announcement' || row.category === 'announcement') return 'announcement'
  return 'system'
}

function resolveActionLink(row: NotificationRow, type: AlumniNotificationItem['type']): { link: string; actionLabel: string } {
  if (row.action_path) {
    return { link: row.action_path, actionLabel: 'Open' }
  }
  switch (type) {
    case 'community':
      return { link: '/alumni/community-board', actionLabel: 'Open the community' }
    case 'lineage':
      return { link: '/alumni/lineage', actionLabel: 'See my juniors' }
    case 'knowledge':
      return { link: '/alumni/knowledge-brain', actionLabel: 'Read articles' }
    case 'announcement':
      return { link: '/alumni/announcements', actionLabel: 'Open' }
    default:
      return { link: '/alumni/announcements', actionLabel: 'Open' }
  }
}

interface AlumniNotificationDrawerProps {
  isOpen: boolean
  onClose: () => void
  onUnreadCountChange?: (count: number) => void
}

export function AlumniNotificationDrawer({
  isOpen,
  onClose,
  onUnreadCountChange,
}: AlumniNotificationDrawerProps) {
  const supabase = useMemo(() => createClient(), [])
  const [userId, setUserId] = useState('')
  const [notifications, setNotifications] = useState<AlumniNotificationItem[]>([])
  const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'announcements' | 'community'>('all')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const loadNotifications = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const me = await getCurrentProfile(supabase)
      if (!me?.id) return
      setUserId(me.id)

      const [{ data: rows, error: rowsError }, { data: reads, error: readsError }] = await Promise.all([
        supabase
          .from('notifications')
          .select('id, title, message, notification_type, category, generated_at, action_path')
          .eq('is_active', true)
          .or(`valid_until.is.null,valid_until.gt.${new Date().toISOString()}`)
          .order('generated_at', { ascending: false })
          .limit(50),
        supabase.from('notification_reads').select('notification_id').eq('user_id', me.id),
      ])

      if (rowsError || readsError) throw rowsError || readsError
      const readIds = new Set((reads ?? []).map((read) => read.notification_id))

      const items = ((rows ?? []) as NotificationRow[]).map((row) => {
        const type = displayType(row)
        const { link, actionLabel } = resolveActionLink(row, type)
        return {
          id: row.id,
          type,
          title: row.title,
          description: row.message,
          timeAgo: relativeTime(row.generated_at),
          unread: !readIds.has(row.id),
          link,
          actionLabel,
        }
      })

      setNotifications(items)
    } catch {
      setLoadError('Notifications could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    void loadNotifications()
  }, [loadNotifications])

  // Realtime subscription for live notifications
  useEffect(() => {
    if (!userId) return
    const channel = supabase
      .channel('alumni-notifications-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        () => {
          void loadNotifications()
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notification_reads', filter: `user_id=eq.${userId}` },
        () => {
          void loadNotifications()
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [supabase, userId, loadNotifications])

  // A native dialog keeps the focus inside and closes with Escape.
  const showDialog = useCallback((dialog: HTMLDialogElement | null) => {
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const unreadCount = notifications.filter((n) => n.unread).length

  useEffect(() => {
    onUnreadCountChange?.(unreadCount)
  }, [onUnreadCountChange, unreadCount])

  const markAllAsRead = async () => {
    const unread = notifications.filter((item) => item.unread).map((item) => item.id)
    if (!userId || unread.length === 0) return
    const { error } = await supabase.from('notification_reads').upsert(
      unread.map((notification_id) => ({ notification_id, user_id: userId })),
      { onConflict: 'notification_id,user_id' }
    )
    if (error) return setLoadError('This could not be saved.')
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
  }

  const markAsRead = async (id: string) => {
    if (!userId || !notifications.find((item) => item.id === id)?.unread) return
    const { error } = await supabase.from('notification_reads').upsert(
      { notification_id: id, user_id: userId },
      { onConflict: 'notification_id,user_id' }
    )
    if (error) return setLoadError('This could not be saved.')
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)))
  }

  const filtered = notifications.filter((n) => {
    if (activeTab === 'all') return true
    if (activeTab === 'unread') return n.unread
    if (activeTab === 'announcements') return n.type === 'announcement' || n.type === 'system'
    if (activeTab === 'community') return n.type === 'community' || n.type === 'lineage' || n.type === 'knowledge'
    return true
  })

  if (!isOpen) return null
  return (
    <dialog
      ref={showDialog}
      aria-label="Notifications"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-white p-0 text-text-main shadow-2xl backdrop:bg-black/50"
    >
      <div className="flex h-full flex-col">
        <div className="shrink-0 space-y-3 border-b border-border-light p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl">Notifications</h2>
              <p className="text-sm text-text-muted">{unreadCount ? `${unreadCount} new` : 'You have read everything.'}</p>
            </div>
            <button type="button" aria-label="Close notifications" onClick={onClose} className="-mr-2 -mt-1 flex h-11 w-11 items-center justify-center rounded-xl text-text-muted hover:bg-black/5"><X className="h-5 w-5" /></button>
          </div>
          <Tabs value={activeTab} onChange={setActiveTab} tabs={[{ id: 'all', label: 'All' }, { id: 'unread', label: 'New' }, { id: 'community', label: 'People' }, { id: 'announcements', label: 'News' }]} />
          {unreadCount > 0 && <Button variant="secondary" className="w-full" onClick={() => void markAllAsRead()}>Mark all as read</Button>}
        </div>

        <div className="custom-scrollbar flex-1 overflow-y-auto p-5">
          {loading && !notifications.length ? <Loading /> : loadError ? (
            <div role="alert" className="space-y-3 text-sm font-semibold text-red-700"><p>{loadError}</p><Button variant="secondary" onClick={() => void loadNotifications()}>Try again</Button></div>
          ) : !filtered.length ? <EmptyState title="Nothing here">News, questions from juniors and new posts appear here.</EmptyState> : (
            <ul className="space-y-3">
              {filtered.map((item) => (
                <li key={item.id}>
                  <Link href={item.link} onClick={() => { void markAsRead(item.id); onClose() }} className={`block rounded-2xl border p-4 ${item.unread ? 'border-brand-200 bg-brand-50' : 'border-border-light bg-white hover:bg-page-bg'}`}>
                    <span className="flex items-start justify-between gap-3"><strong className="text-sm">{item.title}</strong>{item.unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand"><span className="sr-only">New</span></span>}</span>
                    <span className="mt-1 line-clamp-2 text-sm text-text-muted">{item.description}</span>
                    <span className="mt-2 flex justify-between gap-3 text-xs"><span className="font-bold text-brand-800">{item.actionLabel}</span><span className="text-text-muted">{item.timeAgo}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex shrink-0 gap-2 border-t border-border-light p-4">
          <Link href="/alumni/announcements" onClick={onClose} className={`flex-1 ${buttonClass('secondary')}`}>All news</Link>
          <Link href="/alumni/settings" onClick={onClose} className={`flex-1 ${buttonClass('secondary')}`}>Settings</Link>
        </div>
      </div>
    </dialog>
  )
}
