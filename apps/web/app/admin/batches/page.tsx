'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useActiveBatch, type Batch } from '@/components/admin/active-batch'
import { HandoverCard } from '@/components/admin/HandoverCard'
import { Button, Card, EmptyState, Field, Modal, Notice, PageHeader, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { createClient } from '@/lib/supabase/client'

const STATUS: Record<string, string> = {
  pending_onboarding: 'Not started', active_junior: 'Junior year', active_senior: 'Final year', graduated: 'Graduated',
}

export default function BatchesPage() {
  const supabase = useMemo(() => createClient(), [])
  const { batches, loading, reload } = useActiveBatch()
  const { notice, success, failure, clear } = useNotice()
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [editing, setEditing] = useState<Partial<Batch> | null>(null)
  const [removing, setRemoving] = useState<Batch | null>(null)

  const count = useCallback(async () => {
    const entries = await Promise.all(batches.map(async (batch) => {
      const { count: total } = await supabase.from('whitelist').select('email', { count: 'exact', head: true }).eq('batch_id', batch.id)
      return [batch.id, total ?? 0] as const
    }))
    setCounts(Object.fromEntries(entries))
  }, [supabase, batches])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the requests answer
  useEffect(() => { void count() }, [count])

  async function remove(batch: Batch) {
    setRemoving(null)
    const { error } = await supabase.from('batches').delete().eq('id', batch.id)
    if (error) return failure(error.code === '23503' ? 'This batch still has tasks, sessions or other records and cannot be deleted.' : error)
    success(`Batch ${batch.batch_code} was deleted.`)
    await reload()
  }

  return (
    <>
      <PageHeader title="Batches" description="A batch moves from junior to final year, and then to alumni, on the first day of your academic year.">
        <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" /> New batch</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      <Card className="!p-0">
        {loading ? <div className="h-32 animate-pulse bg-black/[.02]" /> : !batches.length ? <div className="p-5"><EmptyState>No batches yet. Create one, then add its members.</EmptyState></div> : (
          <ul className="divide-y divide-border-light">
            {batches.map((batch) => (
              <li key={batch.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-4">
                <p className="min-w-28 text-base font-black text-text-main">{batch.batch_code}</p>
                <p className="text-sm text-text-muted">{batch.start_year}–{batch.end_year}</p>
                <p className="text-sm text-text-muted">{counts[batch.id] ?? '…'} members</p>
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${batch.status === 'graduated' ? 'bg-stone-100 text-stone-600' : 'bg-emerald-50 text-emerald-700'}`}>{STATUS[batch.status] ?? batch.status}</span>
                <span className="ml-auto flex">
                  <button type="button" aria-label={`Edit batch ${batch.batch_code}`} onClick={() => setEditing(batch)} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-black/5"><Pencil className="h-4 w-4" /></button>
                  <button type="button" aria-label={`Delete batch ${batch.batch_code}`} disabled={counts[batch.id] !== 0} title={counts[batch.id] ? 'Remove its members first' : undefined} onClick={() => setRemoving(batch)} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {batches.length > 1 && <HandoverCard batches={batches} />}

      {editing && <BatchDialog batch={editing} onClose={() => setEditing(null)} onSaved={async (code) => { setEditing(null); success(`Batch ${code} was saved.`); await reload() }} />}
      {removing && (
        <Modal title={`Delete batch ${removing.batch_code}?`} onClose={() => setRemoving(null)}>
          <p className="text-sm text-text-muted">It has no members. This cannot be undone.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button variant="danger" onClick={() => void remove(removing)}>Delete</Button>
          </div>
        </Modal>
      )}
    </>
  )
}

function BatchDialog({ batch, onClose, onSaved }: { batch: Partial<Batch>; onClose: () => void; onSaved: (code: string) => Promise<void> }) {
  const supabase = useMemo(() => createClient(), [])
  const thisYear = new Date().getFullYear()
  const [code, setCode] = useState(batch.batch_code ?? '')
  const [start, setStart] = useState(batch.start_year ?? thisYear)
  const [end, setEnd] = useState(batch.end_year ?? thisYear + 2)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (end <= start) return setError('The last year must be after the first.')
    setBusy(true)
    const row = { batch_code: code.trim(), start_year: start, end_year: end }
    const { error: problem } = batch.id
      ? await supabase.from('batches').update(row).eq('id', batch.id)
      : await supabase.from('batches').insert({ ...row, status: 'pending_onboarding' })
    if (problem) {
      setBusy(false)
      return setError(problem.code === '23505' ? 'A batch with this name exists already.' : problem.message)
    }
    await onSaved(row.batch_code)
  }

  return (
    <Modal title={batch.id ? 'Edit batch' : 'New batch'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name" hint="Short and unique, for example 2026 or 26CS."><input required autoFocus maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} className={inputClass} /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="First year"><input type="number" required min={2000} max={2100} value={Number.isNaN(start) ? '' : start} onChange={(e) => setStart(e.target.valueAsNumber)} className={inputClass} /></Field>
          <Field label="Graduation year"><input type="number" required min={2000} max={2100} value={Number.isNaN(end) ? '' : end} onChange={(e) => setEnd(e.target.valueAsNumber)} className={inputClass} /></Field>
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div>
      </form>
    </Modal>
  )
}
