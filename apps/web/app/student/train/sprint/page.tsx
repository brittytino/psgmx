'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Timer } from 'lucide-react'
import { Button, Card, Field, Loading, Mascot, Notice, PageHeader, Progress, Stat, Tabs, useNotice } from '@/components/kit'
import { buttonClass, inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { Question, topicName, type PracticeQuestion } from '@/components/student/Question'
import { createClient } from '@/lib/supabase/client'

type Level = 'easy' | 'medium' | 'hard'
interface Report { correct_count: number; total_questions: number; resolved_revisit_count: number; by_difficulty: Record<Level, { correct: number; total: number }> }
interface Reviewed extends PracticeQuestion { correct_option: number; selected_option: number | null }
interface Sprint { id: string; questions: PracticeQuestion[]; endsAt: number }

const MINUTES = [{ id: '5', label: '5 minutes' }, { id: '10', label: '10 minutes' }, { id: '20', label: '20 minutes' }] as const

export default function SprintPage() {
  return <Suspense fallback={<Loading />}><SprintContent /></Suspense>
}

function SprintContent() {
  const params = useSearchParams()
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, failure, clear } = useNotice()
  const [topics, setTopics] = useState<string[]>([])
  const [mistakes, setMistakes] = useState(0)
  const [topic, setTopic] = useState(() => params.get('topic') ?? '')
  const [review, setReview] = useState<Reviewed[]>([])
  const [minutes, setMinutes] = useState<(typeof MINUTES)[number]['id']>('5')
  const [sprint, setSprint] = useState<Sprint | null>(null)
  const [report, setReport] = useState<Report | null>(null)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [index, setIndex] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [busy, setBusy] = useState(false)
  const latest = useRef(answers)
  useEffect(() => { latest.current = answers }, [answers])

  useEffect(() => {
    void supabase.rpc('get_practice_overview').then(({ data }) => {
      const overview = data as unknown as { mistakes: number; topics: Array<{ topic: string }> } | null
      setTopics((overview?.topics ?? []).map((row) => row.topic))
      setMistakes(overview?.mistakes ?? 0)
    })
  }, [supabase, report])

  async function start() {
    setBusy(true)
    clear()
    const { data: questions, error } = await supabase.rpc('start_adaptive_sprint', { p_user_id: session.id, p_domain: (topic || null) as string, p_duration_minutes: Number(minutes) })
    const { data: attempt } = await supabase.from('sprint_attempts').select('id').eq('user_id', session.id).order('started_at', { ascending: false }).limit(1).maybeSingle()
    if (error || !attempt || !questions?.length) failure('The sprint could not start. Check your connection and try again.')
    else {
      setAnswers({})
      setIndex(0)
      setReport(null)
      setReview([])
      setSeconds(Number(minutes) * 60)
      setSprint({ id: attempt.id, questions: questions as unknown as PracticeQuestion[], endsAt: Date.now() + Number(minutes) * 60_000 })
    }
    setBusy(false)
  }

  const finish = useCallback(async (attempt: Sprint) => {
    setBusy(true)
    const { data, error } = await supabase.rpc('submit_adaptive_sprint', { p_user_id: session.id, p_attempt_id: attempt.id, p_answers: latest.current })
    if (error) failure('Your answers were not sent. Check your connection, then press Finish again.')
    else {
      setReport(data as unknown as Report)
      setSprint(null)
      const { data: answers } = await supabase.rpc('get_sprint_review', { p_attempt_id: attempt.id })
      setReview((answers as unknown as Reviewed[] | null) ?? [])
    }
    setBusy(false)
  }, [supabase, session.id, failure])

  useEffect(() => {
    if (!sprint) return
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((sprint.endsAt - Date.now()) / 1000))
      setSeconds(left)
      if (left === 0) {
        clearInterval(timer)
        void finish(sprint)
      }
    }, 500)
    return () => clearInterval(timer)
  }, [sprint, finish])

  if (sprint) {
    const question = sprint.questions[index]
    const last = index === sprint.questions.length - 1
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div>
          <p className="mb-2 flex justify-between text-sm font-semibold text-text-muted">
            <span>Question {index + 1} of {sprint.questions.length}</span>
            <span role="timer" className={`flex items-center gap-1.5 tabular-nums ${seconds < 60 ? 'text-red-700' : 'text-text-main'}`}><Timer className="h-4 w-4" aria-hidden="true" />{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
          </p>
          <Progress value={((index + 1) / sprint.questions.length) * 100} label="Questions seen" />
        </div>
        <Notice notice={notice} onClose={clear} />
        <Card>{seconds > 0 ? <Question key={question.id} question={question} selected={answers[question.id]} onSelect={(option) => setAnswers({ ...answers, [question.id]: option })} /> : <p className="py-10 text-center font-semibold">Time is up.</p>}</Card>
        <div className="flex gap-3">
          {index > 0 && seconds > 0 && <Button variant="secondary" onClick={() => setIndex(index - 1)} className="h-12">Back</Button>}
          <Button busy={busy} onClick={() => (last || seconds === 0 ? void finish(sprint) : setIndex(index + 1))} className="h-12 flex-1">{last || seconds === 0 ? 'Finish' : answers[question.id] === undefined ? 'Skip' : 'Next'}</Button>
        </div>
      </div>
    )
  }

  if (report) {
    return (
      <>
        <Card className="flex flex-col items-center text-center">
          <Mascot pose="jump" size={128} />
          <h1 className="mt-4 text-3xl">{report.correct_count} of {report.total_questions} right</h1>
          <p className="mt-2 max-w-md text-[15px] leading-6 text-text-muted">
            {report.resolved_revisit_count > 0 && `You solved ${report.resolved_revisit_count} you had wrong before. `}
            {report.correct_count < report.total_questions ? 'Read the answers below. Questions you missed come back until you know them.' : 'Nothing missed. Try a longer one next.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button onClick={() => setReport(null)}>Another sprint</Button>
            <Link href="/student" className={buttonClass('secondary')}>Back to today</Link>
          </div>
        </Card>
        <div className="grid grid-cols-3 gap-3">
          {(['easy', 'medium', 'hard'] as const).filter((level) => report.by_difficulty[level].total > 0).map((level) => <Stat key={level} label={topicName(level)} value={`${report.by_difficulty[level].correct}/${report.by_difficulty[level].total}`} />)}
        </div>
        {review.length > 0 && <Card title="The answers"><div className="space-y-8">{[...review].sort((a, b) => Number(a.selected_option === a.correct_option) - Number(b.selected_option === b.correct_option)).map((entry) => <Question key={entry.id} question={entry} selected={entry.selected_option} correct={entry.correct_option} />)}</div></Card>}
      </>
    )
  }

  if (busy) return <Loading label="Picking questions" />
  return (
    <>
      <PageHeader title="Quick sprint" pose="jump" description="Pick a topic and a time. The questions fit your level and get harder on the way." />
      <Notice notice={notice} onClose={clear} />
      <Card>
        <div className="max-w-md space-y-6">
          <Field label="Topic">
            <select value={topic} onChange={(event) => setTopic(event.target.value)} className={`${inputClass} h-12`}>
              <option value="">A mix of everything</option>
              {mistakes > 0 && <option value="mistakes">Questions I got wrong ({mistakes})</option>}
              {topics.map((name) => <option key={name} value={name}>{topicName(name)}</option>)}
            </select>
          </Field>
          <div>
            <p className="mb-1.5 text-[13px] font-bold text-text-main">Time</p>
            <Tabs tabs={[...MINUTES]} value={minutes} onChange={setMinutes} />
          </div>
          <Button onClick={() => void start()} className="h-12 w-full">Start</Button>
        </div>
      </Card>
    </>
  )
}
