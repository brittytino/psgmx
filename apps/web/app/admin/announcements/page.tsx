'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Megaphone, Pencil, Plus, Trash2 } from 'lucide-react'
import { WithBatch, type Batch } from '@/components/admin/active-batch'
import { Button, Card, EmptyState, Field, Modal, Notice, PageHeader, Toggle, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { formatDateTime, toDateTimeInput } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Announcement { id: string; title: string; message: string; is_priority: boolean; expiry_date: string | null; created_at: string; batch_id: string | null }

export default function AnnouncementsPage() {
  return <WithBatch>{(batch) => <Announcements batch={batch} />}</WithBatch>
}

function Announcements({ batch }: { batch: Batch }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [rows, setRows] = useState<Announcement[] | null>(null)
  const [editing, setEditing] = useState<Partial<Announcement> | null>(null)
  const [removing, setRemoving] = useState<Announcement | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('announcements')
      .select('id, title, message, is_priority, expiry_date, created_at, batch_id')
      .or(`batch_id.eq.${batch.id},batch_id.is.null`).order('created_at', { ascending: false }).limit(200)
    if (error) failure(error)
    setRows(data ?? [])
  }, [supabase, batch.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  const [now] = useState(() => Date.now())
  return (
    <>
      <PageHeader title="Announcements" description="Shown on the students’ home page. Those with notifications switched on also get one.">
        <Button onClick={() => setEditing({ batch_id: batch.id })}><Plus className="h-4 w-4" /> New announcement</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {!rows ? <div className="h-40 animate-pulse rounded-2xl border border-border-light bg-white" /> : !rows.length ? <EmptyState>Nothing published yet.</EmptyState> : (
        <div className="space-y-3">
          {rows.map((row) => {
            const mine = row.batch_id !== null || session.allBatches
            const over = row.expiry_date !== null && new Date(row.expiry_date).getTime() < now
            return (
              <Card key={row.id} className={over ? 'opacity-60' : ''}>
                <div className="flex gap-3">
                  <Megaphone className={`mt-0.5 h-5 w-5 shrink-0 ${row.is_priority ? 'text-red-600' : 'text-brand'}`} />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base">{row.title}</h2>
                    <p className="mt-1 whitespace-pre-line break-words text-sm text-text-muted">{row.message}</p>
                    <p className="mt-2 text-xs text-text-muted">{formatDateTime(row.created_at)}{row.batch_id === null && ' · all batches'}{row.is_priority && ' · important'}{row.expiry_date && ` · ${over ? 'ended' : 'until'} ${formatDateTime(row.expiry_date)}`}</p>
                  </div>
                  {mine && <div className="flex shrink-0">
                    <button type="button" onClick={() => setEditing(row)} aria-label={`Edit ${row.title}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-black/5"><Pencil className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setRemoving(row)} aria-label={`Delete ${row.title}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                  </div>}
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {editing && <AnnouncementDialog batch={batch} initial={editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); success('The announcement was published.'); await load() }} />}
      {removing && (
        <Modal title="Delete this announcement?" onClose={() => setRemoving(null)}>
          <p className="text-sm text-text-muted">“{removing.title}” disappears for everyone.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button variant="danger" onClick={async () => {
              const { error } = await supabase.from('announcements').delete().eq('id', removing.id)
              setRemoving(null)
              if (error) failure(error)
              else await load()
            }}>Delete</Button>
          </div>
        </Modal>
      )}
    </>
  )
}

function AnnouncementDialog({ batch, initial, onClose, onSaved }: { batch: Batch; initial: Partial<Announcement>; onClose: () => void; onSaved: () => Promise<void> }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const [form, setForm] = useState({
    title: initial.title ?? '', message: initial.message ?? '', important: initial.is_priority ?? false,
    until: initial.expiry_date ? toDateTimeInput(initial.expiry_date) : '', everyone: initial.batch_id === null,
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const row = {
      title: form.title.trim(), message: form.message.trim(), is_priority: form.important,
      expiry_date: form.until ? new Date(form.until).toISOString() : null, batch_id: form.everyone ? null : batch.id,
    }
    const { error: problem } = initial.id
      ? await supabase.from('announcements').update(row).eq('id', initial.id)
      : await supabase.from('announcements').insert({ ...row, created_by: session.id })
    if (problem) {
      setError(problem.message)
      setBusy(false)
    } else await onSaved()
  }

  return (
    <Modal title={initial.id ? 'Edit announcement' : 'New announcement'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Title"><input required autoFocus maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} /></Field>
        <Field label="Message"><textarea required rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={inputClass} /></Field>
        <Field label="Hide after (optional)"><input type="datetime-local" value={form.until} onChange={(e) => setForm({ ...form, until: e.target.value })} className={inputClass} /></Field>
        <Toggle label="Important" hint="Highlighted at the top." checked={form.important} onChange={(important) => setForm({ ...form, important })} />
        {session.allBatches && <Toggle label="Show to all batches" checked={form.everyone} onChange={(everyone) => setForm({ ...form, everyone })} />}
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Publish</Button></div>
      </form>
    </Modal>
  )
}
