import { after, NextRequest, NextResponse } from 'next/server'
import { normalizeEmail } from '@/lib/auth-input'
import { clientIp, isOnRoster, issueCode } from '@/lib/auth/sign-in'
import { EmailNotConfiguredError, isEmailConfigured, sendOtpEmail } from '@/lib/email'
import { checkRateLimit } from '@/lib/limiter'
import { logEvent, requestId } from '@/lib/observability'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function POST(request: NextRequest) {
  const traceId = requestId(request.headers)
  try {
    const body = await request.json().catch(() => null) as { email?: unknown } | null
    const email = normalizeEmail(body?.email)
    if (!email) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })

    const ip = clientIp(request.headers)
    if (!checkRateLimit(`otp:${ip}:${email}`).success || !checkRateLimit(`otp-ip:${ip}`, 60).success) {
      return NextResponse.json({ error: 'Too many attempts. Wait one minute and try again.' }, { status: 429 })
    }

    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString()
    const { count: recentSends, error: rateError } = await supabaseAdmin
      .from('otp_rate_log')
      .select('id', { count: 'exact', head: true })
      .eq('email', email)
      .gte('sent_at', tenMinutesAgo)
    if (rateError) throw rateError
    if ((recentSends ?? 0) >= 5) {
      return NextResponse.json({ error: 'Too many codes requested. Wait ten minutes and try again.' }, { status: 429 })
    }

    // Said to everyone, so it reveals nothing about who is on the roster.
    if (!(await isEmailConfigured())) throw new EmailNotConfiguredError()

    // Counted for unknown addresses too, otherwise the limit above would tell
    // them apart from known ones.
    await supabaseAdmin.from('otp_rate_log').insert({ email })

    // After the response, so its timing does not tell them apart either.
    after(async () => {
      try {
        if (!(await isOnRoster(email))) {
          logEvent('info', 'otp_not_on_roster', { trace_id: traceId })
          return
        }
        const { code } = await issueCode(email)
        await sendOtpEmail(email, code)
        logEvent('info', 'otp_sent', { trace_id: traceId })
      } catch (error) {
        logEvent('error', 'otp_send_failed', {
          trace_id: traceId,
          message: error instanceof Error ? error.message : 'unknown',
        })
      }
    })

    return NextResponse.json({
      success: true,
      message: 'If this address is registered, a six-digit code is on its way.',
    }, { headers: { 'x-request-id': traceId } })
  } catch (error) {
    logEvent('error', 'otp_request_failed', {
      trace_id: traceId,
      message: error instanceof Error ? error.message : 'unknown',
    })
    if (error instanceof EmailNotConfiguredError) {
      return NextResponse.json({ error: 'Email is not set up on this server yet. Ask your placement team.' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Unable to send a code. Please try again.' }, { status: 500 })
  }
}
