'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { WithBatch, type Batch } from '@/components/admin/active-batch'
import { Button, Card, EmptyState, Field, Modal, Notice, PageHeader, Toggle, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/../../supabase/types/database.types'

type Track = Database['public']['Tables']['preparation_tracks']['Row']

const STAGES: Record<string, string> = { all: 'Everyone', foundation: 'Junior year', proof: 'Final year' }
const LEVELS: Record<string, string> = { adaptive: 'Any level', foundation: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }

export default function TracksPage() {
  return <WithBatch>{(batch) => <Tracks batch={batch} />}</WithBatch>
}

function Tracks({ batch }: { batch: Batch }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [tracks, setTracks] = useState<Track[] | null>(null)
  const [editing, setEditing] = useState<Partial<Track> | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('preparation_tracks').select('*').or(`batch_id.is.null,batch_id.eq.${batch.id}`).order('created_at', { ascending: false })
    if (error) failure(error)
    setTracks(data ?? [])
  }, [supabase, batch.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function toggle(track: Track) {
    const { error } = await supabase.from('preparation_tracks').update({ is_active: !track.is_active }).eq('id', track.id)
    if (error) return failure(error)
    await load()
  }

  return (
    <>
      <PageHeader title="Preparation tracks" description="Learning plans of a few weeks, each with one clear outcome.">
        <Button onClick={() => setEditing({ batch_id: batch.id })}><Plus className="h-4 w-4" /> New track</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {!tracks ? <div className="h-48 animate-pulse rounded-2xl border border-border-light bg-white" /> : !tracks.length ? <EmptyState>No tracks yet.</EmptyState> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {tracks.map((track) => (
            <Card key={track.id} title={track.title} className={track.is_active ? '' : 'opacity-60'} description={`${STAGES[track.stage]} · ${LEVELS[track.difficulty]} · ${track.estimated_weeks} weeks${track.batch_id ? '' : ' · all batches'}${track.is_active ? '' : ' · paused'}`}
              actions={(track.batch_id || session.allBatches) && (
                <div className="flex">
                  <Button variant="secondary" onClick={() => void toggle(track)}>{track.is_active ? 'Pause' : 'Resume'}</Button>
                  <button type="button" onClick={() => setEditing(track)} aria-label={`Edit ${track.title}`} className="ml-1 flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-black/5"><Pencil className="h-4 w-4" /></button>
                </div>
              )}>
              <p className="text-sm text-text-muted">{track.summary}</p>
              {track.skill_domains.length > 0 && <p className="mt-3 text-[13px] font-semibold">{track.skill_domains.join(' · ')}</p>}
            </Card>
          ))}
        </div>
      )}
      {editing && <TrackDialog batch={batch} initial={editing} onClose={() => setEditing(null)} onSaved={async (title) => { setEditing(null); success(`“${title}” was saved.`); await load() }} />}
    </>
  )
}

function TrackDialog({ batch, initial, onClose, onSaved }: { batch: Batch; initial: Partial<Track>; onClose: () => void; onSaved: (title: string) => Promise<void> }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const [form, setForm] = useState({
    title: initial.title ?? '', summary: initial.summary ?? '', stage: initial.stage ?? 'all', difficulty: initial.difficulty ?? 'adaptive',
    skills: initial.skill_domains?.join(', ') ?? '', weeks: initial.estimated_weeks ?? 4, everyone: initial.batch_id === null,
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }))

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const row = {
      title: form.title.trim(), summary: form.summary.trim(), stage: form.stage, difficulty: form.difficulty, estimated_weeks: form.weeks,
      skill_domains: form.skills.split(',').map((skill) => skill.trim()).filter(Boolean), batch_id: form.everyone ? null : batch.id,
    }
    const { error: problem } = initial.id
      ? await supabase.from('preparation_tracks').update(row).eq('id', initial.id)
      : await supabase.from('preparation_tracks').insert({ ...row, created_by: session.id })
    if (problem) {
      setError(problem.message)
      setBusy(false)
    } else await onSaved(row.title)
  }

  return (
    <Modal title={initial.id ? 'Edit track' : 'New track'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Title"><input required autoFocus minLength={3} maxLength={120} value={form.title} onChange={(e) => set({ title: e.target.value })} className={inputClass} /></Field>
        <Field label="What students can do afterwards"><textarea required rows={4} minLength={10} maxLength={1000} value={form.summary} onChange={(e) => set({ summary: e.target.value })} className={inputClass} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="For"><select value={form.stage} onChange={(e) => set({ stage: e.target.value })} className={inputClass}>{Object.entries(STAGES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
          <Field label="Level"><select value={form.difficulty} onChange={(e) => set({ difficulty: e.target.value })} className={inputClass}>{Object.entries(LEVELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
          <Field label="Skills" hint="Separate with commas."><input value={form.skills} onChange={(e) => set({ skills: e.target.value })} className={inputClass} /></Field>
          <Field label="Weeks"><input required type="number" min={1} max={24} value={Number.isNaN(form.weeks) ? '' : form.weeks} onChange={(e) => set({ weeks: e.target.valueAsNumber })} className={inputClass} /></Field>
        </div>
        {session.allBatches && <Toggle label="Show to all batches" checked={form.everyone} onChange={(everyone) => set({ everyone })} />}
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div>
      </form>
    </Modal>
  )
}
