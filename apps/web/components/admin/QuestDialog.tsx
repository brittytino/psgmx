'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Batch } from '@/components/admin/active-batch'
import { Button, Field, Modal, Toggle } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { toDateTimeInput } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/../../supabase/types/database.types'

export type Quest = Database['public']['Tables']['quests']['Row']
interface TestCase { input: string; output: string; sample: boolean }

const LANGUAGES = [['python', 'Python'], ['java', 'Java'], ['cpp', 'C++'], ['javascript', 'JavaScript']] as const

export function QuestDialog({ batch, quest, onClose, onSaved }: { batch: Batch; quest: Quest | null; onClose: () => void; onSaved: (title: string) => Promise<void> }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const [form, setForm] = useState({
    title: quest?.title ?? '', problem: quest?.problem_md ?? '', difficulty: quest?.difficulty ?? 2,
    attempts: quest?.max_attempts ?? 10, seconds: quest?.time_limit_seconds ?? 3, languages: quest?.allowed_languages ?? LANGUAGES.map(([value]) => value as string),
    topics: quest?.topic_tags.join(', ') ?? '', due: quest?.due_at ? toDateTimeInput(quest.due_at) : '', everyone: quest ? quest.target_batch_id === null : false,
  })
  const [cases, setCases] = useState<TestCase[] | null>(quest ? null : [{ input: '', output: '', sample: true }, { input: '', output: '', sample: false }])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }))
  const setCase = (index: number, changes: Partial<TestCase>) => setCases((current) => current!.map((entry, position) => (position === index ? { ...entry, ...changes } : entry)))

  useEffect(() => {
    if (!quest) return
    void supabase.from('quest_test_cases').select('stdin, expected_stdout, is_sample').eq('quest_id', quest.id).order('case_index').then(({ data, error: problem }) => {
      if (problem) setError(problem.message)
      else setCases(data.map((row) => ({ input: row.stdin, output: row.expected_stdout, sample: row.is_sample })))
    })
  }, [supabase, quest])

  async function save(status: 'draft' | 'published') {
    if (!cases?.some((entry) => entry.sample) || !cases.some((entry) => !entry.sample)) return setError('Add at least one example and one hidden test.')
    if (!form.languages.length) return setError('Choose at least one language.')
    setBusy(true)
    setError('')
    const row = {
      title: form.title.trim(), problem_md: form.problem.trim(), difficulty: form.difficulty, max_attempts: form.attempts, time_limit_seconds: form.seconds,
      allowed_languages: form.languages, topic_tags: form.topics.split(',').map((topic) => topic.trim().toLowerCase()).filter(Boolean),
      due_at: form.due ? new Date(form.due).toISOString() : null, target_batch_id: form.everyone ? null : batch.id,
      sample_cases_json: cases.filter((entry) => entry.sample).map((entry) => ({ input: entry.input, expected_output: entry.output })),
    }
    const fail = (message: string) => { setError(message); setBusy(false) }
    // It stays a draft until its tests are stored, so nobody can submit against half of them.
    const saved = quest
      ? await supabase.from('quests').update({ ...row, status: 'draft' }).eq('id', quest.id).select('id').single()
      : await supabase.from('quests').insert({ ...row, status: 'draft', authored_by: session.id }).select('id').single()
    if (saved.error) return fail(saved.error.message)
    const id = saved.data.id
    const removed = await supabase.from('quest_test_cases').delete().eq('quest_id', id)
    const stored = removed.error ? removed : await supabase.from('quest_test_cases').insert(cases.map((entry, index) => ({ quest_id: id, case_index: index, stdin: entry.input, expected_stdout: entry.output, is_sample: entry.sample })))
    if (stored.error) return fail(`The problem was saved as a draft, but its tests were not: ${stored.error.message}`)
    if (status === 'published') {
      const { error: problem } = await supabase.from('quests').update({ status }).eq('id', id)
      if (problem) return fail(problem.message)
    }
    await onSaved(row.title)
  }

  return (
    <Modal wide title={quest ? 'Edit problem' : 'New problem'} onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); void save('published') }} className="space-y-5">
        <Field label="Title"><input required autoFocus minLength={3} maxLength={200} value={form.title} onChange={(e) => set({ title: e.target.value })} className={inputClass} /></Field>
        <Field label="Problem" hint="Markdown. Say exactly what is read from the input and what must be printed."><textarea required rows={9} value={form.problem} onChange={(e) => set({ problem: e.target.value })} className={`${inputClass} font-mono`} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Level (1–5)"><input required type="number" min={1} max={5} value={Number.isNaN(form.difficulty) ? '' : form.difficulty} onChange={(e) => set({ difficulty: e.target.valueAsNumber })} className={inputClass} /></Field>
          <Field label="Attempts"><input required type="number" min={1} max={100} value={Number.isNaN(form.attempts) ? '' : form.attempts} onChange={(e) => set({ attempts: e.target.valueAsNumber })} className={inputClass} /></Field>
          <Field label="Time limit (seconds)"><input required type="number" min={1} max={10} value={Number.isNaN(form.seconds) ? '' : form.seconds} onChange={(e) => set({ seconds: e.target.valueAsNumber })} className={inputClass} /></Field>
          <Field label="Topics"><input value={form.topics} placeholder="arrays, sorting" onChange={(e) => set({ topics: e.target.value })} className={inputClass} /></Field>
          <Field label="Due (optional)"><input type="datetime-local" value={form.due} onChange={(e) => set({ due: e.target.value })} className={inputClass} /></Field>
        </div>
        <fieldset className="flex flex-wrap gap-4 text-sm">
          <legend className="mb-2 text-[13px] font-bold">Languages</legend>
          {LANGUAGES.map(([value, label]) => (
            <label key={value} className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={form.languages.includes(value)} onChange={(e) => set({ languages: e.target.checked ? [...form.languages, value] : form.languages.filter((entry) => entry !== value) })} />{label}</label>
          ))}
        </fieldset>
        {session.allBatches && <Toggle label="Show to all batches" checked={form.everyone} onChange={(everyone) => set({ everyone })} />}
        <div className="space-y-3">
          <p className="text-[13px] font-bold">Tests</p>
          {!cases ? <div className="h-32 animate-pulse rounded-xl bg-black/[.03]" /> : cases.map((entry, index) => (
            <div key={index} className="rounded-xl border border-border-light p-3">
              <div className="mb-2 flex items-center justify-between">
                <label className="flex items-center gap-2 text-[13px] font-semibold"><input type="checkbox" className="h-4 w-4 accent-brand" checked={entry.sample} onChange={(e) => setCase(index, { sample: e.target.checked })} /> Show to students as an example</label>
                <button type="button" aria-label={`Delete test ${index + 1}`} disabled={cases.length <= 2} onClick={() => setCases(cases.filter((_, position) => position !== index))} className="flex h-9 w-9 items-center justify-center rounded-lg text-text-muted hover:text-red-600 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <textarea rows={3} aria-label={`Input of test ${index + 1}`} placeholder="Input" value={entry.input} onChange={(e) => setCase(index, { input: e.target.value })} className={`${inputClass} font-mono`} />
                <textarea required rows={3} aria-label={`Expected output of test ${index + 1}`} placeholder="Expected output" value={entry.output} onChange={(e) => setCase(index, { output: e.target.value })} className={`${inputClass} font-mono`} />
              </div>
            </div>
          ))}
          {cases && cases.length < 50 && <Button variant="secondary" onClick={() => setCases([...cases, { input: '', output: '', sample: false }])}><Plus className="h-4 w-4" /> Add test</Button>}
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={busy || !cases} onClick={(event) => { if (event.currentTarget.form?.reportValidity()) void save('draft') }}>Save as draft</Button>
          <Button type="submit" busy={busy} disabled={!cases}>Publish</Button>
        </div>
      </form>
    </Modal>
  )
}
