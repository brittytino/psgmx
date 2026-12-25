'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, EmptyState, Loading, Notice, PageHeader, Tabs, useNotice } from '@/components/kit'
import { AnnouncementItem, type Announcement } from '@/components/LiveAnnouncements'
import { useSession } from '@/components/portal/session-context'
import { createClient } from '@/lib/supabase/client'

type Filter = 'all' | 'unread' | 'important'

export default function AnnouncementsPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, failure, clear } = useNotice()
  const [rows, setRows] = useState<Announcement[] | null>(null)
  const [read, setRead] = useState<Set<string>>(new Set())
  const [filter, setFilter] = useState<Filter>('all')

  const load = useCallback(async () => {
    const [list, reads] = await Promise.all([
      supabase.from('announcements').select('id, title, message, is_priority, created_at').or(`expiry_date.is.null,expiry_date.gt.${new Date().toISOString()}`).order('is_priority', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('announcement_reads').select('announcement_id').eq('user_id', session.id),
    ])
    if (list.error || reads.error) failure('Announcements could not be loaded. Check your connection and try again.')
    setRows(list.data ?? [])
    setRead(new Set((reads.data ?? []).map((row) => row.announcement_id)))
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function remember(ids: string[]) {
    const fresh = ids.filter((id) => !read.has(id))
    if (!fresh.length) return
    const { error } = await supabase.from('announcement_reads').upsert(fresh.map((id) => ({ announcement_id: id, user_id: session.id })), { onConflict: 'announcement_id,user_id' })
    if (error) failure('This could not be marked as read. Please try again.')
    else setRead((current) => new Set([...current, ...fresh]))
  }

  if (!rows) return <Loading />
  const unread = rows.filter((row) => !read.has(row.id)).length
  const visible = rows.filter((row) => filter === 'all' || (filter === 'unread' ? !read.has(row.id) : row.is_priority))
  return (
    <>
      <PageHeader title="Announcements" description={unread ? `You have ${unread} new.` : 'You have read everything.'}>
        {unread > 0 && <Button variant="secondary" onClick={() => void remember(rows.map((row) => row.id))}>Mark all as read</Button>}
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {notice?.tone === 'error' && !rows.length && <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>}
      {rows.length > 0 && <Tabs tabs={[{ id: 'all', label: 'All' }, { id: 'unread', label: 'New', count: unread }, { id: 'important', label: 'Important' }]} value={filter} onChange={setFilter} />}
      {visible.length > 0
        ? <ul className="space-y-3">{visible.map((row) => <AnnouncementItem key={row.id} row={row} unread={!read.has(row.id)} onOpen={() => void remember([row.id])} />)}</ul>
        : !notice && <EmptyState title={rows.length ? 'Nothing here' : 'No announcements yet'}>{rows.length ? 'Choose All to see every announcement.' : 'News from your placement team and department appears here.'}</EmptyState>}
    </>
  )
}
