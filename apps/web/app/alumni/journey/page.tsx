'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Avatar from '@/components/basic/Avatar'
import { Card, EmptyState, Loading, Notice, PageHeader, Stat, useNotice } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { useSettings } from '@/components/providers/settings-provider'
import { getCurrentProfile, type Profile } from '@/lib/current-profile'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Journey { me: Profile; batch: { batch_code: string; start_year: number; end_year: number } | null; stories: number; views: number; juniors: number; posts: number }

export default function JourneyPage() {
  const { institution, features } = useSettings()
  const supabase = useMemo(() => createClient(), [])
  const { notice, failure, clear } = useNotice()
  const [journey, setJourney] = useState<Journey | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void (async () => {
      const me = await getCurrentProfile(supabase)
      if (me) {
        const [batch, articles, juniors, posts] = await Promise.all([
          me.batch_id ? supabase.from('batches').select('batch_code, start_year, end_year').eq('id', me.batch_id).maybeSingle() : Promise.resolve({ data: null }),
          supabase.from('knowledge_brain_articles').select('view_count').eq('author_id', me.id).eq('approval_status', 'approved'),
          supabase.from('lineage_map').select('id', { count: 'exact', head: true }).eq('senior_user_id', me.id),
          supabase.from('collaboration_posts').select('id', { count: 'exact', head: true }).eq('posted_by', me.id),
        ])
        setJourney({
          me, batch: batch.data, stories: articles.data?.length ?? 0, juniors: juniors.count ?? 0, posts: posts.count ?? 0,
          views: (articles.data ?? []).reduce((sum, article) => sum + (article.view_count ?? 0), 0),
        })
      } else failure('Your profile could not be loaded. Refresh to try again.')
      setLoading(false)
    })()
  }, [supabase, failure])

  if (loading) return <Loading />

  const header = <PageHeader title="My journey" description="Your time here, and what you have given back since." />
  if (!journey) return <>{header}<Notice notice={notice} onClose={clear} /></>

  const { me, batch } = journey
  const stats = [
    { label: 'Stories published', value: journey.stories },
    { label: 'Times read', value: journey.views },
    { label: 'Your juniors', value: features.lineage ? journey.juniors : 0 },
    { label: 'Community posts', value: features.community ? journey.posts : 0 },
  ].filter(({ value }) => value > 0)
  const share = <Link href="/alumni/contribute" className={buttonClass()}>Share a story</Link>

  return (
    <>
      {header}
      <Card>
        <div className="flex items-start gap-4">
          <Avatar name={me.name} avatarUrl={me.avatar_url} size={56} />
          <div className="min-w-0 space-y-1 text-sm text-text-muted">
            <h2 className="text-xl text-text-main">{me.name}</h2>
            <p>{[institution.programme, institution.name].filter(Boolean).join(', ')}</p>
            {batch && <p>Batch {batch.batch_code}, {batch.start_year}–{batch.end_year}</p>}
            <p className="font-semibold text-text-main">{[me.current_role_title, me.current_company].filter(Boolean).join(' at ') || 'Add your current job in Settings.'}</p>
            <p>Here since {formatDate(me.created_at)}</p>
          </div>
        </div>
        <Link href="/alumni/settings" className={`mt-5 ${buttonClass('secondary')}`}>Edit my details</Link>
      </Card>
      {stats.length ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map((stat) => <Stat key={stat.label} {...stat} />)}</div>
          <Card title="Keep going" description="Every story helps the next batch prepare.">{share}</Card>
        </>
      ) : <EmptyState title="Your first story counts" pose="read" action={share}>What you share, and how many people read it, appears here.</EmptyState>}
    </>
  )
}
