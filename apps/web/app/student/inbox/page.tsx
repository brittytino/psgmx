'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, EmptyState, Loading, Notice, PageHeader, Tabs, useNotice } from '@/components/kit'
import { useSession } from '@/components/portal/session-context'
import { formatDateTime } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Item { id: string; title: string; message: string; generated_at: string; read: boolean }

export default function InboxPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, failure, clear } = useNotice()
  const [items, setItems] = useState<Item[] | null>(null)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')

  const load = useCallback(async () => {
    const [list, reads] = await Promise.all([
      supabase.from('notifications').select('id, title, message, generated_at').eq('is_active', true).or(`valid_until.is.null,valid_until.gt.${new Date().toISOString()}`).order('generated_at', { ascending: false }).limit(100),
      supabase.from('notification_reads').select('notification_id').eq('user_id', session.id),
    ])
    if (list.error || reads.error) failure('Your inbox could not be loaded. Check your connection and try again.')
    const read = new Set((reads.data ?? []).map((row) => row.notification_id))
    setItems((list.data ?? []).map((row) => ({ ...row, read: read.has(row.id) })))
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function markRead(fresh: Item[]) {
    if (!fresh.length) return
    const ids = new Set(fresh.map((item) => item.id))
    const { error } = await supabase.from('notification_reads').upsert([...ids].map((id) => ({ notification_id: id, user_id: session.id })), { onConflict: 'notification_id,user_id' })
    if (error) return failure('This could not be marked as read. Please try again.')
    setItems((current) => (current ?? []).map((item) => ids.has(item.id) ? { ...item, read: true } : item))
  }

  if (!items) return <Loading />
  const unread = items.filter((item) => !item.read)
  const visible = filter === 'unread' ? unread : items
  return (
    <>
      <PageHeader title="Inbox" description={unread.length ? `You have ${unread.length} new.` : 'You have read everything.'}>
        {unread.length > 0 && <Button variant="secondary" onClick={() => void markRead(unread)}>Mark all as read</Button>}
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {notice?.tone === 'error' && !items.length && <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>}
      {items.length > 0 && <Tabs tabs={[{ id: 'all', label: 'All' }, { id: 'unread', label: 'New', count: unread.length }]} value={filter} onChange={setFilter} />}
      {visible.length > 0
        ? (
          <ul className="divide-y divide-border-light overflow-hidden rounded-2xl border border-border-light bg-white">
            {visible.map((item) => (
              <li key={item.id} className={`p-4 sm:p-5 ${item.read ? '' : 'bg-brand-50'}`}>
                <h2 className="break-words text-base">{item.title}</h2>
                <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-6 text-text-muted">{item.message}</p>
                <div className="mt-1 flex min-h-11 items-center justify-between gap-3 text-sm text-text-muted">
                  {formatDateTime(item.generated_at)}
                  {!item.read && <button type="button" onClick={() => void markRead([item])} className="min-h-11 font-bold text-brand-800 hover:underline">Mark as read</button>}
                </div>
              </li>
            ))}
          </ul>
        )
        : !notice && <EmptyState title={items.length ? 'Nothing new' : 'No messages yet'}>{items.length ? 'Choose All to see older messages.' : 'Reminders and messages for you appear here.'}</EmptyState>}
    </>
  )
}
