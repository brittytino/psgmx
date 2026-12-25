'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Loading, Mascot, Notice, PageHeader, Stat, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { topicName } from '@/components/student/Question'
import { formatDate } from '@/lib/dates'

interface Prompt { id: string; prompt_text: string; category: string; difficulty: string; evaluation_focus: string[] }
interface Scores { clarity_score: number; structure_score: number; filler_word_count: number | null; brief_feedback: string; suggested_improvement: string }
interface Attempt { id: string; prompt_text: string; duration_seconds: number; ai_scores_json: Scores | null; faculty_score: number | null; faculty_notes: string | null; created_at: string }
interface Result { scores: Scores | null; model_used?: string; message?: string; transcript?: string | null }

const MAX_SECONDS = 120
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export default function SpeakingPage() {
  const { notice, failure, clear } = useNotice()
  const [prompts, setPrompts] = useState<Prompt[] | null>(null)
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [automatic, setAutomatic] = useState(false)
  const [kind, setKind] = useState('')
  const [index, setIndex] = useState(0)
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [audio, setAudio] = useState<{ blob: Blob; url: string } | null>(null)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)

  const load = useCallback(async () => {
    const response = await fetch('/api/communication/evaluate').catch(() => null)
    const data = await response?.json().catch(() => null)
    if (!response?.ok) failure(data?.error ?? 'The questions could not be loaded. Check your connection and open this page again.')
    setPrompts(data?.prompts ?? [])
    setAttempts(data?.attempts ?? [])
    setAutomatic(Boolean(data?.automatic_scores))
  }, [failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  const stop = useCallback(() => {
    if (recorder.current?.state === 'recording') recorder.current.stop()
    setRecording(false)
  }, [])
  // Leaving the page switches the microphone off.
  useEffect(() => () => { if (recorder.current?.state === 'recording') recorder.current.stop() }, [])
  useEffect(() => {
    if (!recording) return
    const started = Date.now()
    const timer = setInterval(() => {
      const passed = Math.min(MAX_SECONDS, Math.round((Date.now() - started) / 1000))
      setSeconds(passed)
      if (passed >= MAX_SECONDS) stop()
    }, 500)
    return () => clearInterval(timer)
  }, [recording, stop])

  async function start() {
    clear()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const media = new MediaRecorder(stream)
      const chunks: Blob[] = []
      media.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data) }
      media.onstop = () => {
        const blob = new Blob(chunks, { type: media.mimeType || 'audio/webm' })
        setAudio({ blob, url: URL.createObjectURL(blob) })
        stream.getTracks().forEach((track) => track.stop())
      }
      recorder.current = media
      media.start()
      setSeconds(0)
      setRecording(true)
    } catch {
      failure('The microphone could not be used. Allow it in your browser and try again.')
    }
  }

  function reset() {
    if (audio) URL.revokeObjectURL(audio.url)
    setAudio(null)
    setSeconds(0)
    setResult(null)
  }

  if (!prompts) return <Loading />
  const kinds = [...new Set(prompts.map((prompt) => prompt.category))]
  const choices = prompts.filter((prompt) => !kind || prompt.category === kind)
  const prompt = choices[index % Math.max(1, choices.length)]

  async function send() {
    if (!audio || !prompt) return
    setSending(true)
    clear()
    const form = new FormData()
    form.append('audio', audio.blob, 'recording.webm')
    form.append('prompt_id', prompt.id)
    form.append('duration_seconds', String(seconds))
    const response = await fetch('/api/communication/evaluate', { method: 'POST', body: form }).catch(() => null)
    const data = await response?.json().catch(() => null)
    if (response?.ok && data) {
      setResult(data)
      await load()
    } else failure(data?.error ?? 'Your answer could not be sent. Check your connection and try again.')
    setSending(false)
  }

  return (
    <>
      <PageHeader title="Speaking" description="Answer an interview question out loud. You can take up to 2 minutes." />
      <Notice notice={notice} onClose={clear} />
      {!prompts.length && !notice && <EmptyState title="No questions yet">Interview questions to practise with will appear here.</EmptyState>}

      {prompt && !result && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select aria-label="Kind of question" value={kind} disabled={recording || sending} onChange={(event) => { setKind(event.target.value); setIndex(0); reset() }} className={`${inputClass} h-11 !w-auto max-w-full`}><option value="">All questions</option>{kinds.map((name) => <option key={name} value={name}>{topicName(name)}</option>)}</select>
            {choices.length > 1 && <Button variant="secondary" disabled={recording || sending} onClick={() => { setIndex((index + 1) % choices.length); reset() }}>Another question</Button>}
          </div>
          <h2 className="mt-6 text-2xl">{prompt.prompt_text}</h2>
          {prompt.evaluation_focus?.length > 0 && <p className="mt-2 text-sm text-text-muted">Try to show: {prompt.evaluation_focus.map((focus) => focus.replaceAll('_', ' ')).join(', ')}.</p>}

          {audio ? (
            <div className="mt-8 space-y-4">
              <audio src={audio.url} controls className="w-full" />
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button busy={sending} onClick={() => void send()} className="h-12 sm:order-2 sm:flex-1">{automatic ? 'Send and get tips' : 'Save my answer'}</Button>
                <Button variant="secondary" disabled={sending} onClick={reset} className="h-12">Record again</Button>
              </div>
              {sending && <p role="status" className="text-sm text-text-muted">This can take a minute.</p>}
            </div>
          ) : (
            <div className="mt-8 flex flex-col items-center gap-4 pb-2">
              <p role="timer" className="font-heading text-4xl font-bold tabular-nums text-text-main">{clock(seconds)}</p>
              <button type="button" onClick={() => (recording ? stop() : void start())} aria-label={recording ? 'Stop' : 'Start recording'}
                className={`flex h-20 w-20 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand ${recording ? 'bg-red-600 text-white' : 'bg-brand text-on-brand hover:bg-brand-strong'}`}>
                {recording ? <Square className="h-7 w-7 fill-current" /> : <Mic className="h-8 w-8" />}
              </button>
              <p className="text-sm font-semibold text-text-muted">{recording ? 'Recording. Tap to stop.' : 'Tap to start'}</p>
            </div>
          )}
        </Card>
      )}

      {result && (
        <Card className="text-center">
          <Mascot pose="jump" size={96} className="mx-auto" />
          <h2 className="mt-3 text-2xl">{result.scores ? 'Well done for speaking up' : 'Your answer is saved'}</h2>
          <p className="mt-1 text-sm text-text-muted">{result.scores ? 'An AI gave these points. Take them as a hint, not a grade.' : result.message}</p>
          <div className="mt-5 space-y-5 text-left">
            {result.scores && (
              <>
                <div className="grid grid-cols-2 gap-3"><Stat label="Clear" value={`${result.scores.clarity_score}/10`} /><Stat label="In good order" value={`${result.scores.structure_score}/10`} /></div>
                <p className="text-[15px] leading-6 text-text-main">{result.scores.brief_feedback}</p>
                {result.scores.suggested_improvement && <p className="text-[15px] leading-6 text-text-main"><span className="font-bold">Try next: </span>{result.scores.suggested_improvement}</p>}
                {result.scores.filler_word_count !== null && <p className="text-sm text-text-muted">Filler words like “um” and “actually”: {result.scores.filler_word_count}</p>}
              </>
            )}
            {result.transcript && <details className="rounded-xl border border-border-light p-4"><summary className="cursor-pointer text-sm font-bold">What you said</summary><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-text-muted">{result.transcript}</p></details>}
            <Button onClick={() => { setIndex(index + 1); reset() }} className="h-12 w-full">Next question</Button>
          </div>
        </Card>
      )}

      {attempts.length > 0 && (
        <Card title="Your last answers">
          <ul className="divide-y divide-border-light">
            {attempts.slice(0, 5).map((attempt) => (
              <li key={attempt.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-[15px] font-semibold text-text-main">{attempt.prompt_text}</p>
                  {attempt.ai_scores_json && <Badge tone="brand">{attempt.ai_scores_json.clarity_score}/10 clear</Badge>}
                </div>
                <p className="mt-1 text-sm text-text-muted">{formatDate(attempt.created_at)} · {clock(attempt.duration_seconds)}</p>
                {(attempt.faculty_score !== null || attempt.faculty_notes) && <p className="mt-1 text-sm text-text-main"><span className="font-bold">Your faculty: </span>{[attempt.faculty_score !== null && `${attempt.faculty_score} points`, attempt.faculty_notes].filter(Boolean).join('. ')}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}
