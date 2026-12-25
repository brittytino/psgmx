import type { Metadata } from 'next'
import { Card, EmptyState, PageHeader } from '@/components/admin/ui'
import { getSettings } from '@/lib/settings/server'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Faculty' }

export default async function FacultyListPage() {
  const supabase = await createClient()
  const [{ labels }, { data }] = await Promise.all([getSettings(), supabase.from('users').select('id, name, email, role_label').in('role_label', ['Faculty', 'HOD']).order('name')])
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title={labels.faculty} description={`Everyone who has signed in. The ${labels.superadmin} adds and removes staff under Members.`} />
      {!data?.length ? <EmptyState>Nobody has signed in yet.</EmptyState> : (
        <Card className="!p-0"><ul className="divide-y divide-border-light">{data.map((person) => (
          <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm"><span className="min-w-0"><strong className="block">{person.name}</strong><span className="text-text-muted">{person.email}</span></span><span className="font-semibold text-text-muted">{person.role_label === 'HOD' ? labels.hod : labels.faculty}</span></li>
        ))}</ul></Card>
      )}
    </div>
  )
}
