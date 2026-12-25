'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, EmptyState, Field, Loading, Modal, Notice, PageHeader, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface HelpRequest { id: string; case_type: string; title: string; context: string; status: string; goal: string | null; review_at: string | null; resolution: string | null; created_at: string }

const STATUS: Record<string, { label: string; tone: 'brand' | 'warn' | 'good' }> = {
  suggested: { label: 'Suggested by faculty', tone: 'brand' }, requested: { label: 'Waiting for an answer', tone: 'warn' }, active: { label: 'Getting help', tone: 'brand' },
  review_due: { label: 'Check-in due', tone: 'warn' }, resolved: { label: 'Solved', tone: 'good' }, closed: { label: 'Closed', tone: 'good' },
}
const TYPES: Record<string, string> = {
  assessment_support: 'Tests and exams', evidence_gap: 'A subject I do not understand', student_request: 'Studies and placements', academic_continuity: 'College studies and arrears',
  identity: 'My account details', privacy: 'Privacy', technical: 'A problem with this app',
}
// The kinds a student may open; the database refuses the others, which faculty use.
const CHOICES = ['student_request', 'technical', 'identity', 'privacy']
const EMPTY = { type: CHOICES[0], title: '', context: '' }

export default function HelpPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [requests, setRequests] = useState<HelpRequest[] | null>(null)
  const [asking, setAsking] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error: failed } = await supabase.from('support_cases').select('id, case_type, title, context, status, goal, review_at, resolution, created_at').eq('student_id', session.id).order('created_at', { ascending: false })
    if (failed) failure('Your requests could not be loaded. Check your connection and try again.')
    setRequests(data ?? [])
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function send(event: React.FormEvent) {
    event.preventDefault()
    if (!form.title.trim() || !form.context.trim()) return
    setBusy(true)
    setError('')
    const { error: failed } = await supabase.from('support_cases').insert({
      student_id: session.id, created_by: session.id, title: form.title.trim(), context: form.context.trim(),
      case_type: form.type, status: 'requested', privacy_level: 'faculty_student',
    })
    setBusy(false)
    if (failed) return setError('Your request could not be sent. Please try again.')
    setForm(EMPTY)
    setAsking(false)
    success('Your request is sent. A faculty member will read it and answer here.')
    await load()
  }

  if (!requests) return <Loading />
  return (
    <>
      <PageHeader title="Get help" description="Stuck somewhere? Tell your faculty. Other students cannot see it.">
        <Button onClick={() => setAsking(true)}>Ask for help</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {notice?.tone === 'error' && !requests.length && <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>}
      {!requests.length && !notice && <EmptyState title="No requests yet">Everyone gets stuck sometimes. Ask early, it is easier to fix. Your requests and the answers appear here.</EmptyState>}
      {requests.map((request) => (
        <Card key={request.id} title={request.title} description={`${TYPES[request.case_type] ?? request.case_type} · ${formatDate(request.created_at)}`} actions={<Badge tone={STATUS[request.status]?.tone}>{STATUS[request.status]?.label ?? request.status}</Badge>}>
          <div className="space-y-3 text-[15px] leading-6 text-text-main">
            <p className="whitespace-pre-wrap break-words">{request.context}</p>
            {request.goal && <p><span className="font-bold">Goal: </span>{request.goal}</p>}
            {request.review_at && <p><span className="font-bold">Next check-in: </span>{formatDate(request.review_at)}</p>}
            {request.resolution && <p className="rounded-xl bg-emerald-50 p-4 text-emerald-900"><span className="font-bold">Answer: </span>{request.resolution}</p>}
          </div>
        </Card>
      ))}
      {asking && (
        <Modal title="Ask for help" onClose={() => setAsking(false)}>
          <form onSubmit={send} className="space-y-4">
            <Field label="What is it about?"><select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} className={`${inputClass} h-11`}>{CHOICES.map((type) => <option key={type} value={type}>{TYPES[type]}</option>)}</select></Field>
            <Field label="In a few words"><input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="I do not understand joins in SQL" className={inputClass} /></Field>
            <Field label="Tell us more"><textarea required rows={5} value={form.context} onChange={(event) => setForm({ ...form, context: event.target.value })} placeholder="What did you try, and where did you get stuck?" className={inputClass} /></Field>
            {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
            <Button type="submit" busy={busy} className="w-full">Send request</Button>
          </form>
        </Modal>
      )}
    </>
  )
}
