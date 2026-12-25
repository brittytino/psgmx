'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { CalendarClock, ClipboardCheck, Lock, MapPin, Pencil, Plus, Trash2, Unlock } from 'lucide-react'
import { WithBatch, type Batch } from '@/components/admin/active-batch'
import { Button, Card, EmptyState, Field, inputClass, Modal, Notice, PageHeader, useNotice } from '@/components/admin/ui'
import { useSession } from '@/components/portal/session-context'
import { formatDateTime, toDateTimeInput } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface SessionRow {
  id: string
  topic: string
  description: string | null
  session_type: string | null
  session_mode: string | null
  location: string | null
  session_datetime: string
  duration_minutes: number | null
  is_locked: boolean | null
}

// The mobile app offers the same list.
const TYPES = ['Skill Workshop', 'Mock Test', 'Workshop', 'Webinar', 'Other']

export default function SessionsPage() {
  return <WithBatch>{(batch) => <Sessions batch={batch} />}</WithBatch>
}

function Sessions({ batch }: { batch: Batch }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [rows, setRows] = useState<SessionRow[] | null>(null)
  const [editing, setEditing] = useState<Partial<SessionRow> | null>(null)
  const [removing, setRemoving] = useState<SessionRow | null>(null)
  const mayMark = session.isSuperadmin || session.permissions.includes('mark_preparation_participation')

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('placement_sessions')
      .select('id, topic, description, session_type, session_mode, location, session_datetime, duration_minutes, is_locked')
      .eq('batch_id', batch.id).order('session_datetime', { ascending: false })
    if (error) failure(error)
    setRows(data ?? [])
  }, [supabase, batch.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function toggleLock(row: SessionRow) {
    const { error } = await supabase.from('placement_sessions').update({ is_locked: !row.is_locked }).eq('id', row.id)
    if (error) return failure(error)
    await load()
  }

  async function remove(row: SessionRow) {
    setRemoving(null)
    const { error } = await supabase.from('placement_sessions').delete().eq('id', row.id)
    if (error) return failure(error)
    success(`“${row.topic}” was deleted.`)
    await load()
  }

  const [now] = useState(() => Date.now())
  const ends = (row: SessionRow) => new Date(row.session_datetime).getTime() + (row.duration_minutes ?? 60) * 60_000
  const upcoming = (rows ?? []).filter((row) => ends(row) >= now).reverse()
  const past = (rows ?? []).filter((row) => ends(row) < now)

  const list = (title: string, items: SessionRow[], empty: string) => (
    <Card title={title}>
      {!items.length ? <EmptyState>{empty}</EmptyState> : (
        <ul className="divide-y divide-border-light">
          {items.map((row) => (
            <li key={row.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
              <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-page-bg sm:flex"><CalendarClock className="h-5 w-5 text-brand" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{row.topic}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-text-muted">
                  {formatDateTime(row.session_datetime)} · {row.duration_minutes} min · {row.session_type}
                  {row.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{row.location}</span>}
                </p>
              </div>
              <div className="flex shrink-0 items-center">
                {mayMark && <Link href={`/admin/attendance?session=${row.id}`} className="mr-1 inline-flex h-10 items-center gap-2 rounded-xl border border-border-light px-3 text-[13px] font-bold hover:bg-black/[.03]"><ClipboardCheck className="h-4 w-4" /> Attendance</Link>}
                <button type="button" onClick={() => void toggleLock(row)} aria-label={row.is_locked ? `Unlock attendance of ${row.topic}` : `Lock attendance of ${row.topic}`} title={row.is_locked ? 'Attendance is locked' : 'Attendance can be changed'} className={`flex h-10 w-10 items-center justify-center rounded-lg hover:bg-black/5 ${row.is_locked ? 'text-brand' : 'text-text-muted'}`}>{row.is_locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}</button>
                <button type="button" onClick={() => setEditing(row)} aria-label={`Edit ${row.topic}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-black/5"><Pencil className="h-4 w-4" /></button>
                <button type="button" onClick={() => setRemoving(row)} aria-label={`Delete ${row.topic}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )

  return (
    <>
      <PageHeader title="Sessions" description={`Workshops, mock tests and talks for batch ${batch.batch_code}. Students see them on their home page.`}>
        <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" /> New session</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {!rows ? <div className="h-40 animate-pulse rounded-2xl border border-border-light bg-white" /> : (
        <>
          {list('Upcoming', upcoming, 'Nothing planned yet.')}
          {past.length > 0 && list('Past', past, '')}
        </>
      )}
      {editing && <SessionDialog batchId={batch.id} initial={editing} onClose={() => setEditing(null)} onSaved={async (topic) => { setEditing(null); success(`“${topic}” was saved.`); await load() }} />}
      {removing && (
        <Modal title={`Delete “${removing.topic}”?`} onClose={() => setRemoving(null)}>
          <p className="text-sm text-text-muted">Its attendance is deleted too, which changes the students’ attendance percentage.</p>
          <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button><Button variant="danger" onClick={() => void remove(removing)}>Delete</Button></div>
        </Modal>
      )}
    </>
  )
}

function SessionDialog({ batchId, initial, onClose, onSaved }: { batchId: string; initial: Partial<SessionRow>; onClose: () => void; onSaved: (topic: string) => Promise<void> }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const [form, setForm] = useState({
    topic: initial.topic ?? '',
    description: initial.description ?? '',
    session_type: initial.session_type ?? TYPES[0],
    session_mode: initial.session_mode ?? 'Offline',
    location: initial.location ?? '',
    when: initial.session_datetime ? toDateTimeInput(initial.session_datetime) : '',
    duration_minutes: initial.duration_minutes ?? 60,
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }))

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const { when, ...rest } = form
    const row = {
      ...rest, topic: form.topic.trim(), description: form.description.trim() || null, location: form.location.trim() || 'TBA',
      session_datetime: new Date(when).toISOString(),
    }
    const { error: problem } = initial.id
      ? await supabase.from('placement_sessions').update(row).eq('id', initial.id)
      : await supabase.from('placement_sessions').insert({ ...row, batch_id: batchId, scheduled_by: session.id })
    if (problem) {
      setError(problem.message)
      setBusy(false)
    } else await onSaved(row.topic)
  }

  return (
    <Modal title={initial.id ? 'Edit session' : 'New session'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Topic"><input required autoFocus maxLength={200} value={form.topic} onChange={(e) => set({ topic: e.target.value })} placeholder="Mock group discussion" className={inputClass} /></Field>
        <Field label="Details (optional)"><textarea rows={3} value={form.description} onChange={(e) => set({ description: e.target.value })} className={inputClass} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date and time"><input required type="datetime-local" value={form.when} onChange={(e) => set({ when: e.target.value })} className={inputClass} /></Field>
          <Field label="Length in minutes"><input required type="number" min={5} max={1440} value={Number.isNaN(form.duration_minutes) ? '' : form.duration_minutes} onChange={(e) => set({ duration_minutes: e.target.valueAsNumber })} className={inputClass} /></Field>
          <Field label="Type"><select value={form.session_type} onChange={(e) => set({ session_type: e.target.value })} className={inputClass}>{TYPES.map((type) => <option key={type}>{type}</option>)}</select></Field>
          <Field label="Place"><select value={form.session_mode} onChange={(e) => set({ session_mode: e.target.value })} className={inputClass}><option value="Offline">On campus</option><option value="Online">Online</option></select></Field>
        </div>
        <Field label={form.session_mode === 'Online' ? 'Meeting link' : 'Room'}><input maxLength={255} value={form.location} onChange={(e) => set({ location: e.target.value })} className={inputClass} /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div>
      </form>
    </Modal>
  )
}
