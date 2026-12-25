'use client'

import React, { useMemo, useState } from 'react'
import { Button, Field, Modal } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSettings } from '@/components/providers/settings-provider'
import { useSession } from '@/components/portal/session-context'
import type { Marks } from '@/lib/placements'
import { createClient } from '@/lib/supabase/client'

export interface PlacementProfile extends Marks { phone: string | null; resume_url: string | null; verified_at: string | null }

const NUMBERS = ['grade', 'tenth', 'twelfth', 'degree', 'backlogs'] as const

/** The marks companies ask for. They decide which companies someone can apply to. */
export function MarksDialog({ profile, onClose, onSaved }: { profile: PlacementProfile | null; onClose: () => void; onSaved: () => void }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { placements } = useSettings()
  const [form, setForm] = useState<Record<string, string>>(() => ({
    ...Object.fromEntries(NUMBERS.map((key) => [key, profile?.[key]?.toString() ?? ''])), phone: profile?.phone ?? '', resume_url: profile?.resume_url ?? '',
  }))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const { error: problem } = await supabase.from('placement_profiles').upsert({
      user_id: session.id, ...Object.fromEntries(NUMBERS.map((key) => [key, form[key] === '' ? null : Number(form[key])])),
      phone: form.phone.trim() || null, resume_url: form.resume_url.trim() || null,
    })
    setBusy(false)
    if (problem) setError(problem.code === '23514' ? 'Something is not right. Marks go from 0 to 100, and the link must start with https://.' : 'Your marks could not be saved. Check your connection and try again.')
    else onSaved()
  }

  const number = (key: (typeof NUMBERS)[number], label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label}><input type="number" inputMode="decimal" min={0} max={100} step="0.01" value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className={`${inputClass} h-11`} {...props} /></Field>
  )
  return (
    <Modal title="My marks" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <p className="text-sm leading-6 text-text-muted">Companies ask for these. Enter them exactly as on your mark sheets: only you and your placement team see them{profile?.verified_at && ', and changed marks are checked again'}.</p>
        <div className="grid grid-cols-2 gap-4">
          {number('grade', placements.grade_label || 'CGPA')}
          {number('backlogs', 'Open backlogs', { step: 1, max: 99, inputMode: 'numeric', placeholder: '0 if none' })}
          {number('tenth', '10th, in %')}
          {number('twelfth', '12th or diploma, in %')}
          {number('degree', 'Bachelor’s degree, in %', { placeholder: 'If you have one' })}
          <Field label="Phone"><input type="tel" autoComplete="tel" maxLength={30} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className={`${inputClass} h-11`} /></Field>
        </div>
        <Field label="Link to your resume (optional)" hint="Only if you keep it elsewhere. A resume you make here is sent by itself."><input type="url" maxLength={500} placeholder="https://" value={form.resume_url} onChange={(event) => setForm({ ...form, resume_url: event.target.value })} className={`${inputClass} h-11`} /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div>
      </form>
    </Modal>
  )
}
