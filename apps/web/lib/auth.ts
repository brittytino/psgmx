import type { NextRequest } from 'next/server'
import { isAdmin, isSuperadmin, type RoleFlags } from '@/lib/access'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { Database } from '../../../supabase/types/database.types'

export type UserRoles = RoleFlags

export interface SessionUser {
  id: string
  email: string
  roleLabel: string
  roles: UserRoles
  batch_id: string | null
  name: string
  reg_no: string | null
}

type ProfileRow = Pick<
  Database['public']['Tables']['users']['Row'],
  'id' | 'email' | 'role_label' | 'roles' | 'batch_id' | 'name' | 'reg_no'
>

function sessionUser(profile: ProfileRow): SessionUser {
  return {
    id: profile.id,
    email: profile.email,
    roleLabel: profile.role_label,
    roles: (profile.roles ?? {}) as UserRoles,
    batch_id: profile.batch_id,
    name: profile.name,
    reg_no: profile.reg_no,
  }
}

async function profileForAuthId(authUserId: string): Promise<SessionUser | null> {
  const { data: identity } = await supabaseAdmin
    .from('user_auth_identities').select('user_id').eq('auth_user_id', authUserId).maybeSingle()
  const { data: profile } = await supabaseAdmin
    .from('users')
    .select('id, email, role_label, roles, batch_id, name, reg_no')
    .eq('id', identity?.user_id || authUserId)
    .maybeSingle()
  return profile ? sessionUser(profile) : null
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) return null
  const { data: rows } = await supabase.rpc('get_my_profile')
  return rows?.[0] ? sessionUser(rows[0]) : null
}

/** The browser sends a cookie. Scripts can send an access token instead. */
export async function getUserFromRequest(req: NextRequest): Promise<SessionUser | null> {
  const bearer = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!bearer) return getSessionUser()
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(bearer)
  return error || !user ? null : profileForAuthId(user.id)
}

type Caller = NextRequest | SessionUser | null

async function resolve(caller: Caller): Promise<SessionUser | null> {
  return caller && 'headers' in caller ? getUserFromRequest(caller) : caller
}

/** The caller, if their role label (Student, Faculty, HOD, Alumni) is one of these. */
export async function requireRole(caller: Caller, allowed: string | string[]): Promise<SessionUser | null> {
  const user = await resolve(caller)
  const labels = (Array.isArray(allowed) ? allowed : [allowed]).map((role) => role.toLowerCase())
  return user && labels.includes(user.roleLabel.toLowerCase()) ? user : null
}

/** The caller, if they are the Placement Representative. */
export async function requireSuperadmin(caller: Caller): Promise<SessionUser | null> {
  const user = await resolve(caller)
  return user && isSuperadmin(user) ? user : null
}

/** The caller, if they are a superadmin or a coordinator. */
export async function requireAdmin(caller: Caller): Promise<SessionUser | null> {
  const user = await resolve(caller)
  return user && isAdmin(user) ? user : null
}

/** Do they hold this permission, and does their authority cover this batch? */
export async function canManage(user: SessionUser, permission: string, batchId: string | null): Promise<boolean> {
  const [{ data: allowed }, { data: covered }] = await Promise.all([
    supabaseAdmin.rpc('user_has_permission', { p_user_id: user.id, p_key: permission }),
    batchId
      ? supabaseAdmin.rpc('can_manage_batch', { p_user_id: user.id, p_batch_id: batchId })
      : supabaseAdmin.rpc('manages_all_batches', { p_user_id: user.id }),
  ])
  return Boolean(allowed && covered)
}

const hasLabel = (user: SessionUser | null, label: string) => user?.roleLabel.toLowerCase() === label

export const isStudent = (user: SessionUser | null) => hasLabel(user, 'student')
export const isFaculty = (user: SessionUser | null) => hasLabel(user, 'faculty')
export const isHOD = (user: SessionUser | null) => hasLabel(user, 'hod')
export const isAlumni = (user: SessionUser | null) => hasLabel(user, 'alumni')
