'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Badge, Button, Card, EmptyState, Loading, Notice, PageHeader, Stat, useNotice } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { useSettings } from '@/components/providers/settings-provider'
import { formatDate } from '@/lib/dates'

interface Article { id: string; title: string; author_name: string; approval_status: string; created_at: string }
interface Insights { conversations30d: number; uniqueStudents30d: number; knowledgeArticles: number; pendingReviews: number; recentArticles: Article[] }

const STATUS: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' }> = {
  approved: { label: 'Approved', tone: 'good' }, rejected: { label: 'Rejected', tone: 'bad' }, pending: { label: 'To review', tone: 'warn' },
}

export default function FacultyAIInsightsPage() {
  const { features } = useSettings()
  const { notice, failure, clear } = useNotice()
  const [insights, setInsights] = useState<Insights | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const response = await fetch('/api/insights', { cache: 'no-store' }).catch(() => null)
    const body = await response?.json().catch(() => null)
    if (response?.ok && body?.ai) setInsights(body.ai)
    else failure('The numbers could not be loaded. Try again.')
    setLoading(false)
  }, [failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  if (loading) return <Loading />

  return (
    <>
      <PageHeader title="AI Senior" description="How much students use it. You see only counts, never what a student asked." />
      <Notice notice={notice} onClose={clear} />
      {!insights ? <Button variant="secondary" onClick={() => { clear(); setLoading(true); void load() }}>Try again</Button> : (
        <>
          {insights.conversations30d > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Conversations" value={insights.conversations30d} hint="Last 30 days" />
              <Stat label="Students" value={insights.uniqueStudents30d} hint="Last 30 days" />
            </div>
          ) : <EmptyState title="No conversations in the last 30 days" pose="robot">Counts appear here when students start asking AI Senior.</EmptyState>}
          {insights.knowledgeArticles > 0 && (
            <Card title="Newest articles" description={`AI Senior uses approved articles in its answers. There are ${insights.knowledgeArticles} articles in total${insights.pendingReviews ? `, ${insights.pendingReviews} still to review` : ''}.`}
              actions={features.knowledge_brain && <Link href="/faculty/knowledge-brain" className={buttonClass('secondary')}>Review articles</Link>}>
              <ul className="divide-y divide-border-light">
                {insights.recentArticles.map((article) => (
                  <li key={article.id} className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                    <div className="min-w-0"><p className="font-bold">{article.title}</p><p className="text-sm text-text-muted">{article.author_name}, {formatDate(article.created_at)}</p></div>
                    <Badge tone={STATUS[article.approval_status]?.tone ?? 'neutral'}>{STATUS[article.approval_status]?.label ?? article.approval_status}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </>
  )
}
