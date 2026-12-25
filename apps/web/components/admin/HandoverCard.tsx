'use client'

import React, { useState } from 'react'
import { ArrowRightLeft } from 'lucide-react'
import { Button, Card, Field, Notice, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSettings } from '@/components/providers/settings-provider'

/** Year-end handover: the next batch's representative takes over from the graduating batch's. */
export function HandoverCard({ batches }: { batches: Array<{ id: string; batch_code: string; status: string }> }) {
  const { labels, identity } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [from, setFrom] = useState(batches.find((batch) => batch.status === 'active_senior')?.batch_code ?? '')
  const [to, setTo] = useState(batches.find((batch) => batch.status === 'active_junior')?.batch_code ?? '')
  const [person, setPerson] = useState('')
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    clear()
    const response = await fetch('/api/admin/handover', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from_batch: from, to_batch: to, new_representative: person }),
    }).catch(() => null)
    const answer = await response?.json().catch(() => null)
    setBusy(false)
    if (!response?.ok) return failure(answer?.error ?? 'The server could not be reached.')
    success(`${person} is now ${labels.superadmin}. The role was removed from batch ${from}.`)
    setSure(false)
  }

  const options = batches.map((batch) => <option key={batch.id}>{batch.batch_code}</option>)
  return (
    <Card title="Year-end handover" description={`Makes one student of the next batch ${labels.superadmin} and takes the role from everyone in the batch that leaves. Batch data is not touched; graduation itself happens automatically.`}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Leaving batch"><select required value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass}><option value="">Choose…</option>{options}</select></Field>
          <Field label="Next batch"><select required value={to} onChange={(e) => setTo(e.target.value)} className={inputClass}><option value="">Choose…</option>{options}</select></Field>
          <Field label={`New ${labels.superadmin}`} hint="They must have signed in once."><input required value={person} placeholder={`${identity.register_number_label} or email`} onChange={(e) => setPerson(e.target.value)} className={inputClass} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="h-4 w-4 accent-brand" /> I have checked the name. The current {labels.superadmin} loses the role at once.</label>
        <Notice notice={notice} onClose={clear} />
        <div className="flex justify-end"><Button type="submit" busy={busy} disabled={!sure}><ArrowRightLeft className="h-4 w-4" /> Hand over</Button></div>
      </form>
    </Card>
  )
}
