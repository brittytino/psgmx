'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Badge, Button, EmptyState, Loading, Notice, SearchInput, Tabs, useNotice } from '@/components/kit'
import { getCurrentProfile } from '@/lib/current-profile'
import { formatDateTime } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

export interface Announcement { id: string; title: string; message: string; is_priority: boolean; created_at: string; batch_id?: string | null }

/** One announcement; the full text opens on a tap. */
export function AnnouncementItem({ row, unread = false, batch, onOpen }: { row: Announcement; unread?: boolean; batch?: string; onOpen?: () => void }) {
  return (
    <li>
      <details onToggle={(event) => { if (event.currentTarget.open) onOpen?.() }} className={`group rounded-2xl border bg-white ${unread ? 'border-brand-300' : 'border-border-light'}`}>
        <summary className="flex min-h-16 cursor-pointer list-none items-start gap-3 rounded-2xl p-4 focus-visible:outline-2 focus-visible:outline-brand sm:p-5 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 text-base">{unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand"><span className="sr-only">New</span></span>}<span className="min-w-0 break-words">{row.title}</span></h2>
            <p className="mt-1 text-sm text-text-muted">{formatDateTime(row.created_at)}</p>
            <p className="mt-2 line-clamp-2 text-[15px] leading-6 text-text-muted group-open:hidden">{row.message}</p>
          </div>
          {row.is_priority && <Badge tone="warn">Important</Badge>}
          {batch && <Badge>{batch}</Badge>}
          <ChevronDown className="mt-0.5 h-5 w-5 shrink-0 text-text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <p className="whitespace-pre-wrap break-words px-4 pb-5 text-[15px] leading-7 text-text-main sm:px-5">{row.message}</p>
      </details>
    </li>
  )
}

/** Current announcements, updated as they are published. */
export function LiveAnnouncements({ audience = 'my-batch' }: { audience?: 'my-batch' | 'all-visible' }) {
  const supabase = useMemo(() => createClient(), [])
  const { notice, failure, clear } = useNotice()
  const [rows, setRows] = useState<Announcement[] | null>(null)
  const [batches, setBatches] = useState<Map<string, string>>(new Map())
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'important'>('all')

  const load = useCallback(async () => {
    let request = supabase.from('announcements').select('id, title, message, is_priority, created_at, batch_id')
      .or(`expiry_date.is.null,expiry_date.gte.${new Date().toISOString()}`)
      .order('is_priority', { ascending: false }).order('created_at', { ascending: false }).limit(100)
    if (audience === 'my-batch') {
      const me = await getCurrentProfile(supabase)
      if (me?.batch_id) request = request.or(`batch_id.is.null,batch_id.eq.${me.batch_id}`)
    }
    const { data, error } = await request
    if (error) failure('Announcements could not be loaded. Check your connection and try again.')
    else clear()
    setRows(data ?? [])
    const ids = [...new Set((data ?? []).flatMap((row) => row.batch_id ?? []))]
    if (ids.length) {
      const { data: codes } = await supabase.from('batches').select('id, batch_code').in('id', ids)
      setBatches(new Map((codes ?? []).map((batch) => [batch.id, batch.batch_code])))
    }
  }, [audience, supabase, failure, clear])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
    void load()
    const channel = supabase.channel('announcements-live-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => void load()).subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [supabase, load])

  if (!rows) return <Loading />
  const search = query.trim().toLowerCase()
  const found = rows.filter((row) => (filter === 'all' || row.is_priority) && `${row.title} ${row.message}`.toLowerCase().includes(search))
  return (
    <div className="space-y-4">
      <Notice notice={notice} onClose={clear} />
      {notice && <Button variant="secondary" onClick={() => void load()}>Try again</Button>}
      {rows.length > 0 && (
        <div className="space-y-2">
          <SearchInput label="Search announcements" value={query} onChange={(event) => setQuery(event.target.value)} />
          <Tabs tabs={[{ id: 'all', label: 'All' }, { id: 'important', label: 'Important' }]} value={filter} onChange={setFilter} />
        </div>
      )}
      {found.length > 0 && <ul className="space-y-3">{found.map((row) => <AnnouncementItem key={row.id} row={row} batch={row.batch_id ? batches.get(row.batch_id) : undefined} />)}</ul>}
      {!found.length && !notice && <EmptyState title={rows.length ? 'Nothing found' : 'No announcements yet'} pose="wave">{rows.length ? 'Try another word or show all.' : 'News from the placement team and department appears here.'}</EmptyState>}
    </div>
  )
}
