'use client'

import React, { useMemo, useState } from 'react'
import { ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button, Field, Modal } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { toDateTimeInput } from '@/lib/dates'
import { KIND_NAMES, type Company } from '@/lib/placements'
import { createClient } from '@/lib/supabase/client'
import type { Json } from '@/../../supabase/types/database.types'

const USUAL_ROUNDS = ['Online test', 'Technical interview', 'HR interview']
const NUMBERS = ['pay', 'min_grade', 'min_tenth', 'min_twelfth', 'min_degree', 'max_backlogs'] as const
const input = `${inputClass} h-11`

export function CompanyDialog({ batchId, initial, onClose, onSaved }: { batchId: string; initial: Partial<Company>; onClose: () => void; onSaved: (name: string, status: Company['status']) => void }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { placements } = useSettings()
  const [form, setForm] = useState<Record<string, string>>(() => ({
    name: initial.name ?? '', roles: initial.roles_offered?.join(', ') ?? '', kind: initial.kind ?? 'job', location: initial.location ?? '', package_band: initial.package_band ?? '',
    visit_date: initial.visit_date ?? '', apply_by: initial.apply_by ? toDateTimeInput(initial.apply_by) : '', apply_url: initial.apply_url ?? '',
    description: initial.description ?? '', eligibility: initial.eligibility ?? '', ...Object.fromEntries(NUMBERS.map((key) => [key, initial[key]?.toString() ?? ''])),
  }))
  const [rounds, setRounds] = useState(() => (initial.rounds ?? USUAL_ROUNDS.map((name) => ({ name, at: null, place: null }))).map((round) => ({ name: round.name, at: round.at ? toDateTimeInput(round.at) : '', place: round.place ?? '' })))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const set = (key: string) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [key]: event.target.value })
  const setRound = (index: number, changes: Partial<(typeof rounds)[number]>) => setRounds(rounds.map((round, at) => (at === index ? { ...round, ...changes } : round)))
  const editing = Boolean(initial.id)

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const pressed = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')
    const status = pressed === 'draft' ? 'draft' : pressed === 'open' ? 'open' : initial.status ?? 'draft'
    if (status === 'open' && initial.status !== 'open' && form.apply_by && new Date(form.apply_by) < new Date()) return setError('“Apply by” is already over. Choose a later time.')
    setBusy(pressed ?? 'save')
    const row = {
      name: form.name.trim(), roles_offered: form.roles.split(',').map((role) => role.trim()).filter(Boolean), kind: form.kind, status,
      ...Object.fromEntries(['location', 'package_band', 'visit_date', 'apply_url', 'description', 'eligibility'].map((key) => [key, form[key].trim() || null])),
      ...Object.fromEntries(NUMBERS.map((key) => [key, form[key] === '' ? null : Number(form[key])])),
      apply_by: form.apply_by ? new Date(form.apply_by).toISOString() : null,
      rounds: rounds.filter((round) => round.name.trim()).map((round) => ({ name: round.name.trim(), at: round.at ? new Date(round.at).toISOString() : null, place: round.place.trim() || null })) as unknown as Json,
    }
    const { error: problem } = initial.id
      ? await supabase.from('companies').update(row).eq('id', initial.id)
      : await supabase.from('companies').insert({ ...row, batch_id: batchId, created_by: session.id })
    setBusy('')
    if (problem) setError(problem.code === '42501' ? 'You are not allowed to change companies of this batch.' : problem.code === '23514' ? 'Something is not right. Check the link and the numbers.' : 'It could not be saved. Check your connection and try again.')
    else onSaved(row.name, status)
  }

  const number = (key: (typeof NUMBERS)[number], label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => <Field label={label}><input type="number" inputMode="decimal" min={0} step="0.01" value={form[key]} onChange={set(key)} className={input} {...props} /></Field>
  return (
    <Modal wide title={editing ? `Edit ${initial.name}` : 'Add company'} onClose={onClose}>
      <form onSubmit={save} className="space-y-7">
        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Company"><input required autoFocus={!editing} maxLength={150} value={form.name} onChange={set('name')} className={input} /></Field>
          <Field label="Roles" hint="Separate with commas."><input value={form.roles} onChange={set('roles')} placeholder="Software engineer, Tester" className={input} /></Field>
          <Field label="Kind"><select value={form.kind} onChange={set('kind')} className={input}>{Object.entries(KIND_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field>
          <Field label="Place of work"><input maxLength={200} value={form.location} onChange={set('location')} className={input} /></Field>
          {number('pay', `Pay in ${placements.pay_unit || 'numbers'}`)}
          <Field label="More about the pay (optional)"><input maxLength={200} value={form.package_band} onChange={set('package_band')} placeholder="bonus of 1 LPA after a year" className={input} /></Field>
          <Field label="Date of the visit" hint="Leave empty if it is not fixed."><input type="date" value={form.visit_date} onChange={set('visit_date')} className={input} /></Field>
          <Field label="Apply by" hint="Who has not applied hears about it the evening before."><input type="datetime-local" value={form.apply_by} onChange={set('apply_by')} className={input} /></Field>
          <Field className="sm:col-span-2" label="The company’s own form (optional)" hint="Students then fill in both."><input type="url" maxLength={1000} value={form.apply_url} onChange={set('apply_url')} placeholder="https://" className={input} /></Field>
          <Field className="sm:col-span-2" label="About the job"><textarea rows={5} maxLength={10000} value={form.description} onChange={set('description')} className={inputClass} /></Field>
        </section>
        <section>
          <h3 className="text-lg">Who can apply</h3>
          <p className="mb-4 mt-1 text-sm text-text-muted">Leave a box empty if it does not matter. The app checks these for every student.</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {number('min_grade', `${placements.grade_label || 'CGPA'} at least`)}
            {number('max_backlogs', 'Open backlogs at most', { step: 1, inputMode: 'numeric' })}
            {number('min_tenth', '10th at least, in %', { max: 100 })}
            {number('min_twelfth', '12th at least, in %', { max: 100 })}
            {number('min_degree', 'Bachelor’s at least, in %', { max: 100 })}
          </div>
          <Field className="mt-4" label="Other conditions (optional)" hint="For students to read, for example a service agreement."><textarea rows={2} maxLength={2000} value={form.eligibility} onChange={set('eligibility')} className={inputClass} /></Field>
        </section>
        <section>
          <h3 className="text-lg">Rounds</h3>
          <p className="mb-4 mt-1 text-sm text-text-muted">Add time and place when you know them. Students in that round hear about every change.</p>
          <ol className="space-y-3">
            {rounds.map((round, index) => (
              <li key={index} className="grid gap-2 rounded-2xl border border-border-light p-3 sm:grid-cols-[3fr_3fr_3fr_auto]">
                <input required aria-label={`Name of round ${index + 1}`} placeholder={`Round ${index + 1}`} maxLength={100} value={round.name} onChange={(event) => setRound(index, { name: event.target.value })} className={input} />
                <input type="datetime-local" aria-label={`Time of round ${index + 1}`} value={round.at} onChange={(event) => setRound(index, { at: event.target.value })} className={input} />
                <input aria-label={`Place of round ${index + 1}`} placeholder="Room or link" maxLength={300} value={round.place} onChange={(event) => setRound(index, { place: event.target.value })} className={input} />
                {/* Applicants are stored by round number, so the order of a published company stays. */}
                {(!editing || initial.status === 'draft') && <span className="flex justify-end">
                  <button type="button" disabled={index === 0} aria-label={`Move ${round.name || 'round'} up`} onClick={() => setRounds(rounds.map((entry, at) => (at === index - 1 ? rounds[index] : at === index ? rounds[index - 1] : entry)))} className="flex h-11 w-11 items-center justify-center rounded-xl text-text-muted hover:bg-black/5 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" aria-label={`Remove ${round.name || 'round'}`} onClick={() => setRounds(rounds.filter((_, at) => at !== index))} className="flex h-11 w-11 items-center justify-center rounded-xl text-text-muted hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
                </span>}
              </li>
            ))}
          </ol>
          {rounds.length < 12 && <Button variant="secondary" className="mt-3" onClick={() => setRounds([...rounds, { name: '', at: '', place: '' }])}><Plus className="h-4 w-4" aria-hidden="true" />Add round</Button>}
        </section>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="sticky -bottom-5 -mx-5 -mb-5 flex flex-wrap justify-end gap-2 border-t border-border-light bg-white p-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          {!editing || initial.status === 'draft'
            ? <><Button type="submit" variant="secondary" value="draft" busy={busy === 'draft'}>Save as draft</Button><Button type="submit" value="open" busy={busy === 'open'}>Publish</Button></>
            : <Button type="submit" busy={busy === 'save'}>Save</Button>}
        </div>
      </form>
    </Modal>
  )
}
