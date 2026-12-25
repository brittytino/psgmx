'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Badge, Button, Card, Loading, Mascot, Notice, PageHeader, Progress, useNotice } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { topicName } from '@/components/student/Question'
import { TodayTasks, type Task } from '@/components/student/TodayTasks'
import { getCurrentProfile } from '@/lib/current-profile'
import { formatDate, formatDateTime, localDay } from '@/lib/dates'
import { greetingName } from '@/lib/names'
import { createClient } from '@/lib/supabase/client'

interface Upcoming { id: string; title: string; at: string | null; detail: string; href?: string }
interface Today {
  dailyDone: boolean
  streak: number
  tasks: Task[]
  tasksDone: boolean
  openExams: Upcoming[]
  upcoming: Upcoming[]
  announcements: Array<{ id: string; title: string; is_priority: boolean; created_at: string; unread: boolean }>
  tracks: Array<{ id: string; title: string; stage: string; estimated_weeks: number }>
  score: number | null
}

const ROW = 'flex min-h-14 items-center justify-between gap-3 py-3'
const FINISHED = ['submitted', 'auto_submitted']

export default function TodayPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { features } = useSettings()
  const { notice, failure, clear } = useNotice()
  const [today, setToday] = useState<Today | null>(null)

  const load = useCallback(async () => {
    const now = new Date().toISOString()
    // A session stays on the list for the first hour, for people on their way.
    const hourAgo = new Date(Date.now() - 3_600_000).toISOString()
    const batch = session.batchId ?? '00000000-0000-0000-0000-000000000000'
    const [me, daily, streak, tasks, completion, sessions, exams, results, news, reads, tracks, score] = await Promise.all([
      getCurrentProfile(supabase),
      supabase.rpc('get_daily_five_completed_review'),
      supabase.from('daily_five_streaks').select('current_streak, last_completed_date').eq('user_id', session.id).maybeSingle(),
      supabase.from('daily_tasks').select('id, topic_type, title, subject, reference_link').eq('batch_id', batch).eq('date', localDay()).order('topic_type', { ascending: false }),
      supabase.from('task_completions').select('completed').eq('user_id', session.id).eq('task_date', localDay()).maybeSingle(),
      supabase.from('placement_sessions').select('id, topic, location, session_mode, session_datetime, target_team_ids').eq('batch_id', batch).gte('session_datetime', hourAgo).order('session_datetime').limit(10),
      supabase.from('mock_exams').select('id, title, exam_date, duration_minutes').order('exam_date', { nullsFirst: false }).limit(200),
      supabase.from('mock_exam_results').select('exam_id, status').eq('student_id', session.id),
      supabase.from('announcements').select('id, title, is_priority, created_at').or(`expiry_date.is.null,expiry_date.gt.${now}`).order('created_at', { ascending: false }).limit(3),
      supabase.from('announcement_reads').select('announcement_id').eq('user_id', session.id),
      supabase.from('preparation_tracks').select('id, title, stage, estimated_weeks').or(`batch_id.is.null,batch_id.eq.${batch}`).eq('is_active', true).order('created_at', { ascending: false }).limit(2),
      supabase.from('current_readiness_scores').select('score').eq('user_id', session.id).maybeSingle(),
    ])
    if ([daily, tasks, sessions, exams, results, news].some((answer) => answer.error)) failure('Some things could not be loaded. Check your connection and try again.')

    const finished = new Set((results.data ?? []).filter((row) => FINISHED.includes(row.status)).map((row) => row.exam_id))
    const papers = features.mock_exams ? (exams.data ?? []).filter((exam) => !finished.has(exam.id)).map((exam) => ({ id: exam.id, title: exam.title, at: exam.exam_date, detail: `Mock exam · ${exam.duration_minutes} minutes` })) : []
    const isLater = (at: string | null) => at !== null && new Date(at).toISOString() > now
    const mine = (sessions.data ?? []).filter((row) => !row.target_team_ids?.length || (me?.team_id && row.target_team_ids.includes(me.team_id)))
    const read = new Set((reads.data ?? []).map((row) => row.announcement_id))
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10) // The database counts days in UTC.
    setToday({
      dailyDone: Boolean(daily.data) || Boolean(daily.error),
      streak: (streak.data?.last_completed_date ?? '') >= yesterday ? streak.data?.current_streak ?? 0 : 0,
      tasks: features.tasks ? tasks.data ?? [] : [],
      tasksDone: completion.data?.completed ?? false,
      openExams: papers.filter((exam) => !isLater(exam.at)),
      upcoming: [
        ...mine.map((row) => ({ id: row.id, title: row.topic, at: row.session_datetime, detail: row.location || (row.session_mode === 'Online' ? 'Online' : 'Placement session') })),
        ...papers.filter((exam) => isLater(exam.at)).map((exam) => ({ ...exam, href: '/student/exams' })),
      ].sort((a, b) => (a.at ?? '').localeCompare(b.at ?? '')).slice(0, 4),
      announcements: features.announcements ? (news.data ?? []).map((row) => ({ ...row, unread: !read.has(row.id) })) : [],
      tracks: tracks.data ?? [],
      score: score.data?.score ?? null,
    })
  }, [supabase, session.id, session.batchId, features, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  const streak = today?.streak ?? 0
  const header = <PageHeader title={`Hello, ${greetingName(session.name)}`} pose="wave" description={streak > 1 ? `You practised ${streak} days in a row. Keep it going!` : 'A little practice every day goes a long way.'} />
  if (!today) return <>{header}<Loading /></>

  const exam = today.openExams[0]
  const next = features.daily_five && !today.dailyDone
    ? { title: 'Do today’s Daily Five', text: 'Five questions. It takes about five minutes.', href: '/student/train', button: 'Start now' }
    : today.tasks.length > 0 && !today.tasksDone
      ? { title: 'Finish today’s tasks', text: today.tasks.map((task) => task.title).join(' and '), href: '#tasks', button: 'See tasks' }
      : exam
        ? { title: `Take ${exam.title}`, text: exam.detail, href: '/student/exams', button: 'Go to exams' }
        : null

  return (
    <>
      {header}
      <Notice notice={notice} onClose={clear} />
      {notice && <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>}

      {next ? (
        <section className="flex flex-col gap-4 rounded-3xl border border-brand-200 bg-brand-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="min-w-0"><h2 className="break-words text-2xl">{next.title}</h2><p className="mt-1.5 line-clamp-2 text-[15px] text-text-muted">{next.text}</p></div>
          <Link href={next.href} className={`${buttonClass()} h-12 shrink-0 sm:px-8`}>{next.button}</Link>
        </section>
      ) : (
        <section className="flex items-center gap-4 rounded-3xl border border-border-light bg-white p-5 sm:p-7">
          <Mascot pose="jump" size={72} className="shrink-0" />
          <div className="min-w-0"><h2 className="text-xl">You are done for today</h2><p className="mt-1 text-[15px] text-text-muted">{today.upcoming[0]?.at && `Next: ${today.upcoming[0].title}, ${formatDateTime(today.upcoming[0].at)}. `}{features.codebox ? <>Rest, or <Link href="/student/codebox" className="font-bold text-brand-800 underline">solve a coding problem</Link>.</> : 'Rest well.'}</p></div>
        </section>
      )}

      {today.tasks.length > 0 && <div id="tasks" className="scroll-mt-4"><TodayTasks tasks={today.tasks} done={today.tasksDone} onChange={(tasksDone) => setToday({ ...today, tasksDone })} /></div>}

      {today.upcoming.length > 0 && (
        <Card title="Coming up">
          <ul className="divide-y divide-border-light">
            {today.upcoming.map((item) => {
              const text = <span className="min-w-0"><span className="block break-words font-semibold text-text-main">{item.title}</span><span className="block text-sm text-text-muted">{item.at && formatDateTime(item.at)} · {item.detail}</span></span>
              return <li key={item.id}>{item.href ? <Link href={item.href} className={ROW}>{text}<ChevronRight className="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" /></Link> : <div className={ROW}>{text}</div>}</li>
            })}
          </ul>
        </Card>
      )}

      {today.announcements.length > 0 && (
        <Card title="Announcements" actions={<Link href="/student/announcements" className="-my-2 flex min-h-11 items-center text-sm font-bold text-brand-800 hover:underline">See all</Link>}>
          <ul className="divide-y divide-border-light">
            {today.announcements.map((row) => (
              <li key={row.id}>
                <Link href="/student/announcements" className={ROW}>
                  <span className="min-w-0"><span className="block break-words font-semibold text-text-main">{row.title}</span><span className="block text-sm text-text-muted">{formatDate(row.created_at)}</span></span>
                  {row.is_priority ? <Badge tone="warn">Important</Badge> : row.unread && <Badge tone="brand">New</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {today.score !== null && (
        <Card title="Your progress" actions={<Link href="/student/readiness" className="-my-2 flex min-h-11 items-center text-sm font-bold text-brand-800 hover:underline">See details</Link>}>
          <p className="mb-3 font-heading text-3xl font-bold tabular-nums text-text-main">{Math.round(today.score)}<span className="ml-1.5 text-base text-text-muted">of 100</span></p>
          <Progress value={today.score} label="Your progress" />
        </Card>
      )}

      {today.tracks.length > 0 && (
        <Card title="Your batch is working on">
          <ul className="space-y-3">{today.tracks.map((track) => <li key={track.id}><p className="font-semibold text-text-main">{track.title}</p><p className="text-sm text-text-muted">{topicName(track.stage)} · {track.estimated_weeks} weeks</p></li>)}</ul>
        </Card>
      )}
    </>
  )
}
