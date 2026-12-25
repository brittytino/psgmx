import type { Metadata } from 'next'
import Link from 'next/link'
import { GraduationCap, BookOpen, Users } from 'lucide-react'
import { Card, PageHeader, Stat } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { getSettings } from '@/lib/settings/server'
import { isPathEnabled } from '@/lib/settings/schema'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Governance' }

export default async function FacultyGovernancePage() {
  const supabase = await createClient()
  const count = { count: 'exact', head: true } as const
  const [settings, { count: finalYear }, { count: pending }, { count: students }] = await Promise.all([
    getSettings(),
    supabase.from('users').select('id, batches!inner(status)', count).eq('batches.status', 'active_senior').eq('role_label', 'Student'),
    supabase.from('knowledge_brain_articles').select('id', count).eq('approval_status', 'pending'),
    supabase.from('users').select('id', count).eq('role_label', 'Student'),
  ])

  return (
    <>
      <PageHeader title="Governance" description="The department in numbers." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat icon={Users} label="Students" value={students ?? '—'} hint="Have signed in" />
        <Stat icon={GraduationCap} label="Final year" value={finalYear ?? '—'} hint="Students" />
        <Stat icon={BookOpen} label="To review" value={pending ?? '—'} hint="Articles" />
      </div>
      {(pending ?? 0) > 0 && isPathEnabled('/faculty/knowledge-brain', settings) && (
        <Card title="Articles are waiting for review" description="Students and AI Senior see an article only after someone approves it."><Link href="/faculty/knowledge-brain" className={buttonClass()}>Review articles</Link></Card>
      )}
      <Card title="What happens at graduation"><p className="text-sm leading-6 text-text-muted">Final-year students become alumni on their own at the end of the year. They keep their accounts.</p></Card>
    </>
  )
}
