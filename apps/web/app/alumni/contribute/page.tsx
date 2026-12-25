'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, Field, Loading, Notice, PageHeader, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Story { id: string; title: string; kind: string; status: string; updatedAt: string }

const KINDS = {
  interview_pattern: 'An interview', technical_guide: 'A technical topic', career_transition: 'A career change', fyp_lesson: 'A final-year project', communication_advice: 'Speaking and communication',
}
type Kind = keyof typeof KINDS

const EMPTY = { title: '', context: '', helped: '', mistakes: '', advice: '', topics: '' }
const STATUS: Record<string, { label: string; tone: 'neutral' | 'good' | 'warn' | 'bad' }> = {
  draft: { label: 'Draft', tone: 'neutral' }, pending: { label: 'In review', tone: 'warn' }, changes_requested: { label: 'Please change', tone: 'warn' },
  approved: { label: 'Published', tone: 'good' }, rejected: { label: 'Not accepted', tone: 'bad' }, retired: { label: 'Retired', tone: 'neutral' },
}

export default function AlumniContributePage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [stories, setStories] = useState<Story[] | null>(null)
  const [kind, setKind] = useState<Kind>('interview_pattern')
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [patterns, articles] = await Promise.all([
      supabase.from('interview_patterns').select('id, title, approval_status, updated_at').eq('author_id', session.id),
      supabase.from('knowledge_brain_articles').select('id, title, approval_status, updated_at, source').eq('author_id', session.id),
    ])
    if (patterns.error || articles.error) failure('Your stories could not be loaded. Refresh to try again.')
    const story = (label: string) => (row: { id: string; title: string; approval_status: string; updated_at: string }): Story => ({ id: row.id, title: row.title, kind: label, status: row.approval_status, updatedAt: row.updated_at })
    setStories([
      ...(patterns.data ?? []).map(story('Interview')),
      // An approved interview is copied to the articles; show it once.
      ...(articles.data ?? []).filter((row) => !row.source?.startsWith('interview_pattern:')).map(story('Article')),
    ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)))
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    clear()
    const topics = form.topics.split(',').map((topic) => topic.trim()).filter(Boolean)
    const common = { author_id: session.id, title: form.title.trim(), batch_year: session.batchCode, approval_status: 'pending' }
    const { error } = kind === 'interview_pattern'
      ? await supabase.from('interview_patterns').insert({
        ...common, pattern_type: 'general', historical_context: form.context.trim() || null, preparation_helped: form.helped.trim(),
        mistakes: form.mistakes.trim() || null, example_themes: topics, advice: form.advice.trim(),
      })
      : await supabase.from('knowledge_brain_articles').insert({
        ...common, summary: form.advice.trim().slice(0, 300) || form.context.trim().slice(0, 300), tags: [kind, ...topics], source: 'alumni_contribution',
        content: [form.context, form.helped && `What helped:\n${form.helped}`, form.mistakes && `Mistakes and lessons:\n${form.mistakes}`, form.advice && `Advice:\n${form.advice}`].filter(Boolean).join('\n\n'),
      })
    if (error) failure('Your story could not be sent. Your text is still here; try again.')
    else {
      setForm(EMPTY)
      success('Thank you! Faculty will read your story before students see it.')
      await load()
    }
    setBusy(false)
  }

  if (!stories) return <Loading />

  const set = (key: keyof typeof EMPTY) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: event.target.value })
  const area = (key: keyof typeof EMPTY, label: string, hint?: string, required = false) => (
    <Field label={required ? label : `${label} (optional)`} hint={hint}><textarea rows={4} required={required} minLength={required ? 20 : undefined} value={form[key]} onChange={set(key)} className={inputClass} /></Field>
  )

  return (
    <div className="mx-auto max-w-3xl space-y-5 sm:space-y-6">
      <PageHeader title="Share a story" description="Tell juniors what you learned. Faculty read it first, then students can find it." />
      <Notice notice={notice} onClose={clear} />
      <Card>
        <form onSubmit={submit} className="space-y-5">
          <Field label="What is it about?">
            <select value={kind} onChange={(event) => setKind(event.target.value as Kind)} className={inputClass}>{Object.entries(KINDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
          </Field>
          <Field label="Title"><input required minLength={5} maxLength={160} value={form.title} onChange={set('title')} className={inputClass} /></Field>
          {area('context', 'What happened?', 'When was it, and for which kind of job?')}
          {area('helped', 'What helped you prepare?', 'Books, topics, practice. At least 20 letters.', true)}
          {area('mistakes', 'What went wrong?')}
          {area('advice', 'What would you tell a junior?', 'At least 20 letters.', true)}
          <Field label="Topics (optional)" hint="Separate them with commas. They help students find your story."><input value={form.topics} onChange={set('topics')} placeholder="DBMS, Java, system design" className={inputClass} /></Field>
          <p className="rounded-xl bg-amber-50 p-3.5 text-sm leading-6 text-amber-900">Leave out company secrets, questions you promised not to share, and news about current placement drives.</p>
          <Button type="submit" busy={busy} className="h-12 w-full">Send for review</Button>
        </form>
      </Card>
      {stories.length > 0 && (
        <Card title="Your stories">
          <ul className="divide-y divide-border-light">
            {stories.map((story) => (
              <li key={`${story.kind}-${story.id}`} className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                <div className="min-w-0"><p className="font-bold">{story.title}</p><p className="text-sm text-text-muted">{story.kind}, {formatDate(story.updatedAt)}</p></div>
                <Badge tone={STATUS[story.status]?.tone}>{STATUS[story.status]?.label ?? story.status}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
