'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { BookOpen, ChevronRight, HeartHandshake, LifeBuoy, TrendingDown, type LucideIcon } from 'lucide-react'
import { Button, Card, EmptyState, Loading, Notice, PageHeader, Progress, useNotice } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { formatDate } from '@/lib/dates'
import { isPathEnabled } from '@/lib/settings/schema'
import { greetingName } from '@/lib/names'
import { createClient } from '@/lib/supabase/client'

interface Article { id: string; title: string; created_at: string; users: { name: string } | null }
interface Feedback { id: string; created_at: string; fyp_projects: { title: string; users: { name: string } | null } | null }
interface Home {
  articles: Article[]
  waiting: { articles: number; patterns: number; support: number; mentoring: number; low: number }
  projects: Record<string, number>
  feedback: Feedback[]
}

const STAGES = [['proposal', 'Proposal'], ['in_progress', 'In progress'], ['completed', 'Completed'], ['archived', 'Archived']] as const
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

export default function FacultyHomePage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const settings = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [home, setHome] = useState<Home | null>(null)
  const [busyId, setBusyId] = useState('')

  const load = useCallback(async () => {
    const count = { count: 'exact', head: true } as const
    const [articles, patterns, support, mentoring, low, projects, feedback] = await Promise.all([
      supabase.from('knowledge_brain_articles').select('id, title, created_at, users!knowledge_brain_articles_author_id_fkey(name)', { count: 'exact' }).eq('approval_status', 'pending').order('created_at', { ascending: false }).limit(3),
      supabase.from('interview_patterns').select('id', count).eq('approval_status', 'pending'),
      supabase.from('support_cases').select('id', count).in('status', ['suggested', 'requested', 'review_due']),
      supabase.from('mentorship_requests').select('id', count).eq('status', 'requested'),
      supabase.from('current_readiness_scores').select('user_id').lt('score', 40),
      supabase.from('fyp_projects').select('status'),
      supabase.from('fyp_feedback').select('id, created_at, fyp_projects(title, users(name))').eq('faculty_id', session.id).order('created_at', { ascending: false }).limit(3),
    ])
    if ([articles, patterns, support, mentoring, low, projects, feedback].some((answer) => answer.error)) failure('Some of this page could not be loaded. Refresh to try again.')
    // Scores of people who have graduated stay in the table.
    const lowIds = (low.data ?? []).flatMap((row) => row.user_id ?? [])
    const { count: lowStudents } = lowIds.length ? await supabase.from('users').select('id', count).eq('role_label', 'Student').in('id', lowIds) : { count: 0 }
    const stages: Record<string, number> = {}
    for (const { status } of projects.data ?? []) stages[status] = (stages[status] ?? 0) + 1
    setHome({
      articles: (articles.data ?? []) as unknown as Article[],
      waiting: { articles: articles.count ?? 0, patterns: patterns.count ?? 0, support: support.count ?? 0, mentoring: mentoring.count ?? 0, low: lowStudents ?? 0 },
      projects: stages,
      feedback: (feedback.data ?? []) as unknown as Feedback[],
    })
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function review(id: string, decision: 'approved' | 'rejected') {
    setBusyId(id)
    const { error } = await supabase.from('knowledge_brain_articles').update({ approval_status: decision, reviewed_by: session.id, reviewed_at: new Date().toISOString() }).eq('id', id)
    if (error) failure('Your decision could not be saved. Try again.')
    else {
      success(decision === 'approved' ? 'Article approved. Students can read it now.' : 'Article rejected.')
      await load()
    }
    setBusyId('')
  }

  if (!home) return <Loading />

  const { waiting, projects, feedback } = home
  const toReview = waiting.articles + waiting.patterns
  const attention: Array<{ count: number; href: string; icon: LucideIcon; title: string; text: string }> = [
    { count: waiting.support, href: '/faculty/recovery-hub', icon: LifeBuoy, title: plural(waiting.support, 'student needs support', 'students need support'), text: 'New requests, and plans due for a check' },
    { count: waiting.mentoring, href: '/faculty/mentorship', icon: HeartHandshake, title: plural(waiting.mentoring, 'mentoring request', 'mentoring requests'), text: 'Waiting for an answer' },
    { count: waiting.low, href: '/faculty/students?low=1', icon: TrendingDown, title: `${plural(waiting.low, 'student', 'students')} below 40 in readiness`, text: 'See who may need help' },
    { count: toReview, href: '/faculty/knowledge-brain', icon: BookOpen, title: plural(toReview, 'item to review', 'items to review'), text: 'Articles and interview notes for students' },
  ].filter(({ count, href }) => count > 0 && isPathEnabled(href.split('?')[0], settings))
  const total = Object.values(projects).reduce((sum, count) => sum + count, 0)
  const showArticles = home.articles.length > 0 && isPathEnabled('/faculty/knowledge-brain', settings)

  return (
    <>
      <PageHeader title={`Hello, ${greetingName(session.name)}`} description="Start with the students and reviews that are waiting for you." />
      <Notice notice={notice} onClose={clear} />

      {attention.length === 0 ? (
        <EmptyState title="Nothing is waiting for you" pose="jump" action={<Link href="/faculty/students" className={buttonClass('secondary')}>See all students</Link>}>Requests from students and new articles to review appear here.</EmptyState>
      ) : (
        <section>
          <h2 className="mb-3 text-xl">Waiting for you</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {attention.map(({ href, icon: Icon, title, text }) => (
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

      {showArticles && (
        <Card title="Newest articles to review" actions={<Link href="/faculty/knowledge-brain" className={buttonClass('secondary')}>Read them</Link>}>
          <ul className="divide-y divide-border-light">
            {home.articles.map((article) => (
              <li key={article.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><p className="text-[15px] font-bold">{article.title}</p><p className="text-sm text-text-muted">{article.users?.name ?? 'Unknown author'}, {formatDate(article.created_at)}</p></div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="secondary" disabled={busyId === article.id} onClick={() => void review(article.id, 'rejected')}>Reject</Button>
                  <Button busy={busyId === article.id} onClick={() => void review(article.id, 'approved')}>Approve</Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {total > 0 && isPathEnabled('/faculty/fyp-repository', settings) && (
        <Card title="Final-year projects" description={plural(total, 'project', 'projects')} actions={<Link href="/faculty/fyp-repository" className={buttonClass('secondary')}>See projects</Link>}>
          <ul className="space-y-4">
            {STAGES.filter(([id]) => projects[id]).map(([id, label]) => (
              <li key={id}><p className="mb-1.5 flex justify-between text-sm font-semibold"><span>{label}</span><span>{projects[id]}</span></p><Progress value={(projects[id] / total) * 100} label={label} /></li>
            ))}
          </ul>
          {feedback.length > 0 && (
            <div className="mt-6 border-t border-border-light pt-5">
              <h3 className="text-base">Your latest feedback</h3>
              <ul className="mt-2 space-y-2 text-sm text-text-muted">{feedback.map((item) => <li key={item.id}>{item.fyp_projects?.title ?? 'A project'}{item.fyp_projects?.users && `, ${item.fyp_projects.users.name}`}, {formatDate(item.created_at)}</li>)}</ul>
            </div>
          )}
        </Card>
      )}
    </>
  )
}
