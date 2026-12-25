'use client'

import React, { use } from 'react'
import Link from 'next/link'
import { answerOrder } from '@/lib/shuffle'
import { Button, Card, EmptyState, Loading, Mascot } from '@/components/kit'
import { buttonClass, inputClass } from '@/components/styles'
import { createClient } from '@/lib/supabase/client'
import { getCurrentProfile } from '@/lib/current-profile'

type Question = { id: string; question_text: string; option_a: string; option_b: string; option_c: string; option_d: string; marks: number }
type Result = { score: number; raw_marks: number; out_of: number; status: string; elapsed_seconds: number }
type StartSession = { started_at: string; duration_minutes: number }
type StartRpc = (name: string, args: { p_exam_id: string }) => Promise<{ data: StartSession | StartSession[] | null; error: { message: string } | null }>

export default function ExamPage({ params }: { params: Promise<{ examId: string }> }) {
  const { examId } = use(params)
  const supabase = React.useMemo(() => createClient(), [])
  const [profileId, setProfileId] = React.useState('')
  const [exam, setExam] = React.useState<any>(null)
  const [questions, setQuestions] = React.useState<Question[]>([])
  const [answers, setAnswers] = React.useState<Record<string, string>>({})
  const [index, setIndex] = React.useState(0)
  const [loading, setLoading] = React.useState(true)
  const [started, setStarted] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [seconds, setSeconds] = React.useState(0)
  const [startedAt, setStartedAt] = React.useState(0)
  const [endsAt, setEndsAt] = React.useState(0)
  const [flags, setFlags] = React.useState<Array<{ type: string; at: string }>>([])
  const [result, setResult] = React.useState<Result | null>(null)
  const [reflection, setReflection] = React.useState('')
  const [reflectionSaved, setReflectionSaved] = React.useState(false)
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    void (async () => {
      try {
        const profile = await getCurrentProfile(supabase)
        if (!profile) throw new Error('Sign in again to open this exam.')
        setProfileId(profile.id)
        const [{ data: examRow, error: examError }, { data: questionRows, error: questionError }] = await Promise.all([
          supabase.from('mock_exams').select('id,title,description,duration_minutes,total_marks,exam_date,batch_id').eq('id', examId).maybeSingle(),
          supabase.from('mock_exam_questions').select('id,question_text,option_a,option_b,option_c,option_d,marks').eq('exam_id', examId).order('order_index'),
        ])
        if (examError || !examRow) throw new Error('It may have been removed, or it is for another batch.')
        if (questionError || !questionRows?.length) throw new Error('It has no questions yet. Please check again later.')
        setExam(examRow); setQuestions(questionRows as Question[])
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'It could not be loaded. Check your connection and try again.')
      } finally { setLoading(false) }
    })()
  }, [examId, supabase])

  React.useEffect(() => {
    if (!started || result) return
    const onVisibility = () => {
      if (document.hidden) setFlags((current) => [...current, { type: 'tab_hidden', at: new Date().toISOString() }].slice(-50))
    }
    const onFullscreen = () => {
      if (!document.fullscreenElement) setFlags((current) => [...current, { type: 'fullscreen_exit', at: new Date().toISOString() }].slice(-50))
    }
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => { document.removeEventListener('visibilitychange', onVisibility); document.removeEventListener('fullscreenchange', onFullscreen) }
  }, [started, result])

  const submit = React.useCallback(async () => {
    if (submitting || result || !profileId) return
    setSubmitting(true); setError('')
    try {
      const response = await fetch('/api/student/exam/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam_id: examId, answers, time_taken_seconds: Math.floor((Date.now() - startedAt) / 1000), proctoring_flags: flags }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Your answers were not sent. Please try again.')
      setResult({ score: Number(data.score), raw_marks: Number(data.raw_marks), out_of: Number(data.out_of), status: data.status, elapsed_seconds: Number(data.elapsed_seconds) })
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Your answers were not sent. Please try again.') }
    finally { setSubmitting(false) }
  }, [answers, examId, flags, profileId, result, startedAt, submitting])

  React.useEffect(() => {
    if (!started || result) return
    // Reads the clock instead of counting, because a sleeping phone pauses timers.
    const timer = window.setInterval(() => setSeconds(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))), 500)
    return () => window.clearInterval(timer)
  }, [started, result, endsAt])
  React.useEffect(() => {
    if (!started || result || submitting || seconds > 0) return
    const timer = window.setTimeout(() => void submit(), error ? 5000 : 0)
    return () => window.clearTimeout(timer)
  }, [seconds, started, result, submitting, error, submit])

  // Kept on this device until they are sent, so a reload does not lose them.
  const draftKey = `exam-${examId}-${profileId}`
  React.useEffect(() => {
    if (!started) return
    if (result) localStorage.removeItem(draftKey)
    else localStorage.setItem(draftKey, JSON.stringify({ startedAt, answers }))
  }, [started, result, startedAt, answers, draftKey])

  async function begin() {
    setError('')
    const { data, error: startError } = await (supabase.rpc.bind(supabase) as unknown as StartRpc)('start_mock_exam', { p_exam_id: examId })
    if (startError) return setError(startError.message)
    const session = Array.isArray(data) ? data[0] : data
    if (!session) return setError('The exam could not start. Please try again.')
    const began = new Date(session.started_at).getTime()
    const durationSeconds = Number(session.duration_minutes) * 60
    setStartedAt(began)
    setEndsAt(began + durationSeconds * 1000)
    setSeconds(Math.max(0, durationSeconds - Math.floor((Date.now() - began) / 1000)))
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) ?? 'null')
      if (draft?.startedAt === began) setAnswers(draft.answers)
    } catch { /* an unreadable draft is ignored */ }
    setStarted(true)
    await document.documentElement.requestFullscreen().catch(() => {})
  }

  async function saveReflection() {
    const value = reflection.trim()
    if (value.length < 20) return setError('Write a little more, at least 20 letters.')
    const response = await fetch('/api/student/exam/reflection', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ exam_id: examId, reflection: value }) })
    const data = await response.json()
    if (!response.ok) return setError(data.error || 'Your note could not be saved. Please try again.')
    setReflectionSaved(true); setError('')
  }

  if (loading) return <main className="grid min-h-dvh place-items-center"><Loading /></main>
  if (!exam) return (
    <main className="mx-auto grid min-h-dvh max-w-lg items-center p-4">
      <EmptyState title="This exam cannot be opened" pose="checklist" action={<Link href="/student/exams" className={buttonClass()}>Back to exams</Link>}>{error}</EmptyState>
    </main>
  )

  if (!started) return (
    <main className="mx-auto grid min-h-dvh max-w-xl items-center p-4">
      <Card>
        <h1 className="text-2xl sm:text-3xl">{exam.title}</h1>
        {exam.description && <p className="mt-2 text-[15px] leading-6 text-text-muted">{exam.description}</p>}
        <p className="mt-5 rounded-2xl bg-page-bg p-4 font-semibold text-text-main">{questions.length} questions · {exam.duration_minutes} minutes · {exam.total_marks} marks</p>
        <ul className="mt-5 list-disc space-y-1.5 pl-5 text-[15px] leading-6 text-text-muted">
          <li>The time starts when you press Start and does not stop.</li>
          <li>Stay on this page. Leaving it or closing full screen is recorded.</li>
          <li>If the page closes by accident, open it again and press Start. Your answers are still there.</li>
          <li>Your camera and microphone are not used.</li>
        </ul>
        {error && <p role="alert" className="mt-4 text-sm font-semibold text-red-700">{error}</p>}
        <Button onClick={() => void begin()} className="mt-6 h-12 w-full">Start exam</Button>
        <Link href="/student/exams" className={`${buttonClass('secondary')} mt-3 w-full`}>Not now</Link>
      </Card>
    </main>
  )

  if (result) return (
    <main className="mx-auto max-w-xl space-y-5 p-4 py-8 sm:py-12">
      <Card className="flex flex-col items-center text-center">
        <Mascot pose="jump" size={112} />
        <h1 className="mt-4 text-3xl">You got {result.score}%</h1>
        <p className="mt-2 text-[15px] text-text-muted">{result.raw_marks} of {result.out_of} marks in {exam.title}.{result.status === 'auto_submitted' && ' Your answers were sent when the time ended.'}</p>
      </Card>
      <Card title="What will you practise next?" description="Write it down now, while you remember the hard questions.">
        <textarea aria-label="What will you practise next?" rows={4} disabled={reflectionSaved} value={reflection} onChange={(event) => setReflection(event.target.value)} placeholder="I lost marks in joins. I will practise SQL this week." className={inputClass} />
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
        <Button disabled={reflectionSaved} onClick={() => void saveReflection()} className="mt-3 w-full">{reflectionSaved ? 'Saved' : 'Save note'}</Button>
      </Card>
      <Link href="/student/exams" className={`${buttonClass('secondary')} w-full`}>Back to exams</Link>
    </main>
  )

  const question = questions[index]
  const last = index === questions.length - 1
  const open = questions.filter((item) => !answers[item.id]).length
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-border-light bg-white px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="min-w-0"><h1 className="truncate text-base">{exam.title}</h1><p className="text-sm text-text-muted">Question {index + 1} of {questions.length}</p></div>
          <p role="timer" aria-label="Time left" className={`shrink-0 rounded-xl px-3 py-2 text-lg font-bold tabular-nums ${seconds < 300 ? 'bg-red-50 text-red-700' : 'bg-page-bg text-text-main'}`}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-5 p-4 py-6">
        <fieldset className="min-w-0 rounded-2xl border border-border-light bg-white p-5 sm:p-6">
          <legend className="float-left mb-4 w-full whitespace-pre-line text-lg font-semibold leading-7 text-text-main">{question.question_text}</legend>
          <div className="clear-both grid gap-2.5">
            {answerOrder(`${profileId}${question.id}`, [question.option_a, question.option_b, question.option_c, question.option_d]).map((position, place) => {
              const letter = 'ABCD'[position]
              const selected = answers[question.id] === letter
              return (
                <label key={letter} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-[15px] font-medium text-text-main has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${selected ? 'border-brand bg-brand-50' : 'border-border-light hover:border-brand-300'}`}>
                  <input type="radio" name={question.id} className="sr-only" checked={selected} onChange={() => setAnswers({ ...answers, [question.id]: letter })} />
                  <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${selected ? 'bg-brand text-on-brand' : 'bg-black/[.05]'}`}>{'ABCD'[place]}</span>
                  <span className="min-w-0 break-words">{question[`option_${letter.toLowerCase()}` as keyof Question]}</span>
                </label>
              )
            })}
          </div>
        </fieldset>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p>}
        {last && open > 0 && <p className="text-sm font-semibold text-amber-900">{open} {open === 1 ? 'question has' : 'questions have'} no answer yet.</p>}
        <div className="flex gap-3">
          <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)} className="h-12">Back</Button>
          {last
            ? <Button busy={submitting} onClick={() => void submit()} className="h-12 flex-1">Finish exam</Button>
            : <Button onClick={() => setIndex(index + 1)} className="h-12 flex-1">Next</Button>}
        </div>
        <nav aria-label="Questions" className="flex flex-wrap gap-2 pt-2">
          {questions.map((item, position) => (
            <button key={item.id} type="button" onClick={() => setIndex(position)} aria-current={position === index ? 'step' : undefined} aria-label={`Question ${position + 1}${answers[item.id] ? ', answered' : ''}`}
              className={`h-11 w-11 rounded-xl border-2 text-sm font-bold text-text-main ${position === index ? 'border-brand' : 'border-transparent'} ${answers[item.id] ? 'bg-brand-200' : 'bg-white'}`}>{position + 1}</button>
          ))}
        </nav>
      </main>
    </div>
  )
}
