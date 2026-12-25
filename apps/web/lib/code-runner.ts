import { getIntegrations } from '@/lib/integrations/server'

/** Languages offered in CodeBox, with their names in Piston. */
const PISTON_NAMES: Record<string, string> = {
  python: 'python', java: 'java', cpp: 'c++', c: 'c', javascript: 'javascript', go: 'go', rust: 'rust', sql: 'sqlite3',
}
export const isRunnable = (language: string) => language in PISTON_NAMES

/** The runner is missing or unreachable, as opposed to a program that fails. */
export class CodeRunnerError extends Error {
  constructor(message: string, readonly configured = true) {
    super(message)
    this.name = 'CodeRunnerError'
  }
}

export interface RunResult {
  stdout: string
  stderr: string
  code: number
  signal: string | null
}

interface RunLimits {
  seconds?: number
  memoryMb?: number
}

/**
 * Runs a program in the configured Piston server. Student code never runs on
 * this server: it would have access to the database key and everyone's data.
 */
export async function runCode(language: string, source: string, stdin: string, { seconds = 3, memoryMb = 256 }: RunLimits = {}): Promise<RunResult> {
  const { piston_api_url: endpoint } = await getIntegrations()
  if (!endpoint) throw new CodeRunnerError('Running code is not set up yet. Ask your placement representative to connect a code runner.', false)
  const name = PISTON_NAMES[language]
  if (!name) throw new CodeRunnerError('This language is not supported.')

  let response: Response
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: name,
        version: '*',
        files: [{ content: source }],
        stdin,
        compile_timeout: 10_000,
        run_timeout: seconds * 1000,
        run_memory_limit: memoryMb * 1024 * 1024,
      }),
      signal: AbortSignal.timeout(seconds * 1000 + 15_000),
      cache: 'no-store',
    })
  } catch (error) {
    console.error('[code-runner]', error)
    throw new CodeRunnerError('The code runner cannot be reached. Please try again later.')
  }
  const answer = await response.json().catch(() => null) as { message?: string; run?: Partial<RunResult>; compile?: Partial<RunResult> } | null
  if (!response.ok || !answer?.run) {
    console.error('[code-runner] HTTP', response.status, answer?.message)
    throw new CodeRunnerError(/runtime is unknown/i.test(answer?.message ?? '')
      ? `The code runner has no ${language} installed.`
      : 'The code runner could not run this. Please try again later.')
  }
  const failedCompile = answer.compile && answer.compile.code !== 0 && answer.compile.code !== undefined
  const step = failedCompile ? answer.compile! : answer.run
  return {
    stdout: failedCompile ? '' : String(step.stdout ?? ''),
    stderr: String(step.stderr ?? '') || (step.signal === 'SIGKILL' ? 'Stopped: time or memory limit reached.' : ''),
    code: step.code ?? 1,
    signal: step.signal ?? null,
  }
}

/** Trailing spaces and line endings do not count when outputs are compared. */
export const normalizeOutput = (output: string) => output.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').trim()
