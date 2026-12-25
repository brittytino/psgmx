'use client'

import React, { useMemo, useState } from 'react'
import { Button, Field, Modal } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { createClient } from '@/lib/supabase/client'

const KINDS = { general: 'The whole process', aptitude_screening: 'Aptitude test', coding_round: 'Coding round', technical_deep_dive: 'Technical interview', group_discussion: 'Group discussion', behavioural: 'HR interview' }

/** Someone's own interview, for the next batch. A moderator publishes it. */
export function ShareInterview({ company = '', onClose, onSent }: { company?: string; onClose: () => void; onSent: () => void }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const [form, setForm] = useState({ company, kind: 'general', asked: '', helped: '', advice: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [key]: event.target.value })

  async function send(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const name = form.company.trim()
    const { error: problem } = await supabase.from('interview_patterns').insert({
      author_id: session.id, title: `${name} · ${KINDS[form.kind as keyof typeof KINDS]}`, company_name: name, pattern_type: form.kind, batch_year: session.batchCode,
      historical_context: form.asked.trim(), preparation_helped: form.helped.trim(), advice: form.advice.trim(), approval_status: 'pending',
    })
    setBusy(false)
    if (problem) setError(problem.code === '23514' ? 'Please write a little more in each box.' : 'It could not be sent. Your text is still here; try again.')
    else onSent()
  }

  return (
    <Modal title="Share my interview" onClose={onClose}>
      <form onSubmit={send} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company"><input required minLength={2} maxLength={100} value={form.company} onChange={set('company')} className={`${inputClass} h-11`} /></Field>
          <Field label="What was it?"><select value={form.kind} onChange={set('kind')} className={`${inputClass} h-11`}>{Object.entries(KINDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Field>
        </div>
        <Field label="What happened, and what did they ask?" hint="Do not share anything you promised to keep secret."><textarea required minLength={20} rows={5} maxLength={5000} value={form.asked} onChange={set('asked')} className={inputClass} /></Field>
        <Field label="What helped you prepare?"><textarea required minLength={20} rows={3} maxLength={3000} value={form.helped} onChange={set('helped')} className={inputClass} /></Field>
        <Field label="Your advice to juniors"><textarea required minLength={20} rows={3} maxLength={3000} value={form.advice} onChange={set('advice')} className={inputClass} /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Send</Button></div>
      </form>
    </Modal>
  )
}
