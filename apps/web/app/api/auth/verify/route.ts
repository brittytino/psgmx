import { NextRequest, NextResponse } from 'next/server'
import { dashboardPath, type RoleFlags } from '@/lib/access'
import { normalizeEmail } from '@/lib/auth-input'
import { createSessionClient, type CookieToSet } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

const LOCK_MS = 15 * 60 * 1000
const MAX_FAILURES = 5

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null) as { email?: unknown; token?: unknown } | null
  const email = normalizeEmail(body?.email)
  const token = typeof body?.token === 'string' ? body.token.trim() : ''
  if (!email || !/^\d{6}$/.test(token)) {
    return NextResponse.json({ error: 'Enter the email and six-digit code.' }, { status: 400 })
  }

  const now = Date.now()
  const { data: attempts, error: readError } = await supabaseAdmin
    .from('otp_verification_attempts')
    .select('failed_count, last_failed_at, locked_until')
    .eq('email', email)
    .maybeSingle()
  if (readError) {
    console.error('[POST /api/auth/verify] could not read the lockout state:', readError.message)
    return NextResponse.json({ error: 'Verification is temporarily unavailable.' }, { status: 503 })
  }
  const lockedUntil = attempts?.locked_until ? new Date(attempts.locked_until).getTime() : 0
  if (lockedUntil > now) {
    return NextResponse.json({
      error: 'Too many wrong codes. Try again in 15 minutes.',
      lockedUntil: new Date(lockedUntil).toISOString(),
    }, { status: 429 })
  }

  const cookies: CookieToSet[] = []
  const supabase = createSessionClient({
    getAll: () => request.cookies.getAll(),
    setAll: (incoming) => cookies.push(...incoming),
  })
  const { data: verified, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' })

  if (error || !verified.user) {
    const lastFailure = attempts?.last_failed_at ? new Date(attempts.last_failed_at).getTime() : 0
    const failedCount = (now - lastFailure < LOCK_MS ? attempts?.failed_count ?? 0 : 0) + 1
    const lock = failedCount >= MAX_FAILURES ? new Date(now + LOCK_MS).toISOString() : null
    const { error: writeError } = await supabaseAdmin.from('otp_verification_attempts').upsert({
      email,
      failed_count: failedCount,
      last_failed_at: new Date(now).toISOString(),
      locked_until: lock,
      updated_at: new Date(now).toISOString(),
    })
    if (writeError) console.error('[POST /api/auth/verify] could not record a failure:', writeError.message)
    return NextResponse.json({
      error: lock ? 'Too many wrong codes. Sign-in is locked for 15 minutes.' : 'This code is wrong or has expired. Request a new one and try again.',
      ...(lock ? { lockedUntil: lock } : {}),
    }, { status: lock ? 429 : 401 })
  }

  await supabaseAdmin.from('otp_verification_attempts').delete().eq('email', email)

  const { data: rows, error: profileError } = await supabase.rpc('get_my_profile')
  const profile = rows?.[0]
  if (profileError || !profile) {
    await supabase.auth.signOut()
    return NextResponse.json({ error: 'This address is not on the roster. Ask your placement team to add it.' }, { status: 403 })
  }

  const clientName = request.headers.get('x-client') || request.headers.get('x-psgmx-client') // the second is sent by older mobile releases
  const response = NextResponse.json({
    success: true,
    redirect: dashboardPath(profile.role_label, profile.roles as RoleFlags),
    user: { id: profile.id, email, role: profile.role_label, full_name: profile.name },
    ...(clientName === 'mobile' && verified.session ? {
      session: { access_token: verified.session.access_token, refresh_token: verified.session.refresh_token },
    } : {}),
  })
  cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
  return response
}
