import type { Metadata } from 'next'
import { Card, EmptyState, PageHeader } from '@/components/admin/ui'
import { HandoverCard } from '@/components/admin/HandoverCard'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Batches' }

const STATUS: Record<string, string> = { pending_onboarding: 'Not started', active_junior: 'Junior year', active_senior: 'Final year', graduated: 'Graduated' }

export default async function BatchManagementPage() {
  const supabase = await createClient()
  const { data } = await supabase.from('batches').select('id, batch_code, start_year, end_year, status, users(count)').order('start_year', { ascending: false })
  const batches = (data ?? []) as unknown as Array<{ id: string; batch_code: string; start_year: number; end_year: number; status: string; users: Array<{ count: number }> }>
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Batches" description="Batches move to the next year and graduate on their own, by their years." />
      {!batches.length ? <EmptyState>There are no batches yet.</EmptyState> : (
        <Card className="overflow-x-auto !p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-light text-[13px] text-text-muted"><tr><th className="px-5 py-3">Batch</th><th className="px-5 py-3">Years</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Signed in</th></tr></thead>
            <tbody className="divide-y divide-border-light">{batches.map((batch) => <tr key={batch.id}><td className="px-5 py-3 font-bold">{batch.batch_code}</td><td className="px-5 py-3">{batch.start_year}–{batch.end_year}</td><td className="px-5 py-3">{STATUS[batch.status]}</td><td className="px-5 py-3">{batch.users[0]?.count ?? 0}</td></tr>)}</tbody>
          </table>
        </Card>
      )}
      <HandoverCard batches={batches} />
    </div>
  )
}
