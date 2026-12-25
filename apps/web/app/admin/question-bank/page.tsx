'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { FileUp, Pencil, Plus, Search } from 'lucide-react'
import { Button, Card, EmptyState, Field, Modal, Notice, PageHeader, useNotice } from '@/components/kit'
import { buttonClass, inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { downloadCsv, parseCsv } from '@/lib/csv'
import { createClient } from '@/lib/supabase/client'

interface Question { id: string; question_text: string; options: string[]; correct_option: number; topic: string; difficulty: string; is_active: boolean }

const DIFFICULTIES = ['easy', 'medium', 'hard']
const PAGE = 50

export default function QuestionBankPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [editing, setEditing] = useState<Partial<Question> | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_question_bank_full')
    if (error) failure(error)
    setQuestions((data ?? []) as unknown as Question[])
  }, [supabase, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function toggle(question: Question) {
    const { error } = await supabase.from('question_bank').update({ is_active: !question.is_active }).eq('id', question.id)
    if (error) return failure(error)
    setQuestions((current) => current!.map((entry) => (entry.id === question.id ? { ...entry, is_active: !entry.is_active } : entry)))
  }

  async function importFile(file: File | undefined) {
    if (!file) return
    const rows = parseCsv(await file.text()).map((row) => ({
      question_text: row.question?.trim() ?? '',
      options: ['option_1', 'option_2', 'option_3', 'option_4'].map((column) => row[column]?.trim() ?? ''),
      correct_option: Number(row.answer) - 1,
      topic: row.topic?.trim().toLowerCase() ?? '',
      difficulty: row.difficulty?.trim().toLowerCase() || 'medium',
      created_by: session.id,
    }))
    const bad = rows.findIndex((row) => !row.question_text || row.options.some((option) => !option) || ![0, 1, 2, 3].includes(row.correct_option) || !row.topic || !DIFFICULTIES.includes(row.difficulty))
    if (!rows.length) return failure('This file has no rows. Use the template.')
    if (bad >= 0) return failure(`Row ${bad + 2} is not complete. Every question needs four options, an answer from 1 to 4 and a topic. Nothing was imported.`)
    const { error } = await supabase.from('question_bank').insert(rows)
    if (error) return failure(error)
    success(`${rows.length} questions were added.`)
    await load()
  }

  const topics = [...new Set((questions ?? []).map((question) => question.topic))].sort()
  const term = query.trim().toLowerCase()
  const shown = (questions ?? []).filter((question) => (!topic || question.topic === topic) && `${question.question_text} ${question.topic}`.toLowerCase().includes(term))

  return (
    <>
      <PageHeader title="Question bank" description={<>Daily Five picks its questions here. Import many at once with a <button type="button" onClick={() => downloadCsv('questions-template.csv', [['question', 'option_1', 'option_2', 'option_3', 'option_4', 'answer', 'topic', 'difficulty'], ['Which data structure works last in, first out?', 'Queue', 'Stack', 'Tree', 'Graph', 2, 'dsa', 'easy']])} className="font-bold text-brand hover:underline">CSV template</button>.</>}>
        <label className={`${buttonClass('secondary')} cursor-pointer`}><FileUp className="h-4 w-4" /> Import<input type="file" accept=".csv,text/csv" className="sr-only" onChange={(event) => { void importFile(event.target.files?.[0]); event.target.value = '' }} /></label>
        <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" /> New question</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      <Card className="!p-0">
        <div className="flex flex-col gap-3 border-b border-border-light p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search questions" aria-label="Search questions" className={`${inputClass} pl-9`} /></div>
          <select value={topic} onChange={(event) => setTopic(event.target.value)} aria-label="Topic" className={`${inputClass} sm:w-48`}><option value="">All topics</option>{topics.map((entry) => <option key={entry}>{entry}</option>)}</select>
          {questions && <p className="text-[13px] font-semibold text-text-muted sm:ml-auto">{shown.length} questions · {shown.filter((question) => question.is_active).length} in use</p>}
        </div>
        {!questions ? <div className="h-64 animate-pulse bg-black/[.02]" /> : !shown.length ? <div className="p-4"><EmptyState>No questions found.</EmptyState></div> : (
          <ul className="divide-y divide-border-light">
            {shown.slice(0, limit).map((question) => (
              <li key={question.id} className={`flex items-start gap-3 px-5 py-4 ${question.is_active ? '' : 'opacity-55'}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{question.question_text}</p>
                  <p className="mt-1 text-[13px] text-text-muted">{question.topic} · {question.difficulty} · Answer: {question.options[question.correct_option]}</p>
                </div>
                <Button variant="secondary" onClick={() => void toggle(question)}>{question.is_active ? 'Pause' : 'Use'}</Button>
                <button type="button" onClick={() => setEditing(question)} aria-label="Edit question" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-black/5"><Pencil className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {shown.length > limit && <div className="flex justify-center"><Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>Show more</Button></div>}
      {editing && <QuestionDialog initial={editing} topics={topics} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); success('The question was saved.'); await load() }} />}
    </>
  )
}

function QuestionDialog({ initial, topics, onClose, onSaved }: { initial: Partial<Question>; topics: string[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const [text, setText] = useState(initial.question_text ?? '')
  const [options, setOptions] = useState(initial.options ?? ['', '', '', ''])
  const [answer, setAnswer] = useState(initial.correct_option ?? 0)
  const [topic, setTopic] = useState(initial.topic ?? '')
  const [difficulty, setDifficulty] = useState(initial.difficulty ?? 'medium')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const row = { question_text: text.trim(), options: options.map((option) => option.trim()), correct_option: answer, topic: topic.trim().toLowerCase(), difficulty }
    const { error: problem } = initial.id
      ? await supabase.from('question_bank').update(row).eq('id', initial.id)
      : await supabase.from('question_bank').insert({ ...row, created_by: session.id })
    if (problem) {
      setError(problem.message)
      setBusy(false)
    } else await onSaved()
  }

  return (
    <Modal title={initial.id ? 'Edit question' : 'New question'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Question"><textarea required autoFocus rows={3} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} /></Field>
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-[13px] font-bold">Options <span className="font-normal text-text-muted">– select the right one</span></legend>
          {options.map((option, index) => (
            <div key={index} className="flex items-center gap-3">
              <input type="radio" name="answer" checked={answer === index} onChange={() => setAnswer(index)} aria-label={`Option ${index + 1} is right`} className="h-4 w-4 accent-brand" />
              <input required value={option} onChange={(e) => setOptions(options.map((entry, position) => (position === index ? e.target.value : entry)))} aria-label={`Option ${index + 1}`} className={inputClass} />
            </div>
          ))}
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Topic"><input required list="topics" value={topic} onChange={(e) => setTopic(e.target.value)} className={inputClass} /><datalist id="topics">{topics.map((entry) => <option key={entry} value={entry} />)}</datalist></Field>
          <Field label="Difficulty"><select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className={inputClass}>{DIFFICULTIES.map((entry) => <option key={entry}>{entry}</option>)}</select></Field>
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div>
      </form>
    </Modal>
  )
}
