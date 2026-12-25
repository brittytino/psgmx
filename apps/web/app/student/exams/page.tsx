'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Badge, Button, Card, EmptyState, Field, Loading, Notice, PageHeader, Stat, useNotice } from '@/components/kit'
import { buttonClass, inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { formatDate, formatDateTime } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Exam { id: string; title: string; description: string | null; duration_minutes: number; total_marks: number; exam_date: string | null }
interface Result { exam_id: string; score: number | null; raw_marks: number | null; out_of: number | null; status: string; submitted_at: string | null; reflection: string | null; reflected_at: string | null }

export default function ExamsPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [exams, setExams] = useState<Exam[] | null>(null)
  const [results, setResults] = useState<Map<string, Result>>(new Map())
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState('')
  const [now] = useState(() => Date.now())

  const load = useCallback(async () => {
    const [list, mine] = await Promise.all([
      supabase.from('mock_exams').select('id, title, description, duration_minutes, total_marks, exam_date').order('exam_date', { ascending: false, nullsFirst: false }),
      supabase.from('mock_exam_results').select('exam_id, score, raw_marks, out_of, status, submitted_at, reflection, reflected_at').eq('student_id', session.id),
    ])
    if (list.error || mine.error) failure('The exams could not be loaded. Check your connection and try again.')
    setExams(list.data ?? [])
    setResults(new Map((mine.data ?? []).map((row) => [row.exam_id, row as Result])))
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function saveNote(examId: string) {
    const reflection = (drafts[examId] ?? '').trim()
    if (reflection.length < 20) return failure('Write a little more, at least 20 letters.')
    setSaving(examId)
    const response = await fetch('/api/student/exam/reflection', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ exam_id: examId, reflection }) }).catch(() => null)
    const body = await response?.json().catch(() => null)
    setSaving('')
    if (!response?.ok) return failure(body?.error ?? 'Your note could not be saved. Check your connection and try again.')
    success('Your note is saved.')
    setResults((current) => new Map(current).set(examId, { ...current.get(examId)!, reflection, reflected_at: new Date().toISOString() }))
  }

  if (!exams) return <Loading />
  const finished = (exam: Exam) => ['submitted', 'auto_submitted'].includes(results.get(exam.id)?.status ?? '')
  const done = exams.filter(finished)
  const open = exams.filter((exam) => !finished(exam))
  const best = Math.max(0, ...done.map((exam) => Number(results.get(exam.id)?.score ?? 0)))

  return (
    <>
      <PageHeader title="Mock exams" description="Timed papers, like the real test. Start when you have time to finish." />
      <Notice notice={notice} onClose={clear} />
      {notice?.tone === 'error' && !exams.length && <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>}
      {!exams.length && !notice && <EmptyState title="No exam yet" pose="checklist">Your next mock exam appears here when it is ready.</EmptyState>}

      {open.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">To take</h2>
          <ul className="space-y-3">
            {open.map((exam) => {
              const later = exam.exam_date && new Date(exam.exam_date).getTime() > now
              return (
                <li key={exam.id} className="flex flex-col gap-4 rounded-2xl border border-border-light bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="text-base">{exam.title}</h3>
                    {exam.description && <p className="mt-1 text-sm leading-6 text-text-muted">{exam.description}</p>}
                    <p className="mt-2 text-sm font-semibold text-text-main">{exam.duration_minutes} minutes · {exam.total_marks} marks</p>
                  </div>
                  {later
                    ? <p className="shrink-0 text-sm font-semibold text-text-muted">Opens {formatDateTime(exam.exam_date!)}</p>
                    : <Link href={`/exam/${exam.id}`} className={`${buttonClass()} shrink-0`}>{results.get(exam.id)?.status === 'in_progress' ? 'Continue' : 'Open exam'}</Link>}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {done.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3"><Stat label="Exams done" value={done.length} /><Stat label="Best score" value={`${Math.round(best)}%`} /></div>
          <section>
            <h2 className="mb-3 text-xl">Done</h2>
            <div className="space-y-3">
              {done.map((exam) => {
                const result = results.get(exam.id)!
                return (
                  <Card key={exam.id} title={exam.title} description={result.submitted_at ? formatDate(result.submitted_at) : undefined}
                    actions={<Badge tone={result.score === null ? 'neutral' : 'good'}>{result.score === null ? 'No score yet' : `${Math.round(Number(result.score))}%${result.out_of ? ` · ${result.raw_marks} of ${result.out_of}` : ''}`}</Badge>}>
                    {result.reflected_at
                      ? <p className="text-[15px] leading-6 text-text-main"><span className="font-bold">Your note: </span>{result.reflection}</p>
                      : (
                        <div className="space-y-3">
                          <Field label="What will you practise next?"><textarea rows={2} maxLength={1000} value={drafts[exam.id] ?? ''} onChange={(event) => setDrafts({ ...drafts, [exam.id]: event.target.value })} placeholder="I lost marks in joins. I will practise SQL." className={inputClass} /></Field>
                          <Button variant="secondary" busy={saving === exam.id} onClick={() => void saveNote(exam.id)}>Save note</Button>
                        </div>
                      )}
                  </Card>
                )
              })}
            </div>
          </section>
        </>
      )}
    </>
  )
}
