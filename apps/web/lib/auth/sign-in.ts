import { registerNumberFromCollegeEmail } from '@/lib/auth-input'
import { getSettings } from '@/lib/settings/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

/**
 * Is this address on the roster? Every address on a roster row is an alias. A
 * college address that follows the configured template is accepted for its
 * register number and added to the roster on first use.
 */
export async function isOnRoster(email: string): Promise<boolean> {
  const { data: alias, error } = await supabaseAdmin
    .from('whitelist_email_aliases').select('email').eq('email', email).maybeSingle()
  if (error) throw error
  if (alias) return true

  const { identity } = await getSettings()
  const regNo = registerNumberFromCollegeEmail(email, identity)
  if (!regNo) return false
  const { data: entry } = await supabaseAdmin
    .from('whitelist').select('email, college_email').eq('reg_no', regNo).maybeSingle()
  if (!entry || entry.college_email) return false
  const { error: updateError } = await supabaseAdmin
    .from('whitelist').update({ college_email: email }).eq('email', entry.email)
  return !updateError
}

/** Creates the sign-in account if needed and returns a one-time code for it. */
export async function issueCode(email: string): Promise<{ code: string; tokenHash: string }> {
  const created = await supabaseAdmin.auth.admin.createUser({ email, email_confirm: true })
  if (created.error && !/already|registered|exists/i.test(created.error.message)) throw created.error
  const { data, error } = await supabaseAdmin.auth.admin.generateLink({ type: 'magiclink', email })
  if (error || !data.properties?.email_otp) throw error ?? new Error('The auth server did not issue a code.')
  return { code: data.properties.email_otp, tokenHash: data.properties.hashed_token }
}

/** The address a request came from, as reported by the reverse proxy. */
export function clientIp(headers: Headers): string {
  return headers.get('x-real-ip') || headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
}
