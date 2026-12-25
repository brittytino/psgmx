'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import { WithBatch, type Batch } from '@/components/admin/active-batch'
import { Button, Card, EmptyState, Field, Modal, Notice, PageHeader, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { formatDay, localDay } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Task { id: string; date: string; topic_type: string; title: string; subject: string | null; reference_link: string | null }

const TYPES: Record<string, { label: string; badge: string }> = {
  leetcode: { label: 'Coding', badge: 'bg-orange-50 text-orange-800' },
  core: { label: 'Core subject', badge: 'bg-sky-50 text-sky-800' },
}

export default function TasksPage() {
  return <WithBatch>{(batch) => <Tasks batch={batch} />}</WithBatch>
}

function Tasks({ batch }: { batch: Batch }) {
  const supabase = useMemo(() => createClient(), [])
  const { notice, success, failure, clear } = useNotice()
  const [tasks, setTasks] = useState<Task[] | null>(null)
  const [editing, setEditing] = useState<Partial<Task> | null>(null)
  const [removing, setRemoving] = useState<Task | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('daily_tasks').select('id, date, topic_type, title, subject, reference_link').eq('batch_id', batch.id).order('date', { ascending: false }).order('topic_type').limit(200)
    if (error) failure(error)
    setTasks(data ?? [])
  }, [supabase, batch.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  const days = [...new Set((tasks ?? []).map((task) => task.date))]
  const today = localDay()

  return (
    <>
      <PageHeader title="Daily tasks" description="One coding and one core-subject task per day. Tasks for later days stay hidden until then.">
        <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" /> New task</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {!tasks ? <div className="h-48 animate-pulse rounded-2xl border border-border-light bg-white" /> : !tasks.length ? <EmptyState>No tasks yet.</EmptyState> : (
        <div className="space-y-4">
          {days.map((day) => (
            <Card key={day} title={`${formatDay(day)}${day === today ? ' · today' : day > today ? ' · planned' : ''}`}>
              <ul className="divide-y divide-border-light">
                {tasks.filter((task) => task.date === day).map((task) => (
                  <li key={task.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${TYPES[task.topic_type]?.badge}`}>{TYPES[task.topic_type]?.label}{task.subject ? ` · ${task.subject}` : ''}</span>
                      <p className="mt-2 font-bold">{task.title}</p>
                      {task.reference_link && <a href={task.reference_link} target="_blank" rel="noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 text-[13px] font-semibold text-brand hover:underline"><ExternalLink className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{task.reference_link}</span></a>}
                    </div>
                    <button type="button" onClick={() => setEditing(task)} aria-label={`Edit ${task.title}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-black/5"><Pencil className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setRemoving(task)} aria-label={`Delete ${task.title}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
      {editing && <TaskDialog batchId={batch.id} initial={editing} onClose={() => setEditing(null)} onSaved={async (title) => { setEditing(null); success(`“${title}” was saved.`); await load() }} />}
      {removing && (
        <Modal title="Delete this task?" onClose={() => setRemoving(null)}>
          <p className="text-sm text-text-muted">“{removing.title}” disappears for the batch.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button variant="danger" onClick={async () => {
              const { error } = await supabase.from('daily_tasks').delete().eq('id', removing.id)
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

function TaskDialog({ batchId, initial, onClose, onSaved }: { batchId: string; initial: Partial<Task>; onClose: () => void; onSaved: (title: string) => Promise<void> }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const [form, setForm] = useState({
    date: initial.date ?? localDay(), topic_type: initial.topic_type ?? 'leetcode', title: initial.title ?? '',
    subject: initial.subject ?? '', reference_link: initial.reference_link ?? '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }))

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const row = { ...form, title: form.title.trim(), subject: form.topic_type === 'core' ? form.subject.trim() || null : null, reference_link: form.reference_link.trim() || null }
    const { error: problem } = initial.id
      ? await supabase.from('daily_tasks').update(row).eq('id', initial.id)
      : await supabase.from('daily_tasks').insert({ ...row, batch_id: batchId, uploaded_by: session.id })
    if (problem) {
      setError(problem.code === '23505' ? `There already is a ${TYPES[form.topic_type].label.toLowerCase()} task on this day. Edit that one instead.` : problem.message)
      setBusy(false)
    } else await onSaved(row.title)
  }

  return (
    <Modal title={initial.id ? 'Edit task' : 'New task'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Day"><input required type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} className={inputClass} /></Field>
          <Field label="Kind"><select value={form.topic_type} onChange={(e) => set({ topic_type: e.target.value })} className={inputClass}>{Object.entries(TYPES).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}</select></Field>
        </div>
        <Field label="Task"><input required autoFocus maxLength={300} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder={form.topic_type === 'core' ? 'Read about deadlocks' : 'Two Sum'} className={inputClass} /></Field>
        {form.topic_type === 'core' && <Field label="Subject"><input maxLength={120} value={form.subject} onChange={(e) => set({ subject: e.target.value })} placeholder="Operating systems" className={inputClass} /></Field>}
        <Field label="Link (optional)"><input type="url" value={form.reference_link} onChange={(e) => set({ reference_link: e.target.value })} placeholder="https://" className={inputClass} /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div>
      </form>
    </Modal>
  )
}
