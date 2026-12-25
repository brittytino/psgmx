'use client'

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { CalendarClock, ChevronDown } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Loading, Modal, Notice, PageHeader, Tabs, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { INTERVIEW_KINDS, INTERVIEW_QUESTIONS, questionsFor, type InterviewKind, type InterviewQuestion } from '@/content/interview-questions'
import { formatDate, formatDateTime, toDateTimeInput } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/../../supabase/types/database.types'

type Interview = Database['public']['Tables']['mock_interviews']['Row']
interface Classmate { id: string; name: string; squad: boolean }

const KINDS = Object.keys(INTERVIEW_KINDS) as InterviewKind[]
const LEVELS = ['Needs work', 'Getting there', 'Good', 'Ready']
const RATINGS = [['clear', 'Easy to follow'], ['correct', 'Right answers'], ['confident', 'Calm and confident']] as const

function QuestionList({ questions }: { questions: InterviewQuestion[] }) {
  return (
    <ul className="divide-y divide-border-light">
      {questions.map((entry) => (
        <li key={entry.question}>
          <details className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0"><span className="block font-semibold leading-6 text-text-main">{entry.question}</span><span className="text-sm text-text-muted">{entry.topic}</span></span>
              <ChevronDown className="h-5 w-5 shrink-0 text-text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="pb-4 text-[15px] leading-7 text-text-main"><strong>A good answer: </strong>{entry.look}</p>
          </details>
        </li>
      ))}
    </ul>
  )
}

function AskDialog({ classmates, kind, onClose, onAsked }: { classmates: Classmate[]; kind: InterviewKind; onClose: () => void; onAsked: (name: string) => void }) {
  const supabase = useMemo(() => createClient(), [])
  const [form, setForm] = useState(() => {
    const tomorrow = new Date(Date.now() + 86_400_000)
    tomorrow.setHours(17, 0, 0, 0)
    return { partner: '', kind, at: toDateTimeInput(tomorrow), place: '' }
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const groups = [['My squad', classmates.filter((mate) => mate.squad)], ['My batch', classmates.filter((mate) => !mate.squad)]] as const

  async function ask(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const { error: problem } = await supabase.rpc('ask_mock_interview', { p_partner_id: form.partner, p_kind: form.kind, p_at: new Date(form.at).toISOString(), p_place: form.place })
    setBusy(false)
    if (problem) setError(problem.code === 'P0001' ? `${problem.message}.` : 'Your request was not sent. Check your connection and try again.')
    else onAsked(classmates.find((mate) => mate.id === form.partner)?.name ?? '')
  }
  return (
    <Modal title="Ask a classmate" onClose={onClose}>
      <form onSubmit={ask} className="space-y-4">
        <p className="text-sm leading-6 text-text-muted">They ask you eight questions from our list and tell you what went well. Swap roles afterwards: asking teaches you just as much.</p>
        <Field label="Who?"><select required value={form.partner} onChange={(event) => setForm({ ...form, partner: event.target.value })} className={`${inputClass} h-11`}><option value="" disabled>Choose someone</option>{groups.map(([name, mates]) => mates.length > 0 && <optgroup key={name} label={name}>{mates.map((mate) => <option key={mate.id} value={mate.id}>{mate.name}</option>)}</optgroup>)}</select></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kind of interview"><select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value as InterviewKind })} className={`${inputClass} h-11`}>{KINDS.map((id) => <option key={id} value={id}>{INTERVIEW_KINDS[id].name}</option>)}</select></Field>
          <Field label="When?"><input required type="datetime-local" value={form.at} onChange={(event) => setForm({ ...form, at: event.target.value })} className={`${inputClass} h-11`} /></Field>
        </div>
        <Field label="Where?" hint="A room, or a meeting link."><input maxLength={300} value={form.place} onChange={(event) => setForm({ ...form, place: event.target.value })} className={`${inputClass} h-11`} /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Send request</Button></div>
      </form>
    </Modal>
  )
}

/** What the interviewer has open during the interview: the questions, then the feedback. */
function InterviewDialog({ interview, name, onClose, onDone }: { interview: Interview; name: string; onClose: () => void; onDone: () => void }) {
  const supabase = useMemo(() => createClient(), [])
  const [ratings, setRatings] = useState<Record<string, number>>({})
  const [good, setGood] = useState('')
  const [improve, setImprove] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(event: React.FormEvent) {
    event.preventDefault()
    if (RATINGS.some(([key]) => !ratings[key])) return setError('Choose one answer in each of the three rows.')
    setBusy(true)
    const { error: problem } = await supabase.rpc('give_mock_feedback', { p_id: interview.id, p_clear: ratings.clear, p_correct: ratings.correct, p_confident: ratings.confident, p_good: good, p_improve: improve })
    setBusy(false)
    if (problem) setError(problem.code === 'P0001' ? `${problem.message}.` : 'Your feedback was not sent. It is still here; try again.')
    else onDone()
  }
  return (
    <Modal wide title={`Interview ${name}`} onClose={onClose}>
      <p className="text-[15px] leading-6 text-text-muted">Start with a friendly question. Give time to think, and ask “why?” after an answer. Open a question to see what a good answer has.</p>
      <div className="mt-2"><QuestionList questions={questionsFor(interview.kind as InterviewKind, interview.id)} /></div>
      <form onSubmit={send} className="mt-6 space-y-5 rounded-2xl bg-brand-50 p-4 sm:p-6">
        <h3 className="text-xl">Your feedback</h3>
        {RATINGS.map(([key, label]) => (
          <fieldset key={key}>
            <legend className="mb-2 text-[13px] font-bold">{label}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {LEVELS.map((level, index) => (
                <label key={level} className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border-2 bg-white px-2 text-center text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${ratings[key] === index + 1 ? 'border-brand text-brand-800' : 'border-border-light text-text-muted hover:border-brand-300'}`}>
                  <input type="radio" name={key} className="sr-only" checked={ratings[key] === index + 1} onChange={() => setRatings({ ...ratings, [key]: index + 1 })} />{level}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <Field label="What was good?"><textarea required minLength={10} maxLength={2000} rows={2} value={good} onChange={(event) => setGood(event.target.value)} className={inputClass} /></Field>
        <Field label="What should they practise next?" hint="One or two things they can really do."><textarea required minLength={10} maxLength={2000} rows={2} value={improve} onChange={(event) => setImprove(event.target.value)} className={inputClass} /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <Button type="submit" busy={busy} className="h-12 w-full">Send feedback</Button>
      </form>
    </Modal>
  )
}

function MockInterviews() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const params = useSearchParams()
  const { notice, success, failure, clear } = useNotice()
  const [interviews, setInterviews] = useState<Interview[] | null>(null)
  const [classmates, setClassmates] = useState<Classmate[]>([])
  const [kind, setKind] = useState<InterviewKind>(() => KINDS.find((id) => id === params.get('kind')) ?? 'technical')
  const [asking, setAsking] = useState(false)
  const [active, setActive] = useState<Interview | null>(null)
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    const [mine, mates] = await Promise.all([
      supabase.from('mock_interviews').select('*').order('at', { ascending: false }).limit(50),
      supabase.rpc('get_classmates'),
    ])
    if (mine.error || mates.error) failure('Your interviews could not be loaded. Check your connection and refresh.')
    setInterviews(mine.data ?? [])
    setClassmates(mates.data ?? [])
  }, [supabase, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function answer(interview: Interview, reply: 'accepted' | 'declined' | 'cancelled') {
    setBusy(interview.id)
    const { error } = await supabase.rpc('answer_mock_interview', { p_id: interview.id, p_answer: reply })
    if (error) failure('That did not work. Refresh and try again.')
    else success(reply === 'accepted' ? 'Great. Open it here when you start; the questions are ready.' : reply === 'declined' ? 'We told them. Maybe another time.' : 'The interview was cancelled.')
    await load()
    setBusy('')
  }

  if (!interviews) return <Loading />
  const nameOf = (id: string) => classmates.find((mate) => mate.id === id)?.name ?? 'A classmate'
  const mine = (interview: Interview) => interview.asked_by === session.id
  const now = new Date().getTime()
  // One that was forgotten disappears after three days.
  const planned = interviews.filter((interview) => interview.status === 'accepted' ? new Date(interview.at).getTime() > now - 3 * 86_400_000 : interview.status === 'asked' && new Date(interview.at).getTime() > now).reverse()
  const feedback = interviews.filter((interview) => interview.status === 'done' && mine(interview))
  const given = interviews.filter((interview) => interview.status === 'done' && !mine(interview)).length

  return (
    <>
      <PageHeader title="Mock interviews" description="Practise with a classmate before it counts. One asks, one answers, then you swap.">
        <Button onClick={() => setAsking(true)}>Ask a classmate</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />

      {planned.length > 0 && (
        <Card title="Planned">
          <ul className="divide-y divide-border-light">
            {planned.map((interview) => {
              const own = mine(interview)
              const name = nameOf(own ? interview.partner_id : interview.asked_by)
              return (
                <li key={interview.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-bold text-text-main">{own ? `${name} interviews you` : interview.status === 'asked' ? `${name} asks you for an interview` : `You interview ${name}`}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-text-muted"><CalendarClock className="h-4 w-4" aria-hidden="true" />{formatDateTime(interview.at)} · {INTERVIEW_KINDS[interview.kind as InterviewKind].name}{interview.place && (/^https?:\/\/\S+$/.test(interview.place) ? <> · <a href={interview.place} target="_blank" rel="noreferrer" className="font-bold text-brand-800 underline">Open the meeting</a></> : ` · ${interview.place}`)}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {own && interview.status === 'asked' && <Badge tone="warn">Waiting for an answer</Badge>}
                    {!own && interview.status === 'asked' && <><Button busy={busy === interview.id} onClick={() => void answer(interview, 'accepted')}>I will do it</Button><Button variant="secondary" onClick={() => void answer(interview, 'declined')}>Not this time</Button></>}
                    {!own && interview.status === 'accepted' && <Button onClick={() => setActive(interview)}>Open questions</Button>}
                    {(own || interview.status === 'accepted') && <Button variant="secondary" onClick={() => void answer(interview, 'cancelled')}>Cancel</Button>}
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {feedback.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl">What they told you</h2>
          {feedback.map((interview) => (
            <Card key={interview.id} title={`${INTERVIEW_KINDS[interview.kind as InterviewKind].name} interview with ${nameOf(interview.partner_id)}`} description={interview.done_at && formatDate(interview.done_at)}>
              <dl className="grid gap-2 sm:grid-cols-3">{RATINGS.map(([key, label]) => <div key={key} className="flex items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-3 sm:block"><dt className="text-[13px] text-text-muted">{label}</dt><dd className="font-bold text-text-main">{LEVELS[(interview[key] ?? 1) - 1]}</dd></div>)}</dl>
              <div className="mt-4 space-y-3 text-[15px] leading-7"><p className="whitespace-pre-wrap"><strong>Good: </strong>{interview.good}</p><p className="whitespace-pre-wrap"><strong>Practise next: </strong>{interview.improve}</p></div>
            </Card>
          ))}
        </section>
      )}
      {!planned.length && !feedback.length && !notice && <EmptyState title="Your first one is the hardest" pose="wave" action={<Button onClick={() => setAsking(true)}>Ask a classmate</Button>}>After it, a real interview feels familiar. Pick someone you trust and take 20 minutes.</EmptyState>}
      {given > 0 && <p className="text-sm text-text-muted">You have helped {given} {given === 1 ? 'classmate' : 'classmates'} so far. Thank you!</p>}

      <Card title="Practise alone" description="Answer aloud first, then open the question to see what a good answer has.">
        <Tabs value={kind} onChange={setKind} tabs={KINDS.map((id) => ({ id, label: INTERVIEW_KINDS[id].name, count: INTERVIEW_QUESTIONS[id].length }))} />
        <p className="mb-1 mt-3 text-sm text-text-muted">{INTERVIEW_KINDS[kind].about}</p>
        <QuestionList key={kind} questions={INTERVIEW_QUESTIONS[kind]} />
      </Card>

      {asking && (classmates.length
        ? <AskDialog classmates={classmates} kind={kind} onClose={() => setAsking(false)} onAsked={(name) => { setAsking(false); success(`We asked ${name}. You hear from us when they answer.`); void load() }} />
        : <Modal title="Nobody else is here yet" onClose={() => setAsking(false)}><p className="text-sm leading-6 text-text-muted">You can ask people once your classmates have signed in for the first time.</p></Modal>)}
      {active && <InterviewDialog interview={active} name={nameOf(active.asked_by)} onClose={() => setActive(null)} onDone={() => { setActive(null); success('Your feedback was sent. Now swap roles!'); void load() }} />}
    </>
  )
}

export default function MockInterviewsPage() {
  return <Suspense fallback={<Loading />}><MockInterviews /></Suspense>
}
