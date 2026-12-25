'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, CircleCheck } from 'lucide-react'
import { Badge, Button, EmptyState, Loading, Notice, PageHeader, SearchInput, Tabs, useNotice } from '@/components/kit'
import { useSession } from '@/components/portal/session-context'
import { topicName } from '@/components/student/Question'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Quest { id: string; slug: string | null; title: string; type: string; difficulty: number; topic_tags: string[]; xp_reward: number; due_at: string | null }
type Filter = 'all' | 'easy' | 'medium' | 'hard' | 'solved'

const LEVELS = ['', 'Very easy', 'Easy', 'Medium', 'Hard', 'Very hard']
const PAGE = 30

const matches = (quest: Quest, filter: Filter, solved: Set<string>) =>
  filter === 'all' || (filter === 'solved' ? solved.has(quest.id) : filter === 'easy' ? quest.difficulty < 3 : filter === 'medium' ? quest.difficulty === 3 : quest.difficulty > 3)

/** The built-in problems come in sixteen variants. Show one of each before the next set. */
const round = (title: string) => Number(/Set (\d+)$/.exec(title)?.[1] ?? 0)

export default function CodeBoxPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, failure, clear } = useNotice()
  const [quests, setQuests] = useState<Quest[] | null>(null)
  const [solved, setSolved] = useState<Set<string>>(new Set())
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [shown, setShown] = useState(PAGE)

  useEffect(() => {
    void Promise.all([
      supabase.from('quests').select('id, slug, title, type, difficulty, topic_tags, xp_reward, due_at').order('created_at', { ascending: false }).order('difficulty').order('title').limit(1000),
      supabase.from('code_submissions').select('quest_id').eq('student_id', session.id).eq('is_verified_complete', true),
    ]).then(([list, submissions]) => {
      if (list.error) failure('The problems could not be loaded. Check your connection and open this page again.')
      setQuests((list.data ?? []).sort((a, b) => round(a.title) - round(b.title)))
      setSolved(new Set((submissions.data ?? []).map((row) => row.quest_id)))
    })
  }, [supabase, session.id, failure])

  if (!quests) return <Loading />

  const search = query.trim().toLowerCase()
  const found = quests.filter((quest) => matches(quest, filter, solved)
    && (!search || `${quest.title} ${quest.type} ${quest.topic_tags.join(' ')}`.replaceAll('_', ' ').toLowerCase().includes(search)))
  const change = (next: Filter) => { setFilter(next); setShown(PAGE) }

  return (
    <>
      <PageHeader title="CodeBox" description={solved.size > 0 ? `You have solved ${solved.size} of ${quests.length} problems.` : 'Solve coding problems and check your answer at once.'} />
      <Notice notice={notice} onClose={clear} />
      {quests.length === 0 && !notice && <EmptyState title="No problems yet">Coding problems for your batch will appear here.</EmptyState>}
      {quests.length > 0 && (
        <div className="space-y-3">
          <SearchInput label="Search by name or topic" value={query} onChange={(event) => { setQuery(event.target.value); setShown(PAGE) }} />
          <Tabs value={filter} onChange={change} tabs={[{ id: 'all', label: 'All' }, { id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }, { id: 'hard', label: 'Hard' }, { id: 'solved', label: 'Solved' }]} />
        </div>
      )}
      {found.length > 0 && (
        <ul className="divide-y divide-border-light overflow-hidden rounded-2xl border border-border-light bg-white">
          {found.slice(0, shown).map((quest) => (
            <li key={quest.id}>
              <Link href={`/student/codebox/${quest.slug || quest.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-black/[.02] sm:px-5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-text-main">{quest.title}</span>
                  <span className="block truncate text-sm text-text-muted">{[...quest.topic_tags.slice(0, 2).map(topicName), `${quest.xp_reward} points`, quest.due_at && `Due ${formatDate(quest.due_at)}`].filter(Boolean).join(' · ')}</span>
                </span>
                {solved.has(quest.id)
                  ? <Badge tone="good"><CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />Solved</Badge>
                  : <Badge tone={quest.difficulty < 3 ? 'neutral' : quest.difficulty === 3 ? 'brand' : 'warn'}>{LEVELS[quest.difficulty] ?? `Level ${quest.difficulty}`}</Badge>}
                <ChevronRight className="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {found.length > shown && <div className="flex justify-center"><Button variant="secondary" onClick={() => setShown(shown + PAGE)}>Show more</Button></div>}
      {quests.length > 0 && found.length === 0 && <EmptyState title="Nothing found" action={<Button variant="secondary" onClick={() => { setQuery(''); change('all') }}>Show all problems</Button>}>{filter === 'solved' && !search ? 'Problems you solve are listed here.' : 'Try another word or level.'}</EmptyState>}
    </>
  )
}
