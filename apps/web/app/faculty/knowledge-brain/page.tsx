'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, EmptyState, Loading, Notice, PageHeader, SearchInput, Tabs, useNotice } from '@/components/kit'
import { useSession } from '@/components/portal/session-context'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Item { id: string; source: 'article' | 'pattern'; title: string; summary: string | null; content: string; status: string; createdAt: string; tags: string[] }
type View = 'pending' | 'approved' | 'rejected' | 'all'

const STATUS: Record<string, { label: string; tone: 'neutral' | 'good' | 'warn' | 'bad' }> = {
  draft: { label: 'Draft', tone: 'neutral' }, pending: { label: 'To review', tone: 'warn' }, changes_requested: { label: 'Changes asked', tone: 'warn' },
  approved: { label: 'Approved', tone: 'good' }, rejected: { label: 'Rejected', tone: 'bad' }, retired: { label: 'Retired', tone: 'neutral' },
}

export default function FacultyKnowledgeBrainPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [items, setItems] = useState<Item[] | null>(null)
  const [query, setQuery] = useState('')
  const [view, setView] = useState<View>('pending')
  const [busyId, setBusyId] = useState('')

  const load = useCallback(async () => {
    const [articles, patterns] = await Promise.all([
      supabase.from('knowledge_brain_articles').select('id, title, summary, content, approval_status, created_at, tags').order('created_at', { ascending: false }),
      supabase.from('interview_patterns').select('id, title, historical_context, preparation_helped, mistakes, advice, approval_status, created_at, pattern_type').order('created_at', { ascending: false }),
    ])
    if (articles.error || patterns.error) failure('Some items could not be loaded. Refresh to try again.')
    setItems([
      ...(articles.data ?? []).map((item): Item => ({
        id: item.id, source: 'article', title: item.title, summary: item.summary, content: item.content, status: item.approval_status, createdAt: item.created_at, tags: item.tags ?? [],
      })),
      ...(patterns.data ?? []).map((item): Item => ({
        id: item.id, source: 'pattern', title: item.title, summary: item.historical_context, status: item.approval_status, createdAt: item.created_at, tags: [item.pattern_type],
        content: [`What helped: ${item.preparation_helped}`, item.mistakes && `Mistakes: ${item.mistakes}`, `Advice: ${item.advice}`].filter(Boolean).join('\n\n'),
      })),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }, [supabase, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function review(item: Item, decision: 'approved' | 'rejected') {
    setBusyId(item.id)
    clear()
    const now = new Date().toISOString()
    const { error } = await supabase.from(item.source === 'article' ? 'knowledge_brain_articles' : 'interview_patterns')
      .update({ approval_status: decision, reviewed_by: session.id, reviewed_at: now, updated_at: now }).eq('id', item.id)
    if (error) failure('Your decision could not be saved. Try again.')
    else {
      setItems((current) => current?.map((entry) => (entry.id === item.id && entry.source === item.source ? { ...entry, status: decision } : entry)) ?? null)
      success(decision === 'approved' ? 'Approved. Students and AI Senior can use it now.' : 'Rejected. Students will not see it.')
    }
    setBusyId('')
  }

  if (!items) return <Loading />

  const count = (status: string) => items.filter((item) => item.status === status).length
  const term = query.trim().toLowerCase()
  const shown = items.filter((item) => (view === 'all' || item.status === view) && `${item.title} ${item.summary ?? ''} ${item.content} ${item.tags.join(' ')}`.toLowerCase().includes(term))

  return (
    <>
      <PageHeader title="Review articles" description="Read what people wrote before students see it. Check that it is true, useful and has no private details." />
      <Notice notice={notice} onClose={clear} />
      <Tabs<View> value={view} onChange={setView} tabs={[{ id: 'pending', label: 'To review', count: count('pending') }, { id: 'approved', label: 'Approved' }, { id: 'rejected', label: 'Rejected' }, { id: 'all', label: 'All' }]} />
      {items.length > 0 && <SearchInput label="Search title or text" value={query} onChange={(event) => setQuery(event.target.value)} />}
      {!shown.length && (term ? <EmptyState>Nothing matches this search.</EmptyState>
        : view === 'pending' ? <EmptyState title="All reviewed" pose="jump">New articles and interview notes appear here.</EmptyState> : <EmptyState>Nothing here yet.</EmptyState>)}
      <div className="grid gap-4 lg:grid-cols-2">
        {shown.map((item) => (
          <Card key={`${item.source}-${item.id}`} className="flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><h2 className="text-lg">{item.title}</h2><p className="mt-1 text-sm text-text-muted">{item.source === 'article' ? 'Article' : 'Interview note'}, {formatDate(item.createdAt)}</p></div>
              <Badge tone={STATUS[item.status]?.tone}>{STATUS[item.status]?.label ?? item.status}</Badge>
            </div>
            {item.summary && <p className="mt-3 text-sm leading-6">{item.summary}</p>}
            <details className="mt-3 rounded-xl bg-page-bg px-4">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">Read all of it</summary>
              <p className="whitespace-pre-wrap break-words pb-4 text-sm leading-6">{item.content}</p>
              {item.tags.length > 0 && <p className="pb-4 text-sm text-text-muted">Topics: {item.tags.map((tag) => tag.replaceAll('_', ' ')).join(', ')}</p>}
            </details>
            {item.status === 'pending' && (
              <div className="mt-auto flex justify-end gap-2 pt-4">
                <Button variant="danger" disabled={busyId === item.id} onClick={() => void review(item, 'rejected')}>Reject</Button>
                <Button busy={busyId === item.id} onClick={() => void review(item, 'approved')}>Approve</Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </>
  )
}
