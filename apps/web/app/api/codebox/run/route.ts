import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/auth'
import { CodeRunnerError, isRunnable, runCode } from '@/lib/code-runner'
import { checkRateLimit } from '@/lib/limiter'

export const maxDuration = 60

const MAX_CODE_BYTES = 50_000
const MAX_STDIN_BYTES = 8_000

export async function POST(request: NextRequest) {
  const user = await getUserFromRequest(request)
  if (!user) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 })
  if (!checkRateLimit(`codebox-run:${user.id}`, 20).success) {
    return NextResponse.json({ error: 'Please wait a moment before running more code.' }, { status: 429 })
  }

  const body = await request.json().catch(() => null) as { code?: unknown; language?: unknown; stdin?: unknown } | null
  const code = typeof body?.code === 'string' ? body.code : ''
  const language = typeof body?.language === 'string' ? body.language.toLowerCase() : ''
  const stdin = typeof body?.stdin === 'string' ? body.stdin : ''
  if (!code.trim() || !isRunnable(language)) return NextResponse.json({ error: 'Choose a language and enter some code.' }, { status: 400 })
  if (Buffer.byteLength(code) > MAX_CODE_BYTES || Buffer.byteLength(stdin) > MAX_STDIN_BYTES) {
    return NextResponse.json({ error: 'The code or input is too long.' }, { status: 413 })
  }

  try {
    return NextResponse.json(await runCode(language, code, stdin))
  } catch (error) {
    if (error instanceof CodeRunnerError) return NextResponse.json({ error: error.message }, { status: 503 })
    throw error
  }
}
