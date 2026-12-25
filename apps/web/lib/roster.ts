import { randomUUID } from 'node:crypto'
import { isStaff, isSuperadmin } from '@/lib/access'
import { canManage, type SessionUser } from '@/lib/auth'
import { collegeEmailForRegisterNumber, normalizeEmail, normalizeRegisterNumber, normalizeRosterStudent, type IdentityRules } from '@/lib/auth-input'
import { supabaseAdmin } from '@/lib/supabase/admin'

export type RosterRole = 'Student' | 'Alumni' | 'Faculty' | 'HOD'
export const ROSTER_ROLES: RosterRole[] = ['Student', 'Alumni', 'Faculty', 'HOD']
const isStaffRole = (role: string) => role === 'Faculty' || role === 'HOD'

/** The reason a request is refused, safe to show. */
export class RosterError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message)
  }
}

/** Members belong to a batch the caller manages. Staff accounts are for superadmins only. */
async function assertMayManage(actor: SessionUser, role: string, batchId: string | null) {
  if (isSuperadmin(actor)) return
  if (isStaffRole(role)) throw new RosterError('Only a superadmin can add or change staff.', 403)
  if (isStaff(actor) && batchId) return
  if (await canManage(actor, 'manage_members', batchId)) return
  throw new RosterError('You can only manage members of your own batch.', 403)
}

const placeholderEmail = () => `pending-${randomUUID()}@roster.invalid`
export const isPlaceholderEmail = (email: string) => email.endsWith('@roster.invalid')

export interface ImportResult {
  reg_no: string
  status: 'added' | 'updated' | 'failed'
  can_sign_in?: boolean
  error?: string
}

/** Adds people to a batch's roster, or updates those already on it. */
export async function importRoster(actor: SessionUser, batchId: string, rows: unknown[], rules: IdentityRules): Promise<ImportResult[]> {
  await assertMayManage(actor, 'Student', batchId)
  const { data: batch } = await supabaseAdmin.from('batches').select('id').eq('id', batchId).maybeSingle()
  if (!batch) throw new RosterError('This batch does not exist.', 404)

  const results: ImportResult[] = []
  for (const raw of rows) {
    const student = normalizeRosterStudent(raw, rules)
    if (!student) {
      const given = (raw as { reg_no?: unknown; register_number?: unknown } | null)
      results.push({ reg_no: String(given?.reg_no ?? given?.register_number ?? '').slice(0, 40) || '—', status: 'failed', error: 'A name and a valid register number are required.' })
      continue
    }
    const { data: existing } = await supabaseAdmin
      .from('whitelist')
      .select('email, personal_email, college_email, batch, batch_id, gender, leetcode_username, role_label, roles')
      .eq('reg_no', student.reg_no)
      .maybeSingle()
    try {
      if (existing) await assertMayManage(actor, existing.role_label, existing.batch_id)
      const personal = student.personal_email ?? existing?.personal_email ?? null
      const college = student.college_email ?? existing?.college_email ?? collegeEmailForRegisterNumber(student.reg_no, rules)
      await assertAddressesFree([personal, college, ...(student.alternate_personal_emails ?? [])], existing?.email ?? null)

      const keepKey = existing && !isPlaceholderEmail(existing.email)
      const row = {
        email: keepKey ? existing.email : personal ?? college ?? existing?.email ?? placeholderEmail(),
        personal_email: personal,
        college_email: college,
        name: student.name,
        reg_no: student.reg_no,
        batch_id: batchId,
        batch: student.section ?? existing?.batch ?? '',
        gender: student.gender ?? existing?.gender ?? null,
        leetcode_username: student.leetcode_username ?? existing?.leetcode_username ?? null,
      }
      const { error } = existing
        ? await supabaseAdmin.from('whitelist').update(row).eq('email', existing.email)
        : await supabaseAdmin.from('whitelist').insert({ ...row, role_label: 'Student' })
      if (error) throw new RosterError(error.message)

      if (student.alternate_personal_emails?.length) {
        const { error: aliasError } = await supabaseAdmin.from('whitelist_email_aliases').upsert(
          student.alternate_personal_emails.map((email) => ({ email, whitelist_email: row.email, email_type: 'personal' })),
          { onConflict: 'email' },
        )
        if (aliasError) throw new RosterError(aliasError.message)
      }
      if (existing) await syncProfile(student.reg_no, row)
      results.push({ reg_no: student.reg_no, status: existing ? 'updated' : 'added', can_sign_in: Boolean(personal ?? college) })
    } catch (error) {
      if (!(error instanceof RosterError)) throw error
      results.push({ reg_no: student.reg_no, status: 'failed', error: error.message })
    }
  }

  const count = (status: ImportResult['status']) => results.filter((result) => result.status === status).length
  await audit(actor, 'ROSTER_IMPORTED', batchId, { added: count('added'), updated: count('updated'), failed: count('failed') })
  return results
}

export interface MemberInput {
  /** Identifies an existing roster row; empty when adding someone. */
  key?: string
  name?: unknown
  reg_no?: unknown
  personal_email?: unknown
  college_email?: unknown
  section?: unknown
  role_label?: unknown
  batch_id?: unknown
}

/** Adds one person, or changes every editable field of an existing one. */
export async function saveMember(actor: SessionUser, input: MemberInput, rules: IdentityRules): Promise<void> {
  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 120) : ''
  const role = ROSTER_ROLES.find((known) => known === input.role_label) ?? 'Student'
  const batchId = typeof input.batch_id === 'string' && input.batch_id ? input.batch_id : null
  const optional = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null)
  const personal = optional(input.personal_email) && normalizeEmail(input.personal_email)
  const college = optional(input.college_email) && normalizeEmail(input.college_email)
  const regNo = optional(input.reg_no) && normalizeRegisterNumber(input.reg_no, isStaffRole(role) ? undefined : rules)

  if (!name) throw new RosterError('Enter a name.')
  if (optional(input.personal_email) && !personal) throw new RosterError('The personal email address is not valid.')
  if (optional(input.college_email) && !college) throw new RosterError('The college email address is not valid.')
  if (optional(input.reg_no) && !regNo) throw new RosterError('The register number is not valid.')
  if (isStaffRole(role)) {
    if (!personal && !college) throw new RosterError('Staff need an email address to sign in.')
  } else {
    if (!regNo) throw new RosterError('Enter a register number.')
    if (!batchId) throw new RosterError('Choose a batch.')
  }
  await assertMayManage(actor, role, batchId)

  const existing = input.key ? await findRow(input.key) : null
  if (existing) await assertMayEdit(actor, existing)
  await assertAddressesFree([personal, college], existing?.email ?? null)

  // The key is also a sign-in address, so it must not keep a replaced one alive.
  const stillCurrent = existing && (isPlaceholderEmail(existing.email)
    ? !personal && !college
    : [personal, college].includes(existing.email))
  const row = {
    email: stillCurrent ? existing.email : personal ?? college ?? placeholderEmail(),
    name,
    reg_no: regNo,
    personal_email: personal,
    college_email: college,
    batch: typeof input.section === 'string' ? input.section.trim().slice(0, 40) : '',
    batch_id: isStaffRole(role) ? null : batchId,
    role_label: role,
  }
  const { error } = existing
    ? await supabaseAdmin.from('whitelist').update(row).eq('email', existing.email)
    : await supabaseAdmin.from('whitelist').insert(row)
  if (error) {
    throw new RosterError(error.code === '23505' ? 'Someone with this register number or email address is already on the roster.' : error.message)
  }
  if (existing) await syncProfile(existing.reg_no, row, existing.email)
  await audit(actor, existing ? 'MEMBER_UPDATED' : 'MEMBER_ADDED', row.batch_id, { reg_no: regNo, role })
}

/** Takes someone off the roster, which signs them out. With `erase`, their account and data go too. */
export async function removeMember(actor: SessionUser, key: string, erase: boolean): Promise<void> {
  const existing = await findRow(key)
  if (!existing) throw new RosterError('This person is not on the roster.', 404)
  await assertMayEdit(actor, existing)
  if (erase && !isSuperadmin(actor)) throw new RosterError('Only a superadmin can delete an account and its data.', 403)

  const profile = await findProfile(existing.reg_no, existing.email)
  if (profile?.id === actor.id) throw new RosterError('You cannot remove yourself.')

  const { data: identities } = profile
    ? await supabaseAdmin.from('user_auth_identities').select('auth_user_id').eq('user_id', profile.id)
    : { data: null }
  if (erase && profile) {
    const { error } = await supabaseAdmin.from('users').delete().eq('id', profile.id)
    if (error) throw new RosterError(error.message)
  }
  const { error } = await supabaseAdmin.from('whitelist').delete().eq('email', existing.email)
  if (error) throw new RosterError(error.message)
  if (erase) {
    const accounts = new Set([...(identities ?? []).map((row) => row.auth_user_id), ...(profile ? [profile.id] : [])])
    for (const id of accounts) await supabaseAdmin.auth.admin.deleteUser(id)
  }
  await audit(actor, erase ? 'MEMBER_ERASED' : 'MEMBER_REMOVED', existing.batch_id, erase ? {} : { reg_no: existing.reg_no })
}

type RosterRow = { email: string; reg_no: string | null; batch_id: string | null; role_label: string }

async function findRow(key: string): Promise<RosterRow | null> {
  const { data } = await supabaseAdmin.from('whitelist').select('email, reg_no, batch_id, role_label').eq('email', key).maybeSingle()
  return data
}

async function findProfile(regNo: string | null, email: string) {
  if (regNo) {
    const { data } = await supabaseAdmin.from('users').select('id, batch_id').eq('reg_no', regNo).maybeSingle()
    if (data) return data
  }
  const { data: identity } = await supabaseAdmin.from('user_auth_identities').select('user_id').eq('email', email).maybeSingle()
  if (!identity) return null
  const { data } = await supabaseAdmin.from('users').select('id, batch_id').eq('id', identity.user_id).maybeSingle()
  return data
}

/** Admins may not edit people who hold a role themselves; that would hand them the account. */
async function assertMayEdit(actor: SessionUser, row: RosterRow) {
  await assertMayManage(actor, row.role_label, row.batch_id)
  if (isSuperadmin(actor)) return
  const { data: privileged, error } = await supabaseAdmin.rpc('roster_row_is_privileged', { p_reg_no: row.reg_no ?? '', p_email: row.email })
  if (error || privileged) throw new RosterError('Only a superadmin can change someone who holds a role.', 403)
}

async function assertAddressesFree(addresses: Array<string | null | undefined>, ownKey: string | null) {
  const wanted = [...new Set(addresses.filter((address): address is string => Boolean(address)))]
  if (!wanted.length) return
  const { data } = await supabaseAdmin.from('whitelist_email_aliases').select('email, whitelist_email').in('email', wanted)
  const taken = data?.find((alias) => alias.whitelist_email !== ownKey)
  if (taken) throw new RosterError(`${taken.email} already belongs to someone else on the roster.`)
}

/** Someone who has signed in has a profile, which must follow the roster. */
async function syncProfile(regNo: string | null, row: {
  email: string; name: string; reg_no: string | null; personal_email: string | null; college_email: string | null
  batch: string; batch_id: string | null; role_label?: string
}, email = row.email) {
  const profile = await findProfile(regNo, email)
  if (!profile) return
  const { error } = await supabaseAdmin.from('users').update({
    name: row.name,
    ...(row.reg_no ? { reg_no: row.reg_no } : {}),
    ...(isPlaceholderEmail(row.email) ? {} : { email: row.email }),
    personal_email: row.personal_email,
    college_email: row.college_email,
    batch: row.batch,
    batch_id: row.batch_id,
    ...(row.role_label ? { role_label: row.role_label } : {}),
    // Squads belong to a batch.
    ...(profile.batch_id !== row.batch_id ? { team_uuid: null, team_id: null } : {}),
    updated_at: new Date().toISOString(),
  }).eq('id', profile.id)
  if (error) throw new RosterError(`The roster was saved, but the profile was not: ${error.message}`)
}

async function audit(actor: SessionUser, action: string, batchId: string | null, metadata: Record<string, string | number | null>) {
  await supabaseAdmin.from('audit_logs').insert({ actor_id: actor.id, action, entity_type: 'whitelist', batch_id: batchId, metadata })
}
