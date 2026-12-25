'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { Button, Card, EmptyState, PageHeader } from '@/components/admin/ui'
import { downloadCsv } from '@/lib/csv'
import { formatDateTime } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Entry { id: string; actor_id: string | null; action: string; entity_id: string | null; metadata: unknown; created_at: string; batches: { batch_code: string } | null }

const PAGE = 100

/** ADMIN_ROLE_GRANTED → Admin role granted */
const readable = (action: string) => action.charAt(0).toUpperCase() + action.slice(1).toLowerCase().replaceAll('_', ' ')

function details(metadata: unknown): string {
  if (!metadata || typeof metadata !== 'object') return ''
  return Object.entries(metadata)
    .filter(([, value]) => value !== null && value !== '' && !(Array.isArray(value) && !value.length))
    .map(([key, value]) => `${key.replaceAll('_', ' ')}: ${typeof value === 'object' ? (Array.isArray(value) ? value.join(', ') : JSON.stringify(value)) : value}`)
    .join(' · ')
}

export default function AuditLogPage() {
  const supabase = useMemo(() => createClient(), [])
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [names, setNames] = useState<Record<string, string>>({})
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (before?: string) => {
    let request = supabase.from('audit_logs').select('id, actor_id, action, entity_id, metadata, created_at, batches(batch_code)').order('created_at', { ascending: false }).limit(PAGE)
    if (before) request = request.lt('created_at', before)
    const { data, error: problem } = await request
    if (problem) return setError(problem.message)
    const page = data as unknown as Entry[]
    const ids = [...new Set(page.flatMap((entry) => [entry.actor_id, entry.entity_id]).filter((id): id is string => Boolean(id)))]
    const { data: people } = ids.length ? await supabase.rpc('get_people', { p_ids: ids }) : { data: [] }
    setNames((known) => ({ ...known, ...Object.fromEntries((people ?? []).map((person) => [person.id, person.name])) }))
    setEntries((shown) => (before ? [...(shown ?? []), ...page] : page))
    setMore(page.length === PAGE)
  }, [supabase])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  const actor = (entry: Entry) => (entry.actor_id ? names[entry.actor_id] ?? 'Former member' : 'System')
  const about = (entry: Entry) => (entry.entity_id && entry.entity_id !== entry.actor_id ? names[entry.entity_id] ?? '' : '')

  return (
    <>
      <PageHeader title="Activity log" description="Who changed what. Entries cannot be edited or deleted here.">
        <Button variant="secondary" disabled={!entries?.length} onClick={() => downloadCsv('activity-log.csv', [['Time', 'Who', 'What', 'About', 'Batch', 'Details'], ...entries!.map((entry) => [entry.created_at, actor(entry), readable(entry.action), about(entry), entry.batches?.batch_code ?? '', details(entry.metadata)])])}><Download className="h-4 w-4" /> Export</Button>
      </PageHeader>
      <Card className="!p-0">
        {error ? <p role="alert" className="p-5 text-sm font-semibold text-red-700">{error}</p>
          : !entries ? <div className="h-64 animate-pulse bg-black/[.02]" />
            : !entries.length ? <div className="p-5"><EmptyState>Nothing has happened yet.</EmptyState></div> : (
              <ul className="divide-y divide-border-light">
                {entries.map((entry) => (
                  <li key={entry.id} className="grid gap-1 px-5 py-3.5 text-sm sm:grid-cols-[170px_1fr] sm:gap-4">
                    <time dateTime={entry.created_at} className="text-[13px] text-text-muted">{formatDateTime(entry.created_at)}</time>
                    <div className="min-w-0">
                      <p><strong>{actor(entry)}</strong> · {readable(entry.action)}{about(entry) && <> · {about(entry)}</>}{entry.batches && <span className="text-text-muted"> · {entry.batches.batch_code}</span>}</p>
                      {details(entry.metadata) && <p className="mt-0.5 break-words text-[13px] text-text-muted">{details(entry.metadata)}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
      </Card>
      {more && entries && <div className="flex justify-center"><Button variant="secondary" onClick={() => void load(entries.at(-1)!.created_at)}>Show older entries</Button></div>}
    </>
  )
}
