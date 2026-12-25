'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, Field, Modal, Notice, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/../../supabase/types/database.types'

type Request = Pick<Database['public']['Tables']['mentorship_requests']['Row'], 'id' | 'topic' | 'context' | 'status' | 'resolution_note' | 'created_at'>

const STATUS: Record<string, { label: string; tone: 'neutral' | 'warn' | 'good' | 'brand' }> = {
  requested: { label: 'Waiting', tone: 'warn' }, accepted: { label: 'Accepted', tone: 'brand' }, answered: { label: 'Answered', tone: 'good' },
  declined: { label: 'Not now', tone: 'neutral' }, redirected: { label: 'Passed on', tone: 'neutral' }, cancelled: { label: 'Cancelled', tone: 'neutral' },
}
const EMPTY = { topic: '', context: '', preferred_response: 'async' }

/** Requests for advice that the faculty answer under Mentoring. */
export default function FacultyAdvice() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [requests, setRequests] = useState<Request[]>([])
  const [form, setForm] = useState<typeof EMPTY | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('mentorship_requests').select('id, topic, context, status, resolution_note, created_at').eq('requester_id', session.id).order('created_at', { ascending: false }).limit(20)
    if (error) failure('Your requests to the faculty could not be loaded.')
    else setRequests(data)
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function send(event: React.FormEvent) {
    event.preventDefault()
    if (!form) return
    setBusy(true)
    const { error } = await supabase.from('mentorship_requests').insert({ requester_id: session.id, topic: form.topic.trim(), context: form.context.trim(), preferred_response: form.preferred_response })
    setBusy(false)
    if (error) return failure('Your request could not be sent. Please try again.')
    setForm(null)
    success('Sent to the faculty. The answer appears here.')
    await load()
  }

  return (
    <Card title="Advice from the faculty" description="For questions about subjects, projects or your next step." actions={<Button variant="secondary" onClick={() => { clear(); setForm(EMPTY) }}>Ask the faculty</Button>}>
      {!form && <Notice notice={notice} onClose={clear} />}
      {requests.length > 0 && (
        <ul className="divide-y divide-border-light">
          {requests.map((row) => (
            <li key={row.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-3"><h3 className="min-w-0 break-words text-base">{row.topic}</h3><Badge tone={STATUS[row.status]?.tone}>{STATUS[row.status]?.label ?? row.status}</Badge></div>
              <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-6 text-text-main">{row.context}</p>
              <p className="mt-1 text-sm text-text-muted">{formatDate(row.created_at)}</p>
              {row.resolution_note && <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-emerald-50 p-3 text-sm leading-6 text-emerald-900">{row.resolution_note}</p>}
            </li>
          ))}
        </ul>
      )}
      {form && (
        <Modal title="Ask the faculty" onClose={() => setForm(null)}>
          <form onSubmit={send} className="space-y-4">
            <Notice notice={notice} onClose={clear} />
            <Field label="Topic"><input required minLength={3} maxLength={100} value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })} className={inputClass} /></Field>
            <Field label="Your question"><textarea required minLength={10} maxLength={1500} rows={5} value={form.context} onChange={(event) => setForm({ ...form, context: event.target.value })} className={inputClass} /></Field>
            <Field label="How would you like the answer?">
              <select value={form.preferred_response} onChange={(event) => setForm({ ...form, preferred_response: event.target.value })} className={`${inputClass} h-11`}><option value="async">In writing</option><option value="call">By phone</option><option value="in_person">In person</option></select>
            </Field>
            <Button type="submit" busy={busy} disabled={form.topic.trim().length < 3 || form.context.trim().length < 10} className="w-full">Send</Button>
          </form>
        </Modal>
      )}
    </Card>
  )
}
