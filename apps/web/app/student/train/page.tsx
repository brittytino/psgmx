'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, ClipboardList, Code2, Flame, Mic, Snowflake, Timer } from 'lucide-react'
import { Button, Card, Loading, Mascot, Notice, PageHeader, Progress, Stat, useNotice } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { Question, type PracticeQuestion } from '@/components/student/Question'
import { isPathEnabled } from '@/lib/settings/schema'
import { createClient } from '@/lib/supabase/client'

interface Today {
  completed: boolean
  questions?: PracticeQuestion[]
  result?: { correct_count: number; total_questions: number } | null
}
interface Streak { current_streak: number; longest_streak: number; freezes_remaining: number; last_completed_date: string | null }
interface Reviewed extends PracticeQuestion { correct_option: number; selected_option: number | null }

const MORE = [
  { href: '/student/train/sprint', icon: Timer, title: 'Quick sprint', text: '5, 10 or 20 minutes on one topic' },
  { href: '/student/codebox', icon: Code2, title: 'CodeBox', text: 'Solve a coding problem' },
  { href: '/student/train/communication', icon: Mic, title: 'Speaking', text: 'Record an interview answer' },
  { href: '/student/exams', icon: ClipboardList, title: 'Mock exams', text: 'Take a timed paper' },
]

const isoDay = (daysAgo: number) => {
  const day = new Date()
  day.setDate(day.getDate() - daysAgo)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}
const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`

export default function DailyFivePage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const settings = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [today, setToday] = useState<Today | null>(null)
  const [streak, setStreak] = useState<Streak | null>(null)
  const [review, setReview] = useState<Reviewed[]>([])
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [index, setIndex] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [mistakes, setMistakes] = useState(0)

  const load = useCallback(async () => {
    const [response, { data: progress }, { data: overview }] = await Promise.all([
      fetch('/api/student/daily-five', { cache: 'no-store' }).catch(() => null),
      supabase.from('daily_five_streaks').select('current_streak, longest_streak, freezes_remaining, last_completed_date').eq('user_id', session.id).maybeSingle(),
      supabase.rpc('get_practice_overview'),
    ])
    setMistakes((overview as unknown as { mistakes: number } | null)?.mistakes ?? 0)
    const body = await response?.json().catch(() => null)
    setStreak(progress)
    setFailed(!response?.ok)
    if (!response?.ok) return failure(body?.error ?? 'Today’s questions could not be loaded. Check your connection.')
    setToday(body)
    if (body.completed) {
      const { data } = await supabase.rpc('get_daily_five_completed_review')
      setReview((data as unknown as { questions?: Reviewed[] } | null)?.questions ?? [])
    }
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function submit() {
    setBusy(true)
    clear()
    const response = await fetch('/api/student/daily-five', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers }) }).catch(() => null)
    const body = await response?.json().catch(() => null)
    if (response?.ok) {
      setIndex(null)
      await load()
    } else failure(body?.error ?? 'Your answers could not be sent. Check your connection and try again.')
    setBusy(false)
  }

  async function freeze() {
    setBusy(true)
    const { data, error } = await supabase.rpc('apply_streak_freeze', { p_user_id: session.id })
    if (error || data !== 'ok') failure('The streak freeze could not be used.')
    else success('Your streak is safe. Now do today’s five.')
    await load()
    setBusy(false)
  }

  if (!today && !failed) return <Loading />

  const questions = today?.questions ?? []
  const question = index === null ? null : questions[index]
  if (question && index !== null) {
    const last = index === questions.length - 1
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div>
          <p className="mb-2 flex justify-between text-sm font-semibold text-text-muted"><span>Question {index + 1} of {questions.length}</span><span>Daily Five</span></p>
          <Progress value={((index + 1) / questions.length) * 100} label="Questions seen" />
        </div>
        <Notice notice={notice} onClose={clear} />
        <Card><Question key={question.id} question={question} selected={answers[question.id]} onSelect={(option) => setAnswers({ ...answers, [question.id]: option })} /></Card>
        <div className="flex gap-3">
          {index > 0 && <Button variant="secondary" onClick={() => setIndex(index - 1)} className="h-12">Back</Button>}
          <Button busy={busy} disabled={answers[question.id] === undefined} onClick={() => (last ? void submit() : setIndex(index + 1))} className="h-12 flex-1">{last ? 'Finish' : 'Next'}</Button>
        </div>
      </div>
    )
  }

  const current = streak?.current_streak ?? 0
  const missed = !today?.completed && current > 0 && streak?.last_completed_date !== null && (streak?.last_completed_date ?? '') < isoDay(1)
  const more = MORE.filter(({ href }) => isPathEnabled(href, settings))
  const result = today?.result

  return (
    <>
      <PageHeader title="Daily Five" description="Five questions a day from different topics, picked for your level. It takes about five minutes.">
        {questions.length > 0 && <Button onClick={() => { clear(); setIndex(0) }} className="h-12 px-6">Start today’s five</Button>}
        {failed && <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>}
      </PageHeader>
      <Notice notice={notice} onClose={clear} />

      {missed && (streak?.freezes_remaining ?? 0) > 0 && (
        <Card title={`Keep your ${current}-day streak`} description={`You missed a day. A streak freeze covers it; you have ${streak?.freezes_remaining} left this month.`} actions={<Button variant="secondary" busy={busy} onClick={() => void freeze()}><Snowflake className="h-4 w-4" /> Use a freeze</Button>}>{null}</Card>
      )}

      {today?.completed && (
        <Card className="flex flex-col items-center text-center">
          <Mascot pose="jump" size={128} />
          <h2 className="mt-4 text-3xl">{result ? `${result.correct_count} of ${result.total_questions} right` : 'Done for today'}</h2>
          <p className="mt-2 text-[15px] text-text-muted">{current > 1 ? `${days(current)} in a row. ` : ''}New questions are here tomorrow.</p>
        </Card>
      )}

      {current > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <Stat icon={Flame} label="Current streak" value={days(missed ? 0 : current)} />
          <Stat label="Best streak" value={days(streak?.longest_streak ?? 0)} />
        </div>
      )}

      {mistakes > 0 && today?.completed && (
        <Card title={`${mistakes} ${mistakes === 1 ? 'question' : 'questions'} to try again`} description="You got these wrong. Solving them is the fastest way to improve." actions={<Link href="/student/train/sprint?topic=mistakes" className={buttonClass()}>Try again</Link>}>{null}</Card>
      )}

      {review.length > 0 && (
        <Card title="Today’s answers">
          <div className="space-y-8">
            {review.map((entry) => <Question key={entry.id} question={entry} selected={entry.selected_option} correct={entry.correct_option} />)}
          </div>
        </Card>
      )}

      {more.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">More practice</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {more.map(({ href, icon: Icon, title, text }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-[76px] items-center gap-4 rounded-2xl border border-border-light bg-white p-4 hover:border-brand-300">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-800"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1"><span className="block font-heading text-base font-bold text-text-main">{title}</span><span className="block text-sm text-text-muted">{text}</span></span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
