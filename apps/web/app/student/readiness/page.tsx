'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Button, Card, EmptyState, Loading, Notice, PageHeader, Progress, useNotice } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { topicName } from '@/components/student/Question'
import { formatDate } from '@/lib/dates'
import type { Feature, OrgSettings } from '@/lib/settings/schema'
import { createClient } from '@/lib/supabase/client'

interface Snapshot { score: number; computed_at: string; components_json: Record<string, unknown> }
interface Topic { topic: string; answered: number; correct: number }
interface Part { key: string; weight: keyof OrgSettings['scoring']; label: string; explain: string; next: string; href?: string; button?: string; feature?: Feature }

// The database works these out; the weights come from Admin > Settings.
const PARTS: Part[] = [
  { key: 'placement_attendance_pct', weight: 'session_attendance', label: 'Sessions attended', explain: 'Placement sessions you came to', next: 'Come to the next placement session' },
  { key: 'daily_five_adherence_pct', weight: 'daily_streak', label: 'Daily Five streak', explain: 'Full at 30 days in a row', next: 'Do today’s Daily Five', href: '/student/train', button: 'Go to Daily Five', feature: 'daily_five' },
  { key: 'daily_five_accuracy_pct', weight: 'daily_accuracy', label: 'Right answers', explain: 'In your last Daily Five', next: 'Read the answers after each Daily Five', href: '/student/train', button: 'Go to Daily Five', feature: 'daily_five' },
  { key: 'task_completion_rate_pct', weight: 'task_completion', label: 'Daily tasks', explain: 'In the last 30 days', next: 'Finish today’s tasks and mark them as done', href: '/student', button: 'See today’s tasks', feature: 'tasks' },
  { key: 'leetcode_momentum_percentile', weight: 'leetcode', label: 'LeetCode', explain: 'Compared with your batch', next: 'Solve one problem on LeetCode', href: 'https://leetcode.com/problemset/', button: 'Open LeetCode', feature: 'leetcode' },
]

function band(score: number) {
  if (score >= 80) return { label: 'Strong', message: 'You are doing very well. Keep going like this.' }
  if (score >= 60) return { label: 'Good progress', message: 'You are on the way. Work on your weakest part next.' }
  if (score >= 40) return { label: 'Getting there', message: 'A little practice every day will move this up quickly.' }
  return { label: 'Just starting', message: 'Do one small thing today. Your mentor can help you too.' }
}

export default function ReadinessPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { features, scoring } = useSettings()
  const { notice, failure, clear } = useNotice()
  const [history, setHistory] = useState<Snapshot[] | null>(null)

  const [topics, setTopics] = useState<Topic[]>([])

  const load = useCallback(async () => {
    void supabase.rpc('get_practice_overview').then(({ data: overview }) => setTopics((overview as unknown as { topics: Topic[] } | null)?.topics ?? []))
    const { data, error } = await supabase.from('readiness_scores').select('score, computed_at, components_json').eq('user_id', session.id).order('computed_at', { ascending: false }).limit(12)
    if (error) failure('Your progress could not be loaded. Check your connection and try again.')
    setHistory((data ?? []) as unknown as Snapshot[])
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  if (!history) return <Loading />
  const latest = history[0]
  if (!latest) {
    return (
      <>
        <PageHeader title="My progress" description="See how your practice adds up." />
        <Notice notice={notice} onClose={clear} />
        {notice
          ? <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>
          : <EmptyState title="No score yet" pose="jump" action={features.daily_five && <Link href="/student/train" className={buttonClass()}>Do my first Daily Five</Link>}>Practise once and your score appears here.</EmptyState>}
      </>
    )
  }

  const score = Math.round(Number(latest.score))
  const { label, message } = band(score)
  const change = history[1] ? score - Math.round(Number(history[1].score)) : 0
  const parts = PARTS.filter((part) => !part.feature || features[part.feature]).flatMap((part) => {
    const value = latest.components_json?.[part.key]
    return value === null || value === undefined || !Number.isFinite(Number(value)) ? [] : [{ ...part, value: Math.max(0, Math.min(100, Math.round(Number(value)))) }]
  })
  // Fewer than three answers say nothing about a topic.
  const known = topics.filter((topic) => topic.answered >= 3).map((topic) => ({ ...topic, percent: Math.round((topic.correct / topic.answered) * 100) })).sort((a, b) => a.percent - b.percent)
  const focus = [...parts].sort((a, b) => a.value - b.value)[0]

  return (
    <>
      <PageHeader title="My progress" description="Only you, your faculty and your placement team see this." />
      <Notice notice={notice} onClose={clear} />
      <Card>
        <div className="flex items-end justify-between gap-4">
          <div><h2 className="text-2xl">{label}</h2><p className="mt-1 text-sm text-text-muted">{formatDate(latest.computed_at)}{change !== 0 && `, ${Math.abs(change)} ${change > 0 ? 'up' : 'down'} from before`}</p></div>
          <p className="shrink-0 font-heading text-5xl font-bold tabular-nums text-text-main">{score}<span className="ml-1 text-base text-text-muted">of 100</span></p>
        </div>
        <div className="mt-4"><Progress value={score} label="Your score" /></div>
        <p className="mt-4 text-[15px] leading-6 text-text-main">{message}</p>
      </Card>

      {focus && focus.value < 100 && (
        <Card title={focus.next} description={`${focus.label} is your lowest part right now.`} actions={focus.href && (
          focus.href.startsWith('http')
            ? <a href={focus.href} target="_blank" rel="noreferrer" className={buttonClass()}>{focus.button}</a>
            : <Link href={focus.href} className={buttonClass()}>{focus.button}</Link>
        )}>{null}</Card>
      )}

      {parts.length > 0 && (
        <Card title="What makes your score">
          <ul className="space-y-5">
            {parts.map((part) => (
              <li key={part.key}>
                <div className="mb-2 flex items-end justify-between gap-3">
                  <div className="min-w-0"><p className="font-semibold text-text-main">{part.label}</p><p className="text-sm text-text-muted">{part.explain} · counts {scoring[part.weight]}%</p></div>
                  <span className="shrink-0 font-heading text-lg font-bold tabular-nums">{part.value}%</span>
                </div>
                <Progress value={part.value} label={part.label} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {known.length > 0 && (
        <Card title="Your topics" description="Right answers in the last 60 days, weakest first. Tap one to practise it.">
          <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
            {known.map((topic) => (
              <li key={topic.topic}>
                <Link href={`/student/train/sprint?topic=${encodeURIComponent(topic.topic)}`} className="block rounded-xl py-2.5 hover:bg-black/[.02]">
                  <span className="mb-1.5 flex justify-between gap-3 text-sm"><span className="font-semibold text-text-main">{topicName(topic.topic)}</span><span className="tabular-nums text-text-muted">{topic.correct} of {topic.answered}</span></span>
                  <Progress value={topic.percent} label={topicName(topic.topic)} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {history.length > 2 && (
        <Card title="Your last scores">
          <ol className="flex h-36 items-end gap-1.5 sm:gap-3">
            {[...history].reverse().map((entry) => (
              <li key={entry.computed_at} title={formatDate(entry.computed_at)} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-xs font-semibold tabular-nums text-text-muted">{Math.round(Number(entry.score))}</span>
                <span className="w-full max-w-12 rounded-t-lg bg-brand-300" style={{ height: `${Math.max(3, Number(entry.score)) * 0.8}%` }} />
              </li>
            ))}
          </ol>
        </Card>
      )}
    </>
  )
}
