'use client'

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Download, Lock, Search } from 'lucide-react'
import { WithBatch, type Batch } from '@/components/admin/active-batch'
import { Button, Card, EmptyState, Field, Notice, PageHeader, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { downloadCsv } from '@/lib/csv'
import { formatDateTime } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

type Status = 'present' | 'absent' | 'excused'
type Marks = Record<string, Status>
interface SessionRow { id: string; topic: string; session_datetime: string; is_locked: boolean | null; target_team_ids: string[] | null }
interface Student { id: string; name: string; reg_no: string; team_id: string | null }

const STATUSES: Array<{ value: Status; label: string; active: string }> = [
  { value: 'present', label: 'Present', active: 'bg-emerald-600 text-white' },
  { value: 'absent', label: 'Absent', active: 'bg-red-600 text-white' },
  { value: 'excused', label: 'Excused', active: 'bg-amber-500 text-black' },
]

export default function AttendancePage() {
  return <Suspense><WithBatch>{(batch) => <Attendance batch={batch} />}</WithBatch></Suspense>
}

function Attendance({ batch }: { batch: Batch }) {
  const supabase = useMemo(() => createClient(), [])
  const router = useRouter()
  const wanted = useSearchParams().get('session')
  const { notice, failure, clear } = useNotice()
  const [sessions, setSessions] = useState<SessionRow[] | null>(null)
  const [students, setStudents] = useState<Student[]>([])

  useEffect(() => {
    void Promise.all([
      supabase.from('placement_sessions').select('id, topic, session_datetime, is_locked, target_team_ids').eq('batch_id', batch.id).order('session_datetime', { ascending: false }).limit(200),
      supabase.from('users').select('id, name, reg_no, team_id').eq('batch_id', batch.id).eq('role_label', 'Student').order('reg_no'),
    ]).then(([sessionRows, studentRows]) => {
      const problem = sessionRows.error ?? studentRows.error
      if (problem) failure(problem)
      setStudents(studentRows.data ?? [])
      setSessions(sessionRows.data ?? [])
    })
  }, [supabase, batch.id, failure])

  // Unless one is chosen, the session that started last is the one to mark.
  const [now] = useState(() => Date.now())
  const current = sessions?.find((row) => row.id === wanted) ?? sessions?.find((row) => new Date(row.session_datetime).getTime() <= now) ?? sessions?.at(-1)
  const expected = students.filter((student) => !current?.target_team_ids?.length || (student.team_id && current.target_team_ids.includes(student.team_id)))

  return (
    <>
      <PageHeader title="Attendance" description={`Who came to a session of batch ${batch.batch_code}. Excused students are left out of the percentage.`} />
      <Notice notice={notice} onClose={clear} />
      {!sessions ? <div className="h-64 animate-pulse rounded-2xl border border-border-light bg-white" />
        : !current ? <EmptyState>No sessions yet. <Link href="/admin/sessions" className="font-bold text-brand hover:underline">Plan the first one</Link>.</EmptyState> : (
          <>
            <Field label="Session" className="max-w-xl">
              <select value={current.id} onChange={(event) => router.replace(`/admin/attendance?session=${event.target.value}`)} className={inputClass}>
                {sessions.map((row) => <option key={row.id} value={row.id}>{formatDateTime(row.session_datetime)} · {row.topic}</option>)}
              </select>
            </Field>
            <Register key={current.id} session={current} students={expected} />
          </>
        )}
    </>
  )
}

function Register({ session, students }: { session: SessionRow; students: Student[] }) {
  const supabase = useMemo(() => createClient(), [])
  const { id: actorId } = useSession()
  const { identity } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [saved, setSaved] = useState<Marks | null>(null)
  const [marks, setMarks] = useState<Marks>({})
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const locked = Boolean(session.is_locked)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('placement_attendance').select('user_id, status').eq('session_id', session.id)
    if (error) return failure(error)
    const loaded = Object.fromEntries(data.map((row) => [row.user_id, row.status as Status]))
    setSaved(loaded)
    setMarks(loaded)
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  const count = (status: Status) => students.filter((student) => marks[student.id] === status).length
  const unmarked = students.filter((student) => !marks[student.id]).length
  const changed = students.filter((student) => marks[student.id] && marks[student.id] !== saved?.[student.id])
  const term = query.trim().toLowerCase()
  const shown = students.filter((student) => `${student.name} ${student.reg_no}`.toLowerCase().includes(term))

  async function save() {
    setBusy(true)
    const { error } = await supabase.from('placement_attendance').upsert(changed.map((student) => ({
      session_id: session.id, user_id: student.id, status: marks[student.id], marked_by: actorId, marked_at: new Date().toISOString(),
    })), { onConflict: 'session_id,user_id' })
    setBusy(false)
    if (error) return failure(error)
    setSaved(marks)
    success(`Saved for ${changed.length} ${changed.length === 1 ? 'student' : 'students'}.`)
  }

  if (!saved) return <><Notice notice={notice} onClose={clear} />{!notice && <div className="h-64 animate-pulse rounded-2xl border border-border-light bg-white" />}</>
  if (!students.length) return <EmptyState>Nobody in this batch has signed in yet, so there is nobody to mark.</EmptyState>
  return (
    <Card className="!p-0">
      <div className="space-y-3 border-b border-border-light p-4">
        <Notice notice={notice} onClose={clear} />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:max-w-xs"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or number" aria-label="Search students" className={`${inputClass} pl-9`} /></div>
          <p className="text-[13px] font-semibold text-text-muted">{count('present')} present · {count('absent')} absent · {count('excused')} excused{unmarked > 0 && ` · ${unmarked} not marked`}</p>
          <div className="flex flex-wrap gap-2 lg:ml-auto">
            {!locked && unmarked > 0 && <Button variant="secondary" onClick={() => setMarks({ ...Object.fromEntries(students.map((student) => [student.id, 'present' as const])), ...marks })}>Mark the rest present</Button>}
            <Button variant="secondary" onClick={() => downloadCsv(`attendance-${session.session_datetime.slice(0, 10)}.csv`, [[identity.register_number_label, 'Name', 'Attendance', 'Session', 'Date'], ...students.map((student) => [student.reg_no, student.name, marks[student.id] ?? 'not marked', session.topic, formatDateTime(session.session_datetime)])])}><Download className="h-4 w-4" /> Export</Button>
          </div>
        </div>
        {locked && <p className="flex items-center gap-2 text-[13px] font-semibold text-text-muted"><Lock className="h-4 w-4" /> This register is locked. Unlock it under Sessions to change it.</p>}
      </div>
      <ul className="divide-y divide-border-light">
        {shown.map((student) => (
          <li key={student.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{student.name}</p><p className="font-mono text-xs text-text-muted">{student.reg_no}</p></div>
            <div role="radiogroup" aria-label={`Attendance of ${student.name}`} className="grid grid-cols-3 rounded-xl bg-black/[.04] p-1 sm:w-72">
              {STATUSES.map((status) => (
                <button key={status.value} type="button" role="radio" aria-checked={marks[student.id] === status.value} disabled={locked} onClick={() => setMarks((current) => ({ ...current, [student.id]: status.value }))} className={`h-9 rounded-lg text-[13px] font-bold transition-colors disabled:cursor-not-allowed ${marks[student.id] === status.value ? status.active : 'text-text-muted hover:text-text-main'}`}>{status.label}</button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {!locked && (
        <div className="sticky bottom-0 flex items-center justify-between gap-3 rounded-b-2xl border-t border-border-light bg-white p-4">
          <p className="text-[13px] text-text-muted">{changed.length ? `${changed.length} not saved yet` : 'Everything is saved'}</p>
          <Button busy={busy} disabled={!changed.length} onClick={() => void save()}>Save attendance</Button>
        </div>
      )}
    </Card>
  )
}
