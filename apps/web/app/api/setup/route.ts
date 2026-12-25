import { createHash, timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { clientIp, issueCode } from '@/lib/auth/sign-in'
import { normalizeEmail, normalizeRegisterNumber } from '@/lib/auth-input'
import { sendEmail } from '@/lib/email'
import { canStoreSecrets } from '@/lib/integrations/crypto'
import { saveIntegrations } from '@/lib/integrations/server'
import { checkRateLimit } from '@/lib/limiter'
import { clearSettingsCache } from '@/lib/settings/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { createSessionClient, type CookieToSet } from '@/lib/supabase/server'

const digest = (value: string) => createHash('sha256').update(value).digest()
const refuse = (error: string, status = 400) => NextResponse.json({ error }, { status })

/** First-run setup: creates the first superadmin and signs them in. Works only while there is none. */
export async function POST(request: NextRequest) {
  if (!checkRateLimit(`setup:${clientIp(request.headers)}`, 10).success) return refuse('Too many attempts. Wait one minute.', 429)
  const { data: done, error: stateError } = await supabaseAdmin.rpc('superadmin_exists')
  if (stateError) return refuse('The database cannot be reached.', 503)
  if (done) return refuse('This installation is already set up.', 409)

  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const field = (key: string) => (typeof body?.[key] === 'string' ? (body[key] as string).trim().slice(0, 500) : '')
  const expected = process.env.SETUP_TOKEN?.trim()
  if (!expected || !timingSafeEqual(digest(field('token')), digest(expected))) return refuse('The setup token is wrong.', 403)

  const email = normalizeEmail(field('email'))
  const regNo = normalizeRegisterNumber(field('reg_no'))
  const [start, end] = [Number(field('start_year')), Number(field('end_year'))]
  if (!field('institution') || !field('app_name') || !field('name') || !field('batch_code')) return refuse('Fill in all required fields.')
  if (!email) return refuse('The email address is not valid.')
  if (!regNo) return refuse('The register number is not valid.')
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 2000 || end <= start || end > start + 10) return refuse('The graduation year must be after the first year.')
  try {
    new Intl.DateTimeFormat('en', { timeZone: field('timezone') })
  } catch {
    return refuse('The time zone is not valid. Use a name like Asia/Kolkata.')
  }

  // Every step can be repeated, so a failed setup can simply be sent again.
  const { data: batch, error: batchError } = await supabaseAdmin.from('batches')
    .upsert({ batch_code: field('batch_code'), start_year: start, end_year: end, status: 'pending_onboarding' }, { onConflict: 'batch_code' }).select('id').single()
  if (batchError) return refuse(`The batch could not be created: ${batchError.message}`, 500)
  const { error: grantError } = await supabaseAdmin.rpc('grant_superadmin_by_email', { p_email: email, p_name: field('name') })
  if (grantError) return refuse(grantError.message, 500)
  const { data: alias } = await supabaseAdmin.from('whitelist_email_aliases').select('whitelist_email').eq('email', email).single()
  const { error: rosterError } = await supabaseAdmin.from('whitelist').update({ name: field('name'), reg_no: regNo, batch_id: batch.id }).eq('email', alias?.whitelist_email ?? email)
  if (rosterError) return refuse(rosterError.code === '23505' ? 'This register number already belongs to someone else.' : rosterError.message)

  const cookies: CookieToSet[] = []
  const session = createSessionClient({ getAll: () => [], setAll: (incoming) => cookies.push(...incoming) })
  const { code } = await issueCode(email)
  const { error: signInError } = await session.auth.verifyOtp({ email, token: code, type: 'email' })
  if (signInError) return refuse(`You could not be signed in: ${signInError.message}`, 500)
  const { data: rows, error: profileError } = await session.rpc('get_my_profile')
  const profile = rows?.[0]
  if (!profile) return refuse(`Your account could not be created: ${profileError?.message ?? 'unknown reason'}`, 500)

  await supabaseAdmin.from('users').update({ onboarding_complete: true }).eq('id', profile.id)

  const warnings: string[] = []
  const sections = {
    branding: { app_name: field('app_name'), short_name: field('app_name').length <= 12 ? field('app_name') : '' },
    institution: { name: field('institution'), department: field('department'), timezone: field('timezone') },
  }
  for (const [section, values] of Object.entries(sections)) {
    const { error } = await session.rpc('update_org_settings', { p_section: section, p_values: values })
    if (error) warnings.push(`Settings, ${section}: ${error.message}`)
  }
  clearSettingsCache()

  if (field('smtp_host') && canStoreSecrets()) {
    try {
      await saveIntegrations(Object.fromEntries(['smtp_host', 'smtp_port', 'smtp_user', 'smtp_password', 'email_from'].map((key) => [key, field(key)])), profile.id)
      await sendEmail({ to: email, subject: `${field('app_name')} is ready`, html: '<p>Setup is complete and email works.</p>', text: 'Setup is complete and email works.' })
    } catch (error) {
      warnings.push(`The test email was not sent: ${error instanceof Error ? error.message : 'unknown reason'}. Fix this under Integrations before you sign out.`)
    }
  }

  const response = NextResponse.json({ success: true, warnings })
  cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
  return response
}
