'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Badge, Card, Loading, Mascot, Notice, PageHeader, Toggle, useNotice } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { getCurrentProfile } from '@/lib/current-profile'
import { formatDate } from '@/lib/dates'
import { greetingName } from '@/lib/names'
import { createClient } from '@/lib/supabase/client'

interface Entry { id: string; title: string; created_at: string }
interface Home {
  open: boolean
  questions: number
  juniors: Array<{ id: string; name: string }>
  articles: Array<Entry & { approval_status: string; view_count: number }>
  posts: Array<Entry & { description: string }>
  news: Array<Entry & { href: string; kind: string }>
}

const STATUS: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' }> = {
  approved: { label: 'Published', tone: 'good' }, rejected: { label: 'Not accepted', tone: 'bad' }, pending: { label: 'In review', tone: 'warn' },
}

export default function AlumniHomePage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { features } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [home, setHome] = useState<Home | null>(null)

  const load = useCallback(async () => {
    const [me, questions, lineage, articles, posts, announcements, patterns] = await Promise.all([
      getCurrentProfile(supabase),
      supabase.from('lineage_requests').select('id', { count: 'exact', head: true }).eq('alumni_id', session.id).eq('status', 'pending'),
      supabase.from('lineage_map').select('student_id').eq('senior_user_id', session.id),
      supabase.from('knowledge_brain_articles').select('id, title, approval_status, view_count, created_at').eq('author_id', session.id).order('created_at', { ascending: false }).limit(3),
      supabase.from('collaboration_posts').select('id, title, description, created_at').eq('is_active', true).order('created_at', { ascending: false }).limit(3),
      supabase.from('announcements').select('id, title, created_at').order('created_at', { ascending: false }).limit(3),
      supabase.from('interview_patterns').select('id, title, created_at').eq('approval_status', 'approved').order('created_at', { ascending: false }).limit(3),
    ])
    const ids = (lineage.data ?? []).map((row) => row.student_id)
    const { data: juniors, error } = ids.length ? await supabase.rpc('get_people', { p_ids: ids }) : { data: [], error: null }
    if (!me || error || [questions, lineage, articles, posts, announcements, patterns].some((answer) => answer.error)) failure('Some of this page could not be loaded. Refresh to try again.')
    setHome({
      open: Boolean(me?.mentorship_open),
      questions: questions.count ?? 0,
      juniors: juniors ?? [],
      articles: articles.data ?? [],
      posts: posts.data ?? [],
      news: [
        ...(features.announcements ? announcements.data ?? [] : []).map((row) => ({ ...row, href: '/alumni/announcements', kind: 'Announcement' })),
        ...(features.knowledge_brain && features.interview_patterns ? patterns.data ?? [] : []).map((row) => ({ ...row, href: '/alumni/knowledge-brain', kind: 'Interview story' })),
      ].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4),
    })
  }, [supabase, session.id, features, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function setOpen(open: boolean) {
    setHome((current) => current && { ...current, open })
    const { error } = await supabase.from('users').update({ mentorship_open: open }).eq('id', session.id)
    if (error) {
      setHome((current) => current && { ...current, open: !open })
      failure('This could not be saved. Try again.')
    } else success(open ? 'Your juniors can ask you questions now.' : 'Your juniors see that you are not taking questions.')
  }

  if (!home) return <Loading />

  const asked = features.lineage && home.questions > 0
  const row = (item: Entry, href: string, text: string, extra?: React.ReactNode) => (
    <li key={item.id}>
      <Link href={href} className="flex min-h-11 items-center gap-3 py-3.5 hover:text-brand-800">
        <span className="min-w-0 flex-1"><span className="block font-bold">{item.title}</span><span className="line-clamp-2 text-sm text-text-muted">{text}</span></span>
        {extra ?? <ChevronRight className="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" />}
      </Link>
    </li>
  )

  return (
    <>
      <PageHeader title={`Hello, ${greetingName(session.name)}`} description="You have been where our students are now. A few minutes from you can help a lot." />
      <Notice notice={notice} onClose={clear} />

      <Card className="!bg-brand-50">
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl sm:text-2xl">{!asked ? 'Share an interview story' : home.questions === 1 ? 'A junior has a question for you' : `Your juniors have ${home.questions} questions for you`}</h2>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-text-muted sm:text-[15px]">{asked ? 'Say yes, then write to them. A short answer is enough.' : 'What helped you, what went wrong, and what you would tell a junior. It takes about ten minutes.'}</p>
            <Link href={asked ? '/alumni/lineage' : '/alumni/contribute'} className={`mt-4 ${buttonClass()}`}>{asked ? 'See the questions' : 'Share a story'}</Link>
          </div>
          <Mascot pose={asked ? 'jump' : 'read'} size={112} className="hidden sm:block" />
        </div>
      </Card>

      {features.lineage && (
        <Card title="Your juniors" actions={<Link href="/alumni/lineage" className={buttonClass('secondary')}>See juniors</Link>}
          description={home.juniors.length ? home.juniors.map((junior) => junior.name).join(', ') : 'You get a junior when the student with a matching number joins.'}>
          <Toggle label="Open to questions" hint="Juniors can see that you are happy to help." checked={home.open} onChange={(value) => void setOpen(value)} />
        </Card>
      )}

      {home.articles.length > 0 && (
        <Card title="Your stories" actions={<Link href="/alumni/contribute" className={buttonClass('secondary')}>See all</Link>}>
          <ul className="-my-3.5 divide-y divide-border-light">
            {home.articles.map((article) => row(article, '/alumni/contribute', `${formatDate(article.created_at)}${article.view_count > 0 ? `, read ${article.view_count} times` : ''}`,
              <Badge tone={STATUS[article.approval_status]?.tone}>{STATUS[article.approval_status]?.label ?? article.approval_status}</Badge>))}
          </ul>
        </Card>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        {features.community && (
          <Card title="Community" actions={<Link href="/alumni/community-board" className={buttonClass('secondary')}>Open</Link>}>
            {!home.posts.length ? <p className="text-sm text-text-muted">No posts yet. Start a project or offer to mentor a group.</p>
              : <ul className="-my-3.5 divide-y divide-border-light">{home.posts.map((post) => row(post, '/alumni/community-board', post.description))}</ul>}
          </Card>
        )}
        {home.news.length > 0 && (
          <Card title="What is new"><ul className="-my-3.5 divide-y divide-border-light">{home.news.map((item) => row(item, item.href, `${item.kind}, ${formatDate(item.created_at)}`))}</ul></Card>
        )}
      </div>
    </>
  )
}
