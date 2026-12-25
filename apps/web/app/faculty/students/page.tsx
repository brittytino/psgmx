'use client'

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Avatar from '@/components/basic/Avatar'
import { Badge, Button, Card, EmptyState, Loading, Notice, PageHeader, SearchInput, Stat, Tabs, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { createClient } from '@/lib/supabase/client'

interface Student { id: string; name: string; email: string; regNo: string; batch: string; section: string | null; score: number | null }

function band(score: number | null): { label: string; tone: 'neutral' | 'good' | 'warn' | 'bad' } {
  if (score === null) return { label: 'No score yet', tone: 'neutral' }
  if (score >= 80) return { label: 'Strong', tone: 'good' }
  if (score >= 60) return { label: 'Getting there', tone: 'neutral' }
  if (score >= 40) return { label: 'Needs attention', tone: 'warn' }
  return { label: 'Needs help', tone: 'bad' }
}

export default function FacultyStudentsPage() {
  return <Suspense><Students /></Suspense>
}

function Students() {
  const supabase = useMemo(() => createClient(), [])
  const { notice, failure, clear } = useNotice()
  const [students, setStudents] = useState<Student[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [batch, setBatch] = useState('all')
  const [view, setView] = useState<'all' | 'low'>(useSearchParams().has('low') ? 'low' : 'all')

  const load = useCallback(async () => {
    const { data: rows, error } = await supabase.from('users').select('id, name, email, reg_no, batch, batches(batch_code)').eq('role_label', 'Student').order('reg_no')
    setFailed(Boolean(error))
    if (error) {
      setStudents([])
      return failure('The students could not be loaded. Try again.')
    }
    const { data: scores, error: scoreError } = rows.length
      ? await supabase.from('current_readiness_scores').select('user_id, score').in('user_id', rows.map((row) => row.id))
      : { data: [], error: null }
    if (scoreError) failure('The readiness scores could not be loaded. Refresh to try again.')
    const byStudent = new Map((scores ?? []).map((row) => [row.user_id, Number(row.score)]))
    setStudents(rows.map((row) => {
      const own = Array.isArray(row.batches) ? row.batches[0] : row.batches
      return { id: row.id, name: row.name, email: row.email, regNo: row.reg_no, batch: own?.batch_code ?? 'No batch', section: row.batch, score: byStudent.get(row.id) ?? null }
    }))
  }, [supabase, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  if (!students) return <Loading />

  const isLow = (student: Student) => student.score !== null && student.score < 40
  const measured = students.filter((student) => student.score !== null)
  const low = students.filter(isLow).length
  const batches = [...new Set(students.map((student) => student.batch))].sort()
  const shown = students.filter((student) =>
    `${student.name} ${student.regNo} ${student.email}`.toLowerCase().includes(query.trim().toLowerCase())
    && (batch === 'all' || student.batch === batch)
    && (view === 'all' || isLow(student)))

  return (
    <>
      <PageHeader title="Students" description="See how ready each student is for placements, and who needs help." />
      <Notice notice={notice} onClose={clear} />
      {failed ? <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button> : !students.length ? (
        <EmptyState title="No students yet">Students appear here after they sign in for the first time.</EmptyState>
      ) : (
        <>
          {measured.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Strong" value={measured.filter((student) => (student.score ?? 0) >= 80).length} hint="80 or more" />
              <Stat label="With a score" value={measured.length} hint={`of ${students.length} students`} />
            </div>
          )}
          <Tabs value={view} onChange={setView} tabs={[{ id: 'all', label: 'Everyone', count: students.length }, { id: 'low', label: 'Needs help', count: low }]} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <SearchInput label="Search name, number or email" value={query} onChange={(event) => setQuery(event.target.value)} />
            {batches.length > 1 && (
              <select aria-label="Batch" value={batch} onChange={(event) => setBatch(event.target.value)} className={`${inputClass} sm:w-auto`}>
                <option value="all">All batches</option>{batches.map((code) => <option key={code}>{code}</option>)}
              </select>
            )}
          </div>
          {!shown.length ? <EmptyState>{view === 'low' && !query ? 'No student has a score below 40.' : 'Nobody matches this search.'}</EmptyState> : (
            <Card className="!p-0">
              <ul className="divide-y divide-border-light">
                {shown.map((student) => (
                  <li key={student.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    <Avatar name={student.name} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{student.name}</p>
                      <p className="truncate text-sm text-text-muted">{student.regNo}, {[student.batch, student.section].filter(Boolean).join(' ')}</p>
                      <p className="hidden truncate text-sm text-text-muted sm:block">{student.email}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4">
                      {student.score !== null && <span className="font-heading font-bold tabular-nums">{Math.round(student.score)}<span className="text-sm text-text-muted"> / 100</span></span>}
                      <Badge tone={band(student.score).tone}>{band(student.score).label}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </>
  )
}
