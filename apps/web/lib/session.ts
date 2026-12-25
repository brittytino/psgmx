import { redirect } from 'next/navigation'
import { isAdmin, isSuperadmin, type RoleFlags } from '@/lib/access'
import { createClient } from '@/lib/supabase/server'

export interface PortalSession {
  id: string
  name: string
  email: string
  regNo: string | null
  roleLabel: string
  roles: RoleFlags
  avatarUrl: string | null
  batchId: string | null
  batchCode: string | null
  isSuperadmin: boolean
  isAdmin: boolean
  /** Admin rights reach every batch, not only the person's own. */
  allBatches: boolean
  permissions: string[]
}

/** The signed-in person, for portal layouts. Sends visitors to the sign-in page. */
export async function getPortalSession(): Promise<PortalSession> {
  const supabase = await createClient()
  const { data: rows } = await supabase.rpc('get_my_profile')
  const me = rows?.[0]
  if (!me) redirect('/login')

  const roles = (me.roles ?? {}) as RoleFlags
  const person = { roleLabel: me.role_label, roles }
  const [{ data: batch }, { data: access }] = await Promise.all([
    me.batch_id
      ? supabase.from('batches').select('batch_code').eq('id', me.batch_id).maybeSingle()
      : Promise.resolve({ data: null }),
    isAdmin(person) ? supabase.rpc('get_my_access') : Promise.resolve({ data: null }),
  ])
  const granted = access as { all_batches?: boolean; permissions?: string[] } | null

  return {
    id: me.id,
    name: me.name,
    email: me.email,
    regNo: me.reg_no,
    roleLabel: me.role_label,
    roles,
    avatarUrl: me.avatar_url,
    batchId: me.batch_id,
    batchCode: batch?.batch_code ?? null,
    isSuperadmin: isSuperadmin(person),
    isAdmin: isAdmin(person),
    allBatches: granted?.all_batches ?? false,
    permissions: granted?.permissions ?? [],
  }
}
