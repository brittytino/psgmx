import { NextRequest, NextResponse } from 'next/server'
import { AIUnavailableError, askAI } from '@/lib/ai'
import { requireSuperadmin } from '@/lib/auth'
import { CodeRunnerError, normalizeOutput, runCode } from '@/lib/code-runner'
import { EmailNotConfiguredError, sendEmail } from '@/lib/email'
import { canStoreSecrets } from '@/lib/integrations/crypto'
import { INTEGRATION_FIELDS } from '@/lib/integrations/fields'
import { describeIntegrations, saveIntegrations } from '@/lib/integrations/server'
import { getSettings } from '@/lib/settings/server'

const forbidden = () => NextResponse.json({ error: 'Only a superadmin can manage integrations.' }, { status: 403 })

export async function GET(request: NextRequest) {
  if (!(await requireSuperadmin(request))) return forbidden()
  return NextResponse.json({ fields: await describeIntegrations(), can_store: canStoreSecrets() }, { headers: { 'Cache-Control': 'no-store' } })
}

function validate(changes: Record<string, unknown>): Record<string, string> | string {
  const clean: Record<string, string> = {}
  for (const field of INTEGRATION_FIELDS) {
    const value = changes[field.key]
    if (value === undefined) continue
    if (typeof value !== 'string' || value.length > 2000) return `${field.label} is not valid.`
    const text = value.trim()
    if (text && field.key.endsWith('_url') && !/^https?:\/\/[^\s]+$/.test(text)) return `${field.label} must start with http:// or https://.`
    if (text && field.key === 'smtp_port' && !(Number(text) >= 1 && Number(text) <= 65535)) return 'The port must be a number, usually 587 or 465.'
    clean[field.key] = text
  }
  return clean
}

export async function PUT(request: NextRequest) {
  const user = await requireSuperadmin(request)
  if (!user) return forbidden()
  if (!canStoreSecrets()) return NextResponse.json({ error: 'Set APP_ENCRYPTION_KEY on the server first.' }, { status: 409 })
  const body = await request.json().catch(() => null) as { changes?: Record<string, unknown> } | null
  if (!body?.changes || typeof body.changes !== 'object') return NextResponse.json({ error: 'The request was not valid.' }, { status: 400 })
  const changes = validate(body.changes)
  if (typeof changes === 'string') return NextResponse.json({ error: changes }, { status: 400 })
  await saveIntegrations(changes, user.id)
  return NextResponse.json({ fields: await describeIntegrations() })
}

/** Tries a service with its saved settings. */
export async function POST(request: NextRequest) {
  const user = await requireSuperadmin(request)
  if (!user) return forbidden()
  const body = await request.json().catch(() => null) as { test?: unknown } | null
  try {
    switch (body?.test) {
      case 'email': {
        const { branding } = await getSettings()
        await sendEmail({ to: user.email, subject: `Test from ${branding.app_name}`, html: '<p>Email works. Sign-in codes will arrive like this message.</p>', text: 'Email works. Sign-in codes will arrive like this message.' })
        return NextResponse.json({ message: `Sent to ${user.email}. Check that it arrives, also in the spam folder.` })
      }
      case 'ai': {
        const answer = await askAI('Reply with the single word: ready', { maxTokens: 200, timeoutMs: 30_000 })
        return NextResponse.json({ message: `${answer.model} answered: ${answer.text.slice(0, 80)}` })
      }
      case 'code_runner': {
        const result = await runCode('python', 'print(sum(map(int, input().split())))', '20 22')
        if (normalizeOutput(result.stdout) !== '42') throw new CodeRunnerError(`The test program gave an unexpected result: ${(result.stderr || result.stdout).slice(0, 200)}`)
        return NextResponse.json({ message: 'The test program ran correctly.' })
      }
      default:
        return NextResponse.json({ error: 'This service has no test.' }, { status: 400 })
    }
  } catch (error) {
    // Shown to a superadmin only, who needs the reason to fix it.
    const known = error instanceof EmailNotConfiguredError || error instanceof AIUnavailableError || error instanceof CodeRunnerError
    if (!known) console.error('[/api/admin/integrations]', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'The test failed.' }, { status: 502 })
  }
}
