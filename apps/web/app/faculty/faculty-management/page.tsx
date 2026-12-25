import type { Metadata } from 'next'
import Avatar from '@/components/basic/Avatar'
import { Badge, Card, EmptyState, PageHeader } from '@/components/kit'
import { getSettings } from '@/lib/settings/server'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Faculty' }

export default async function FacultyListPage() {
  const supabase = await createClient()
  const [{ labels }, { data }] = await Promise.all([getSettings(), supabase.from('users').select('id, name, email, role_label').in('role_label', ['Faculty', 'HOD']).order('name')])
  return (
    <>
      <PageHeader title={labels.faculty} description={`Everyone who has signed in. The ${labels.superadmin} adds and removes staff under Members.`} />
      {!data?.length ? <EmptyState title="Nobody has signed in yet">Staff appear here after their first sign-in.</EmptyState> : (
        <Card className="!p-0">
          <ul className="divide-y divide-border-light">
            {data.map((person) => (
              <li key={person.id} className="flex items-center gap-3 px-5 py-3.5">
                <Avatar name={person.name} size={40} />
                <div className="min-w-0 flex-1"><p className="truncate font-bold">{person.name}</p><p className="truncate text-sm text-text-muted">{person.email}</p></div>
                <Badge tone={person.role_label === 'HOD' ? 'brand' : 'neutral'}>{person.role_label === 'HOD' ? labels.hod : labels.faculty}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}
