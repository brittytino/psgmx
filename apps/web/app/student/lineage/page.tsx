'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Mail } from 'lucide-react'
import Avatar from '@/components/basic/Avatar'
import { Badge, Button, Card, EmptyState, Field, Loading, Modal, Notice, PageHeader, useNotice } from '@/components/kit'
import { buttonClass, inputClass } from '@/components/styles'
import FacultyAdvice from '@/components/student/FacultyAdvice'
import { useSettings } from '@/components/providers/settings-provider'
import { useSession } from '@/components/portal/session-context'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/../../supabase/types/database.types'

type Senior = Database['public']['Functions']['get_my_lineage']['Returns'][number]
type Junior = Database['public']['Functions']['get_my_juniors']['Returns'][number]
type Question = Pick<Database['public']['Tables']['lineage_requests']['Row'], 'id' | 'topic' | 'question' | 'status' | 'created_at' | 'student_id'>
type Answer = 'accepted' | 'declined' | 'redirected'

const STATUS: Record<string, { label: string; tone: 'neutral' | 'warn' | 'good' | 'brand' }> = {
  pending: { label: 'Waiting', tone: 'warn' }, accepted: { label: 'Accepted', tone: 'good' },
  declined: { label: 'Not now', tone: 'neutral' }, redirected: { label: 'Passed on', tone: 'brand' },
}
const FIELDS = 'id, topic, question, status, created_at, student_id'
const work = (role: string | null, company: string | null) => [role, company].filter(Boolean).join(' at ')

function Contact({ email, linkedin }: { email: string | null; linkedin: string | null }) {
  return (
    <>
      {linkedin && <a href={linkedin} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>LinkedIn</a>}
      {email && <a href={`mailto:${email}`} className={buttonClass('secondary')}><Mail className="h-4 w-4" /> Email</a>}
    </>
  )
}

function QuestionRow({ row, from, children }: { row: Question; from?: string; children?: React.ReactNode }) {
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3"><h3 className="min-w-0 break-words text-base">{row.topic}</h3><Badge tone={STATUS[row.status]?.tone}>{STATUS[row.status]?.label ?? row.status}</Badge></div>
      <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-6 text-text-main">{row.question}</p>
      <p className="mt-1 text-sm text-text-muted">{[from, formatDate(row.created_at)].filter(Boolean).join(' · ')}</p>
      {children}
    </li>
  )
}

export default function MentorPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const settings = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [senior, setSenior] = useState<Senior | null>(null)
  const [juniors, setJuniors] = useState<Junior[]>([])
  const [sent, setSent] = useState<Question[]>([])
  const [received, setReceived] = useState<Question[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [asking, setAsking] = useState(false)
  const [form, setForm] = useState({ topic: '', question: '' })
  const [passing, setPassing] = useState<Question | null>(null)
  const [passTo, setPassTo] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    // Both functions answer for the signed-in person only; others' rows in `users` cannot be read.
    const [mine, theirs, asked, incoming] = await Promise.all([
      supabase.rpc('get_my_lineage'),
      supabase.rpc('get_my_juniors'),
      supabase.from('lineage_requests').select(FIELDS).eq('student_id', session.id).order('created_at', { ascending: false }).limit(30),
      supabase.from('lineage_requests').select(FIELDS).eq('alumni_id', session.id).order('created_at', { ascending: false }).limit(30),
    ])
    if (mine.error || theirs.error || asked.error || incoming.error) {
      failure('This page could not be loaded. Check your connection and try again.')
      return setState('failed')
    }
    setSenior(mine.data?.[0] ?? null)
    setJuniors(theirs.data ?? [])
    setSent(asked.data ?? [])
    setReceived(incoming.data ?? [])
    setState('ready')
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function ask(event: React.FormEvent) {
    event.preventDefault()
    if (!senior) return
    setBusy('ask')
    const { error } = await supabase.from('lineage_requests').insert({ student_id: session.id, alumni_id: senior.senior_user_id, topic: form.topic.trim(), question: form.question.trim() })
    setBusy('')
    setAsking(false)
    if (error) return failure('Your question could not be sent. Please try again.')
    setForm({ topic: '', question: '' })
    success(`Your question is sent to ${senior.senior_name}.`)
    await load()
  }

  async function answer(row: Question, status: Answer, redirectTo?: string) {
    setBusy(row.id)
    const { error } = await supabase.from('lineage_requests').update({ status, responded_at: new Date().toISOString(), ...(redirectTo ? { redirected_to: redirectTo } : {}) }).eq('id', row.id)
    setBusy('')
    setPassing(null)
    if (error) return failure('Your answer could not be saved. Please try again.')
    setReceived((current) => current.map((entry) => entry.id === row.id ? { ...entry, status } : entry))
    success(status === 'accepted' ? 'Accepted. Now write to them.' : status === 'declined' ? 'Your junior sees that you cannot help right now.' : 'Passed on.')
  }

  if (state === 'loading') return <Loading />
  const junior = (id: string) => juniors.find((person) => person.junior_user_id === id)
  const helpers = [
    ...(senior ? [{ id: senior.senior_user_id, name: senior.senior_name }] : []),
    ...juniors.filter((person) => person.junior_user_id !== passing?.student_id).map((person) => ({ id: person.junior_user_id, name: person.junior_name })),
  ]

  return (
    <>
      <PageHeader title="My mentor" pose="wave" description="A senior who was in your place. Ask them anything about placements.">
        {senior?.senior_mentorship_open && <Button onClick={() => setAsking(true)}>Ask a question</Button>}
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {state === 'failed' && <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>}
      {state === 'ready' && !senior && <EmptyState title="You have no mentor yet">Your placement team will connect you with a senior. They will appear here.</EmptyState>}

      {senior && (
        <Card>
          <div className="flex items-center gap-4">
            <Avatar name={senior.senior_name} avatarUrl={senior.senior_avatar_url} size={64} />
            <div className="min-w-0"><h2 className="break-words text-xl">{senior.senior_name}</h2><p className="text-sm text-text-muted">{work(senior.senior_current_role_title, senior.senior_current_company) || senior.senior_reg_no}</p></div>
          </div>
          {senior.senior_quote && <blockquote className="mt-4 border-l-4 border-brand-200 pl-4 text-[15px] leading-6 text-text-main">“{senior.senior_quote}”</blockquote>}
          {senior.senior_mentorship_open
            ? <div className="mt-5 flex flex-wrap gap-2"><Contact email={senior.senior_email} linkedin={senior.senior_linkedin_url} /></div>
            : <p className="mt-4 text-sm text-text-muted">Your mentor cannot take questions right now.</p>}
        </Card>
      )}

      {sent.length > 0 && <Card title="Your questions"><ul className="divide-y divide-border-light">{sent.map((row) => <QuestionRow key={row.id} row={row} />)}</ul></Card>}

      {settings.features.faculty_portal && <FacultyAdvice />}

      {received.length > 0 && (
        <Card title="Questions from your juniors">
          <ul className="divide-y divide-border-light">
            {received.map((row) => (
              <QuestionRow key={row.id} row={row} from={junior(row.student_id)?.junior_name ?? 'A student'}>
                {row.status === 'pending' && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button busy={busy === row.id} onClick={() => void answer(row, 'accepted')}>I can help</Button>
                    {(senior || juniors.length > 1) && <Button variant="secondary" disabled={busy === row.id} onClick={() => { setPassTo(''); setPassing(row) }}>Pass on</Button>}
                    <Button variant="secondary" disabled={busy === row.id} onClick={() => void answer(row, 'declined')}>Not now</Button>
                  </div>
                )}
              </QuestionRow>
            ))}
          </ul>
        </Card>
      )}

      {juniors.length > 0 && (
        <Card title="Your juniors" description="They may ask you for help. A short answer already means a lot.">
          <ul className="divide-y divide-border-light">
            {juniors.map((person) => (
              <li key={person.junior_user_id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                <Avatar name={person.junior_name} size={44} />
                <div className="min-w-0 flex-1"><p className="truncate font-semibold text-text-main">{person.junior_name}</p><p className="truncate text-sm text-text-muted">{work(person.junior_current_role_title, person.junior_current_company) || person.junior_reg_no}</p></div>
                <Contact email={person.junior_email} linkedin={person.junior_linkedin_url} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {asking && senior && (
        <Modal title={`Ask ${senior.senior_name}`} onClose={() => setAsking(false)}>
          <form onSubmit={ask} className="space-y-4">
            <Field label="Topic"><input required minLength={2} maxLength={120} value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })} placeholder="Technical interviews" className={inputClass} /></Field>
            <Field label="Your question" hint="One clear question is easier to answer."><textarea required minLength={5} maxLength={1000} rows={5} value={form.question} onChange={(event) => setForm({ ...form, question: event.target.value })} className={inputClass} /></Field>
            <Button type="submit" busy={busy === 'ask'} disabled={form.topic.trim().length < 2 || form.question.trim().length < 5} className="w-full">Send question</Button>
          </form>
        </Modal>
      )}
      {passing && (
        <Modal title="Pass this question on" onClose={() => setPassing(null)}>
          <form onSubmit={(event) => { event.preventDefault(); void answer(passing, 'redirected', passTo) }} className="space-y-4">
            <Field label="Who can answer it?">
              <select required value={passTo} onChange={(event) => setPassTo(event.target.value)} className={`${inputClass} h-11`}><option value="">Choose a person</option>{helpers.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select>
            </Field>
            <Button type="submit" busy={busy === passing.id} className="w-full">Pass on</Button>
          </form>
        </Modal>
      )}
    </>
  )
}
