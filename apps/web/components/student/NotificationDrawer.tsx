'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import { Button, EmptyState, Loading, Notice, useNotice } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { createClient } from '@/lib/supabase/client'

interface Item { id: string; title: string; message: string; generated_at: string; action_path: string | null; unread: boolean }

function relativeTime(value: string) {
  const minutes = Math.floor(Math.max(0, Date.now() - new Date(value).getTime()) / 60_000)
  if (minutes < 1) return 'Now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'Yesterday' : `${days} days ago`
}

interface NotificationDrawerProps { isOpen: boolean; onClose: () => void; onUnreadCountChange?: (count: number) => void }

/** Notifications behind the bell. It stays mounted so that the bell knows how many are new. */
export function NotificationDrawer({ isOpen, onClose, onUnreadCountChange }: NotificationDrawerProps) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { features } = useSettings()
  const { notice, failure, clear } = useNotice()
  const [items, setItems] = useState<Item[] | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  const load = useCallback(async () => {
    const [list, reads] = await Promise.all([
      supabase.from('notifications').select('id, title, message, generated_at, action_path').eq('is_active', true)
        .or(`valid_until.is.null,valid_until.gt.${new Date().toISOString()}`).order('generated_at', { ascending: false }).limit(50),
      supabase.from('notification_reads').select('notification_id').eq('user_id', session.id),
    ])
    if (list.error || reads.error) failure('Notifications could not be loaded. Check your connection and try again.')
    else clear()
    const read = new Set((reads.data ?? []).map((row) => row.notification_id))
    setItems((list.data ?? []).map((row) => ({ ...row, unread: !read.has(row.id) })))
  }, [supabase, session.id, failure, clear])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
    void load()
    const channel = supabase.channel('student-notifications-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => void load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notification_reads', filter: `user_id=eq.${session.id}` }, () => void load())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [supabase, session.id, load])

  const unread = (items ?? []).filter((item) => item.unread)
  const count = unread.length
  useEffect(() => { onUnreadCountChange?.(count) }, [onUnreadCountChange, count])
  useEffect(() => {
    if (isOpen && !dialog.current?.open) dialog.current?.showModal()
    if (!isOpen) dialog.current?.close()
  }, [isOpen])

  async function markRead(fresh: Item[]) {
    if (!fresh.length) return
    const ids = new Set(fresh.map((item) => item.id))
    const { error } = await supabase.from('notification_reads').upsert([...ids].map((id) => ({ notification_id: id, user_id: session.id })), { onConflict: 'notification_id,user_id' })
    if (error) return failure('This could not be marked as read. Please try again.')
    setItems((current) => (current ?? []).map((item) => ids.has(item.id) ? { ...item, unread: false } : item))
  }

  return (
    <dialog ref={dialog} aria-label="Notifications" onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-white p-0 text-text-main shadow-2xl backdrop:bg-black/50">
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border-light px-5 py-3">
          <h2 className="text-lg">Notifications</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-xl text-text-muted hover:bg-black/5"><X className="h-5 w-5" /></button>
        </header>
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
          {notice && <div className="space-y-3 p-4"><Notice notice={notice} onClose={clear} /><Button variant="secondary" onClick={() => void load()}>Try again</Button></div>}
          {!items ? <Loading /> : items.length > 0 ? (
            <ul className="divide-y divide-border-light">
              {items.map((item) => (
                <li key={item.id}>
                  <Link href={item.action_path || '/student/inbox'} onClick={() => { void markRead(item.unread ? [item] : []); onClose() }} className={`block px-5 py-4 hover:bg-black/[.02] ${item.unread ? 'bg-brand-50' : ''}`}>
                    <span className="flex items-start justify-between gap-3"><span className="min-w-0 break-words font-semibold">{item.title}</span><span className="shrink-0 text-xs leading-6 text-text-muted">{relativeTime(item.generated_at)}</span></span>
                    <span className="mt-1 line-clamp-2 text-sm leading-6 text-text-muted">{item.message}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : !notice && <div className="p-5"><EmptyState title="Nothing new">Reminders and messages for you appear here.</EmptyState></div>}
        </div>
        <footer className="flex flex-wrap gap-2 border-t border-border-light p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {count > 0 && <Button onClick={() => void markRead(unread)}>Mark all as read</Button>}
          {features.announcements && <Link href="/student/announcements" onClick={onClose} className={buttonClass('secondary')}>Announcements</Link>}
          <Link href="/student/settings" onClick={onClose} className={buttonClass('secondary')}>Settings</Link>
        </footer>
      </div>
    </dialog>
  )
}
