'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Loading, Modal, Notice, PageHeader, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { formatDateTime } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/../../supabase/types/database.types'

type Exam = Database['public']['Tables']['mock_exams']['Row']
type Batch = Pick<Database['public']['Tables']['batches']['Row'], 'id' | 'batch_code'>
type Letter = 'A' | 'B' | 'C' | 'D'

const EXAM = { title: '', description: '', duration: 45, examDate: '', batchId: '' }
const QUESTION = { text: '', a: '', b: '', c: '', d: '', correct: 'A' as Letter, marks: 1 }
const WEEKLY = { batchId: '', title: 'Weekly readiness check', topics: '', count: 20, duration: 30, perWeek: 1, weekday: 6 }
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

export default function MockExamsPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [exams, setExams] = useState<Exam[] | null>(null)
  const [batches, setBatches] = useState<Batch[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [weekly, setWeekly] = useState<typeof WEEKLY | null>(null)
  const [open, setOpen] = useState<'exam' | 'weekly' | Exam | null>(null)

  const load = useCallback(async () => {
    const [examRows, batchRows, questionRows, plan] = await Promise.all([
      supabase.from('mock_exams').select('*').order('exam_date', { ascending: false }),
      supabase.from('batches').select('id, batch_code').neq('status', 'graduated').order('start_year', { ascending: false }),
      supabase.from('mock_exam_questions').select('exam_id'),
      supabase.from('assessment_blueprints').select('*').eq('owner_faculty_id', session.id).eq('active', true).order('updated_at', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (examRows.error || batchRows.error || questionRows.error) failure('The exams could not be loaded. Refresh to try again.')
    const perExam: Record<string, number> = {}
    for (const row of questionRows.data ?? []) perExam[row.exam_id] = (perExam[row.exam_id] ?? 0) + 1
    setCounts(perExam)
    setBatches(batchRows.data ?? [])
    setWeekly(plan.data && {
      batchId: plan.data.batch_id, title: plan.data.title_prefix, topics: (plan.data.topics ?? []).join(', '), count: plan.data.question_count,
      duration: plan.data.duration_minutes, perWeek: plan.data.exams_per_week, weekday: plan.data.publish_weekday,
    })
    setExams(examRows.data ?? [])
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  if (!exams) return <Loading />

  const batchName = (id: string | null) => batches.find((batch) => batch.id === id)?.batch_code
  const done = (text: string) => { setOpen(null); success(text); void load() }

  return (
    <>
      <PageHeader title="Mock exams" pose="checklist" description="Make a practice exam, add questions, and pick when it opens.">
        <Button onClick={() => { clear(); setOpen('exam') }}><Plus className="h-4 w-4" /> New exam</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />

      {!exams.length ? <EmptyState title="No exams yet" pose="checklist">Your exams appear here. Start with a short one.</EmptyState> : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {exams.map((exam) => (
            <li key={exam.id} className="flex flex-col rounded-2xl border border-border-light bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 text-lg">{exam.title}</h2>
                {!counts[exam.id] && <Badge tone="warn">No questions</Badge>}
              </div>
              {exam.description && <p className="mt-1.5 text-sm leading-6 text-text-muted">{exam.description}</p>}
              <p className="mt-3 text-sm font-semibold">{exam.exam_date ? `Opens ${formatDateTime(exam.exam_date)}` : 'No opening time set'}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                <p className="text-sm text-text-muted">{[batchName(exam.batch_id) ?? (exam.batch_id ? null : 'All batches'), plural(counts[exam.id] ?? 0, 'question'), plural(exam.total_marks ?? 0, 'mark'), `${exam.duration_minutes} min`].filter(Boolean).join(', ')}</p>
                <Button variant="secondary" onClick={() => { clear(); setOpen(exam) }}>Add question</Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Card title="Weekly exams" description="The app can put together one or two exams a week from the question bank."
        actions={<Button variant="secondary" onClick={() => { clear(); setOpen('weekly') }}>{weekly ? 'Change' : 'Set up'}</Button>}>
        <p className="text-sm">{weekly ? `${weekly.perWeek === 1 ? 'One exam' : 'Two exams'} a week for ${batchName(weekly.batchId) ?? 'your batch'}, ${plural(weekly.count, 'question')}, ${weekly.duration} minutes.` : 'Not set up yet.'}</p>
      </Card>

      {open === 'exam' && <ExamForm batches={batches} ownerId={session.id} onClose={() => setOpen(null)} onDone={done} />}
      {open === 'weekly' && <WeeklyForm batches={batches} ownerId={session.id} initial={weekly ?? WEEKLY} onClose={() => setOpen(null)} onDone={done} />}
      {open && typeof open === 'object' && (
        <QuestionForm exam={exams.find((exam) => exam.id === open.id) ?? open} count={counts[open.id] ?? 0} onClose={() => setOpen(null)} onAdded={load} />
      )}
    </>
  )
}

interface FormProps { batches: Batch[]; ownerId: string; onClose: () => void; onDone: (text: string) => void }

const BatchOptions = ({ batches }: { batches: Batch[] }) => <><option value="">Choose a batch</option>{batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.batch_code}</option>)}</>
const Problem = ({ text }: { text: string }) => (text ? <p role="alert" className="text-sm font-semibold text-red-700">{text}</p> : null)

function ExamForm({ batches, ownerId, onClose, onDone }: FormProps) {
  const supabase = useMemo(() => createClient(), [])
  const [form, setForm] = useState(EXAM)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const { error } = await supabase.from('mock_exams').insert({
      title: form.title.trim(), description: form.description.trim() || null, duration_minutes: form.duration,
      exam_date: form.examDate ? new Date(form.examDate).toISOString() : null, batch_id: form.batchId || null, created_by: ownerId,
    })
    setBusy(false)
    if (error) return setProblem('The exam could not be saved. Try again.')
    onDone('Exam created. Now add questions, so students can take it.')
  }

  return (
    <Modal title="New exam" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Title"><input required minLength={3} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} /></Field>
        <Field label="What does it test? (optional)"><textarea rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={inputClass} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Batch"><select required value={form.batchId} onChange={(event) => setForm({ ...form, batchId: event.target.value })} className={inputClass}><BatchOptions batches={batches} /></select></Field>
          <Field label="Minutes"><input required type="number" min={5} max={240} value={form.duration || ''} onChange={(event) => setForm({ ...form, duration: Number(event.target.value) })} className={inputClass} /></Field>
        </div>
        <Field label="Opens"><input required type="datetime-local" value={form.examDate} onChange={(event) => setForm({ ...form, examDate: event.target.value })} className={inputClass} /></Field>
        <Problem text={problem} />
        <Button type="submit" busy={busy} className="w-full">Create exam</Button>
      </form>
    </Modal>
  )
}

function QuestionForm({ exam, count, onClose, onAdded }: { exam: Exam; count: number; onClose: () => void; onAdded: () => Promise<void> }) {
  const supabase = useMemo(() => createClient(), [])
  const [form, setForm] = useState(QUESTION)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setProblem('')
    const { error } = await supabase.from('mock_exam_questions').insert({
      exam_id: exam.id, question_text: form.text.trim(), option_a: form.a.trim(), option_b: form.b.trim(), option_c: form.c.trim(), option_d: form.d.trim(),
      correct_option: form.correct, marks: form.marks, order_index: count,
    })
    if (error) setProblem('The question could not be added. Try again.')
    else {
      const { error: totalError } = await supabase.from('mock_exams').update({ total_marks: (exam.total_marks ?? 0) + form.marks }).eq('id', exam.id)
      if (totalError) setProblem('The question was added, but the exam’s total marks could not be updated.')
      setForm(QUESTION)
      await onAdded()
    }
    setBusy(false)
  }

  return (
    <Modal title="Add a question" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <p role="status" className="text-sm text-text-muted">{exam.title}: {plural(count, 'question')} so far</p>
        <Field label="Question"><textarea required rows={3} value={form.text} onChange={(event) => setForm({ ...form, text: event.target.value })} className={inputClass} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {(['a', 'b', 'c', 'd'] as const).map((key) => <Field key={key} label={`Option ${key.toUpperCase()}`}><input required value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className={inputClass} /></Field>)}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Right answer"><select value={form.correct} onChange={(event) => setForm({ ...form, correct: event.target.value as Letter })} className={inputClass}>{['A', 'B', 'C', 'D'].map((letter) => <option key={letter}>{letter}</option>)}</select></Field>
          <Field label="Marks"><input required type="number" min={1} max={20} value={form.marks || ''} onChange={(event) => setForm({ ...form, marks: Number(event.target.value) })} className={inputClass} /></Field>
        </div>
        <Problem text={problem} />
        <div className="flex gap-2"><Button variant="secondary" onClick={onClose}>Close</Button><Button type="submit" busy={busy} className="flex-1">Add question</Button></div>
      </form>
    </Modal>
  )
}

function WeeklyForm({ batches, ownerId, initial, onClose, onDone }: FormProps & { initial: typeof WEEKLY }) {
  const supabase = useMemo(() => createClient(), [])
  const [form, setForm] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const { error } = await supabase.from('assessment_blueprints').upsert({
      batch_id: form.batchId, owner_faculty_id: ownerId, title_prefix: form.title.trim(), topics: form.topics.split(',').map((topic) => topic.trim()).filter(Boolean),
      question_count: form.count, duration_minutes: form.duration, exams_per_week: form.perWeek, publish_weekday: form.weekday, active: true, updated_at: new Date().toISOString(),
    }, { onConflict: 'batch_id,owner_faculty_id' })
    setBusy(false)
    if (error) return setProblem('The weekly exams could not be saved. Try again.')
    onDone('Weekly exams saved.')
  }

  return (
    <Modal title="Weekly exams" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Batch"><select required value={form.batchId} onChange={(event) => setForm({ ...form, batchId: event.target.value })} className={inputClass}><BatchOptions batches={batches} /></select></Field>
          <Field label="Exams a week"><select value={form.perWeek} onChange={(event) => setForm({ ...form, perWeek: Number(event.target.value) })} className={inputClass}><option value={1}>One</option><option value={2}>Two</option></select></Field>
          <Field label="Questions"><input required type="number" min={5} max={50} value={form.count || ''} onChange={(event) => setForm({ ...form, count: Number(event.target.value) })} className={inputClass} /></Field>
          <Field label="Minutes"><input required type="number" min={10} max={120} value={form.duration || ''} onChange={(event) => setForm({ ...form, duration: Number(event.target.value) })} className={inputClass} /></Field>
        </div>
        <Field label="Title" hint="The date is added after it."><input required minLength={3} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} /></Field>
        <Field label="Topics (optional)" hint="As they are named in the question bank, separated by commas. Leave empty to use all."><input value={form.topics} onChange={(event) => setForm({ ...form, topics: event.target.value })} placeholder="dbms, oop, operating_systems" className={inputClass} /></Field>
        <Problem text={problem} />
        <Button type="submit" busy={busy} className="w-full">Save</Button>
      </form>
    </Modal>
  )
}
