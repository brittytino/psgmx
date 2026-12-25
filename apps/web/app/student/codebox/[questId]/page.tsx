'use client'

import { use, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Editor, { loader } from '@monaco-editor/react'
import { ArrowLeft, Play } from 'lucide-react'
import { Button, EmptyState, Loading, Tabs } from '@/components/kit'
import { buttonClass, inputClass } from '@/components/styles'
import { useUI } from '@/components/providers/ui-provider'
import { Markdown } from '@/components/student/Markdown'
import { createClient } from '@/lib/supabase/client'

// Served by this website, so CodeBox also works on networks that block CDNs.
loader.config({ paths: { vs: '/monaco/vs' } })

const EMPTY_STARTER = '# Read from stdin and print the exact required output.\n'
const LANGUAGES: Record<string, string> = { python: 'Python', java: 'Java', c: 'C', cpp: 'C++', javascript: 'JavaScript', go: 'Go', rust: 'Rust', sql: 'SQL' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface Quest {
  id: string
  title: string
  problem_md: string
  allowed_languages: string[]
  starter_code_json: Record<string, string> | null
  sample_cases_json: Array<{ input: string; expected_output: string }> | null
}
interface Result {
  good: boolean
  title: string
  lines?: string[]
  output?: string
  expected?: string
  review?: { quality_score: number; brief_feedback: string; time_complexity: string; space_complexity: string } | null
}
type View = 'problem' | 'code' | 'result'

const post = async (url: string, body: unknown) => {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)
  const data = await response?.json().catch(() => null)
  return { ok: Boolean(response?.ok && data), data, error: (data?.error as string | undefined) ?? 'The server could not be reached. Check your connection and try again.' }
}

const Output = ({ label, text }: { label: string; text: string }) => (
  <div className="min-w-0"><p className="mb-1 text-[13px] font-bold text-text-main">{label}</p><pre className="overflow-x-auto rounded-xl bg-black/[.05] p-3 font-mono text-[13px] leading-5 text-text-main">{text}</pre></div>
)

export default function QuestPage({ params }: { params: Promise<{ questId: string }> }) {
  const { questId } = use(params)
  const supabase = useMemo(() => createClient(), [])
  const { confirm } = useUI()
  const [quest, setQuest] = useState<Quest | null>(null)
  const [loading, setLoading] = useState(true)
  const [language, setLanguage] = useState('python')
  const [code, setCode] = useState(EMPTY_STARTER)
  const [view, setView] = useState<View>('problem')
  const [busy, setBusy] = useState<'run' | 'submit' | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  // Monaco reports its own cancelled requests as errors.
  useEffect(() => {
    const ignore = (event: PromiseRejectionEvent) => {
      if (event.reason?.msg === 'operation is manually canceled' || event.reason?.type === 'cancelation') event.preventDefault()
    }
    window.addEventListener('unhandledrejection', ignore)
    return () => window.removeEventListener('unhandledrejection', ignore)
  }, [])

  useEffect(() => {
    void supabase.from('quests').select('*').eq(UUID.test(questId) ? 'id' : 'slug', questId).maybeSingle().then(({ data }) => {
      if (data) {
        const loaded = data as unknown as Quest
        const first = loaded.allowed_languages.includes('python') ? 'python' : loaded.allowed_languages[0] ?? 'python'
        setQuest(loaded)
        setLanguage(first)
        setCode(loaded.starter_code_json?.[first] || (first === 'python' ? EMPTY_STARTER : ''))
      }
      setLoading(false)
    })
  }, [supabase, questId])

  if (loading) return <Loading />
  if (!quest) return <EmptyState title="This problem is not available" action={<Link href="/student/codebox" className={buttonClass()}>All problems</Link>}>It may have been removed, or it is for another batch.</EmptyState>

  const samples = quest.sample_cases_json ?? []

  async function changeLanguage(next: string) {
    // Their own code would be lost without asking.
    const starter = quest?.starter_code_json?.[language] || ''
    if (code.trim() && code !== starter && code !== EMPTY_STARTER
      && !await confirm({ title: 'Change the language?', message: 'This clears the code you wrote.', confirmLabel: 'Change and clear', variant: 'danger' })) return
    setLanguage(next)
    setCode(quest?.starter_code_json?.[next] || '')
  }

  async function run() {
    const sample = samples[0]
    setView('result')
    if (!sample) return setResult({ good: false, title: 'This problem has no example to run. You can still submit.' })
    setBusy('run')
    const { ok, data, error } = await post('/api/codebox/run', { code, language, stdin: sample.input })
    if (!ok) setResult({ good: false, title: error })
    else {
      const output = data.stdout?.trim() || ''
      const problems = data.stderr?.trim() || ''
      const expected = String(sample.expected_output || '').trim()
      const good = output === expected && data.code === 0
      setResult({
        good,
        title: good ? 'The first example is right. Submit to check all tests.' : data.code !== 0 ? 'Your code stopped with an error.' : 'The output is not right yet.',
        output: [output || (problems ? '' : '(nothing was printed)'), problems].filter(Boolean).join('\n\n'),
        expected: good ? undefined : expected,
      })
    }
    setBusy(null)
  }

  async function submit() {
    if (!quest) return
    setView('result')
    setBusy('submit')
    const { ok, data, error } = await post('/api/codebox/submit', { questId: quest.id, code, language })
    if (!ok) setResult({ good: false, title: error })
    else {
      const good = Boolean(data.is_verified_complete)
      setResult({
        good,
        title: good ? 'Solved! All checks passed.' : data.verdict === 'failed_ai_quality' ? 'Your answer is right, but the code can be better.' : 'Some tests did not pass.',
        lines: [
          `${data.test_results?.passed_count ?? 0} of ${data.test_results?.total_count ?? 0} tests passed.`,
          ...(!good && typeof data.attempts_left === 'number' ? [`You can submit ${data.attempts_left} more ${data.attempts_left === 1 ? 'time' : 'times'}.`] : []),
        ],
        review: data.ai_evaluation,
      })
    }
    setBusy(null)
  }

  const panel = (name: View) => (view === name ? 'flex' : 'hidden')
  return (
    // As tall as the space between the header and the bar at the bottom.
    <div className="flex min-h-[28rem] flex-col gap-3 h-[calc(100dvh-157px-env(safe-area-inset-bottom))] sm:h-[calc(100dvh-173px)] lg:h-[calc(100dvh-8rem)] lg:min-h-[38rem]">
      <header className="flex items-center gap-2">
        <Link href="/student/codebox" aria-label="All problems" className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-text-main hover:bg-black/5"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="min-w-0 flex-1 truncate text-xl sm:text-2xl">{quest.title}</h1>
        <select aria-label="Language" value={language} disabled={busy !== null} onChange={(event) => void changeLanguage(event.target.value)} className={`${inputClass} h-11 !w-auto max-w-32 shrink-0 font-semibold`}>
          {quest.allowed_languages.map((name) => <option key={name} value={name}>{LANGUAGES[name] ?? name}</option>)}
        </select>
      </header>
      <div className="lg:hidden"><Tabs tabs={[{ id: 'problem', label: 'Problem' }, { id: 'code', label: 'Code' }, { id: 'result', label: 'Result' }]} value={view} onChange={setView} /></div>

      <div className="flex min-h-0 flex-1 gap-4">
        <section aria-label="Problem" className={`${panel('problem')} custom-scrollbar min-w-0 flex-1 flex-col gap-6 overflow-y-auto rounded-2xl border border-border-light bg-white p-5 lg:flex lg:max-w-[42%]`}>
          <Markdown>{quest.problem_md}</Markdown>
          {samples.map((sample, index) => (
            <div key={index}>
              <h2 className="mb-2 text-base">{samples.length > 1 ? `Example ${index + 1}` : 'Example'}</h2>
              <div className="grid grid-cols-2 gap-3"><Output label="Input" text={sample.input} /><Output label="Output" text={sample.expected_output} /></div>
            </div>
          ))}
        </section>

        <div className={`${view === 'problem' ? 'hidden' : 'flex'} min-w-0 flex-1 flex-col gap-4 lg:flex`}>
          <section aria-label="Code" className={`${panel('code')} min-h-0 flex-1 overflow-hidden rounded-2xl bg-stone-900 lg:flex`}>
            <Editor
              height="100%"
              language={language === 'c' || language === 'cpp' ? 'cpp' : language}
              theme="vs-dark"
              value={code}
              onChange={(value) => setCode(value || '')}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
                scrollBeyondLastLine: false,
                padding: { top: 16 },
                lineNumbersMinChars: 3,
                renderLineHighlight: 'all',
              }}
            />
          </section>
          <section aria-label="Result" aria-live="polite" className={`${panel('result')} custom-scrollbar flex-1 flex-col gap-3 overflow-y-auto rounded-2xl border border-border-light bg-white p-4 text-sm text-text-muted lg:flex lg:h-44 lg:flex-none`}>
            {busy ? <p className="animate-pulse font-semibold">{busy === 'run' ? 'Running the first example…' : 'Checking all tests. This can take a minute…'}</p>
              : !result ? <p>Press Run to try the first example, or Submit to check all tests.</p>
                : (
                  <>
                    <p className={`text-[15px] font-bold ${result.good ? 'text-emerald-800' : 'text-red-700'}`}>{result.title}</p>
                    {result.lines?.map((line) => <p key={line}>{line}</p>)}
                    {result.output !== undefined && <Output label="Your output" text={result.output} />}
                    {result.expected !== undefined && <Output label="Right output" text={result.expected} />}
                    {result.review && (
                      <div className="space-y-1 border-t border-border-light pt-3 text-text-main">
                        <p className="font-bold">AI review: {result.review.quality_score} out of 10</p>
                        <p className="leading-6">{result.review.brief_feedback}</p>
                        <p className="text-text-muted">Time {result.review.time_complexity} · Memory {result.review.space_complexity}</p>
                      </div>
                    )}
                  </>
                )}
          </section>
        </div>
      </div>

      <div className="flex shrink-0 gap-3 lg:justify-end">
        <Button variant="secondary" busy={busy === 'run'} disabled={busy !== null} onClick={() => void run()} className="flex-1 lg:flex-none">{busy !== 'run' && <Play className="h-4 w-4" />} Run</Button>
        <Button busy={busy === 'submit'} disabled={busy !== null} onClick={() => void submit()} className="flex-1 lg:flex-none">Submit</Button>
      </div>
    </div>
  )
}
