import type { Metadata } from 'next'
import { Badge, Card, EmptyState, PageHeader } from '@/components/kit'
import { HandoverCard } from '@/components/admin/HandoverCard'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Batches' }

const STATUS: Record<string, string> = { pending_onboarding: 'Not started', active_junior: 'Junior year', active_senior: 'Final year', graduated: 'Graduated' }

export default async function BatchManagementPage() {
  const supabase = await createClient()
  const { data } = await supabase.from('batches').select('id, batch_code, start_year, end_year, status, users(count)').order('start_year', { ascending: false })
  const batches = (data ?? []) as unknown as Array<{ id: string; batch_code: string; start_year: number; end_year: number; status: string; users: Array<{ count: number }> }>
  return (
    <>
      <PageHeader title="Batches" description="Each batch moves up a year and graduates on its own." />
      {!batches.length ? <EmptyState title="No batches yet">The placement team creates batches. They appear here.</EmptyState> : (
        <Card className="!p-0">
          <ul className="divide-y divide-border-light">
            {batches.map((batch) => (
              <li key={batch.id} className="flex items-center justify-between gap-3 px-5 py-4">
                <div><p className="font-bold">{batch.batch_code}</p><p className="text-sm text-text-muted">{batch.start_year}–{batch.end_year}, {batch.users[0]?.count ?? 0} signed in</p></div>
                <Badge tone={batch.status.startsWith('active') ? 'good' : 'neutral'}>{STATUS[batch.status]}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <HandoverCard batches={batches} />
    </>
  )
}
