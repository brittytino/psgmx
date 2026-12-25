'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronRight, SendHorizontal } from 'lucide-react'
import { Button, EmptyState, Mascot, PageHeader } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { Markdown } from '@/components/student/Markdown'

const SUGGESTIONS = [
  'What should I practise this week?',
  'Which companies did earlier batches interview with?',
  'How do I prepare for an HR interview?',
  'What makes a good final-year project?',
]

interface Message { role: 'user' | 'ai'; content: string; sources?: string[] }
interface Stats { articles: number; interview_patterns: number }

export default function AISeniorPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [available, setAvailable] = useState(true)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (messages.length) end.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy])

  useEffect(() => {
    const stored = window.sessionStorage.getItem('ai_conversation')
    fetch(stored ? `/api/ai-senior?conversation_id=${encodeURIComponent(stored)}` : '/api/ai-senior').then(async (response) => {
      if (!response.ok) return
      const data = await response.json()
      setAvailable(data.available !== false)
      setStats(data.knowledge_stats ?? null)
      if (!data.conversation_id) return
      setConversationId(data.conversation_id)
      setMessages((data.messages ?? []).map((message: { role: string; content: string }) => ({ role: message.role === 'assistant' ? 'ai' : 'user', content: message.content })))
    }).catch(() => undefined)
  }, [])

  async function send(text: string) {
    const query = text.trim()
    if (!query || busy || !available) return
    setInput('')
    setMessages((current) => [...current, { role: 'user', content: query }])
    setBusy(true)
    const response = await fetch('/api/ai-senior', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, conversation_id: conversationId }) }).catch(() => null)
    const data = await response?.json().catch(() => null)
    if (response?.ok && data?.conversation_id) {
      setConversationId(data.conversation_id)
      window.sessionStorage.setItem('ai_conversation', data.conversation_id)
    }
    setMessages((current) => [...current, response?.ok && data
      ? { role: 'ai', content: data.answer, sources: data.sources ?? [] }
      : { role: 'ai', content: data?.error ?? 'No answer came back. Check your connection and ask again.' }])
    setBusy(false)
  }

  function restart() {
    window.sessionStorage.removeItem('ai_conversation')
    setConversationId(null)
    setMessages([])
  }

  const empty = messages.length === 0
  return (
    // As tall as the space between the header and the bar at the bottom.
    <div className="flex min-h-[26rem] flex-col gap-4 h-[calc(100dvh-157px-env(safe-area-inset-bottom))] sm:h-[calc(100dvh-173px)] lg:h-[calc(100dvh-8rem)]">
      {empty
        ? <PageHeader title="AI Senior" description="Ask about practice, interviews or companies. Answers use what your seniors wrote." />
        : <div className="flex items-center justify-between gap-3"><h1 className="text-2xl">AI Senior</h1><Button variant="secondary" disabled={busy} onClick={restart}>New chat</Button></div>}

      <section aria-label="Chat" className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border-light bg-white">
        <div aria-live="polite" className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {empty && !available && <EmptyState title="AI Senior is resting" pose="robot">It is not set up here yet. Your placement team can switch it on.</EmptyState>}
          {empty && available && (
            <div className="mx-auto max-w-xl">
              <h2 className="text-lg">Not sure what to ask?</h2>
              <ul className="mt-3 divide-y divide-border-light">
                {SUGGESTIONS.map((question) => (
                  <li key={question}><button type="button" onClick={() => void send(question)} className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left text-[15px] font-semibold text-text-main hover:text-brand-800">{question}<ChevronRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" /></button></li>
                ))}
              </ul>
              {stats && stats.articles + stats.interview_patterns > 0 && <p className="mt-4 text-sm text-text-muted">It has read {stats.articles} articles and {stats.interview_patterns} interview stories.</p>}
            </div>
          )}
          {messages.map((message, index) => message.role === 'user'
            ? <p key={index} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-brand-100 px-4 py-3 text-[15px] leading-6 text-text-main">{message.content}</p>
            : (
              <div key={index} className="flex max-w-3xl gap-3">
                <Mascot pose="robot" size={36} className="hidden shrink-0 sm:block" />
                <div className="min-w-0 rounded-2xl rounded-bl-md bg-page-bg px-4 py-3">
                  <Markdown>{message.content}</Markdown>
                  {!!message.sources?.length && <p className="mt-3 border-t border-border-light pt-2 text-xs text-text-muted">From: {message.sources.join(', ')}</p>}
                </div>
              </div>
            ))}
          {busy && <p role="status" className="animate-pulse text-sm font-semibold text-text-muted">Looking through your seniors’ notes…</p>}
          <div ref={end} />
        </div>

        {!empty && !available && <p role="status" className="border-t border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">AI Senior is not set up here yet. Your placement team can switch it on.</p>}
        <form onSubmit={(event) => { event.preventDefault(); void send(input) }} className="border-t border-border-light p-3">
          <div className="flex items-end gap-2">
            <textarea
              value={input} rows={1} maxLength={2000} disabled={!available} aria-label="Your question" placeholder="Ask a question"
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(input) } }}
              className={`${inputClass} field-sizing-content max-h-32 min-h-11 resize-none text-base sm:text-sm`}
            />
            <Button type="submit" disabled={!available || !input.trim()} busy={busy} aria-label="Send" className="w-11 shrink-0 !px-0">{!busy && <SendHorizontal className="h-4 w-4" />}</Button>
          </div>
          <p className="mt-2 text-xs text-text-muted">AI can be wrong. For current companies and dates, ask your placement office.</p>
        </form>
      </section>
    </div>
  )
}
