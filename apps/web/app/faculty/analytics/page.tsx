'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Loading, Notice, PageHeader, Progress, SearchInput, Stat, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { downloadCsv } from '@/lib/csv'
import { localDay } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Batch { id: string; batch_code: string; status: string }
interface Student { id: string; name: string; regNo: string; readiness: number | null; attendance: number | null; practised: boolean }
interface Report { students: Student[]; projects: number; projectsDone: number; leetcode: number }

const average = (values: Array<number | null>) => {
  const known = values.filter((value): value is number => value !== null)
  return known.length ? Math.round(known.reduce((sum, value) => sum + value, 0) / known.length) : null
}

export default function FacultyAnalyticsPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { features } = useSettings()
  const { notice, failure, clear } = useNotice()
  const [batches, setBatches] = useState<Batch[] | null>(null)
  const [batchId, setBatchId] = useState('')
  const [report, setReport] = useState<Report | null>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    void supabase.from('batches').select('id, batch_code, status').order('start_year', { ascending: false }).then(({ data, error }) => {
      if (error) failure('The batches could not be loaded. Refresh to try again.')
      const all = data ?? []
      setBatches(all)
      // Their own batch first, then the final year, then the junior year.
      const first = all.find((batch) => batch.id === session.batchId) ?? all.find((batch) => batch.status === 'active_senior') ?? all.find((batch) => batch.status === 'active_junior') ?? all[0]
      setBatchId(first?.id ?? '')
    })
  }, [supabase, session.batchId, failure])

  const load = useCallback(async (id: string, isCurrent: () => boolean) => {
    const [people, projects, scores, attendance, leetcode, practice] = await Promise.all([
      supabase.from('users').select('id, name, reg_no, leetcode_username').eq('batch_id', id).eq('role_label', 'Student').order('reg_no'),
      supabase.from('fyp_projects').select('status').eq('batch_id', id),
      supabase.from('current_readiness_scores').select('user_id, score'),
      supabase.from('placement_attendance_summary').select('user_id, attendance_pct').eq('batch_id', id),
      supabase.from('leetcode_stats').select('username, total_solved'),
      supabase.from('daily_five_attempts').select('user_id').gte('attempt_date', localDay(new Date(Date.now() - 7 * 86_400_000))),
    ])
    if (!isCurrent()) return
    if ([people, projects, scores, attendance, leetcode, practice].some((answer) => answer.error)) failure('Some numbers could not be loaded. Refresh to try again.')
    const score = new Map((scores.data ?? []).map((row) => [row.user_id, Number(row.score ?? 0)]))
    const present = new Map((attendance.data ?? []).map((row) => [row.user_id, Number(row.attendance_pct ?? 0)]))
    const solved = new Map((leetcode.data ?? []).map((row) => [row.username.toLowerCase(), Number(row.total_solved ?? 0)]))
    const practised = new Set((practice.data ?? []).map((row) => row.user_id))
    const students = people.data ?? []
    setReport({
      students: students.map((row) => ({ id: row.id, name: row.name || '—', regNo: row.reg_no || '—', readiness: score.get(row.id) ?? null, attendance: present.get(row.id) ?? null, practised: practised.has(row.id) })),
      projects: (projects.data ?? []).filter((row) => ['proposal', 'in_progress'].includes(row.status)).length,
      projectsDone: (projects.data ?? []).filter((row) => row.status === 'completed').length,
      leetcode: students.reduce((sum, row) => sum + (solved.get(row.leetcode_username?.trim().toLowerCase() ?? '') ?? 0), 0),
    })
  }, [supabase, failure])

  useEffect(() => {
    if (!batchId) return
    let current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
    void load(batchId, () => current)
    return () => { current = false }
  }, [batchId, load])

  if (!batches) return <Loading />

  const batch = batches.find((entry) => entry.id === batchId)
  const students = report?.students ?? []
  // A score of 0 means the student has not done anything yet.
  const readiness = average(students.map((student) => student.readiness || null))
  const attendance = average(students.map((student) => student.attendance))
  const active = students.filter((student) => student.practised).length
  const term = query.trim().toLowerCase()
  const shown = students.filter((student) => `${student.name} ${student.regNo}`.toLowerCase().includes(term))

  function exportCsv() {
    downloadCsv(`analytics-${batch?.batch_code ?? 'batch'}-${localDay()}.csv`, [
      ['reg_no', 'name', 'readiness_score', 'attendance_pct', 'daily_five_this_week'],
      ...students.map((student) => [student.regNo, student.name, student.readiness?.toFixed(0), student.attendance?.toFixed(0), student.practised ? 1 : 0]),
    ])
  }

  return (
    <>
      <PageHeader title="Analytics" description="How one batch is doing: readiness, attendance and daily practice.">
        <Button variant="secondary" onClick={exportCsv} disabled={!students.length}><Download className="h-4 w-4" /> Export</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {batches.length > 1 && (
        <select aria-label="Batch" value={batchId} onChange={(event) => { setReport(null); setBatchId(event.target.value) }} className={`${inputClass} font-bold sm:!w-auto`}>
          {batches.map((entry) => <option key={entry.id} value={entry.id}>Batch {entry.batch_code}{entry.status === 'graduated' ? ' (graduated)' : ''}</option>)}
        </select>
      )}
      {!batches.length ? <EmptyState title="No batches yet">Numbers appear here after the placement team creates a batch.</EmptyState> : !report ? <Loading /> : !students.length ? (
        <EmptyState title="No students yet">Students of batch {batch?.batch_code} appear here after they sign in.</EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Stat label="Students" value={students.length} />
            {readiness !== null && <Stat label="Average readiness" value={readiness} hint="Out of 100" />}
            {attendance !== null && <Stat label="Average attendance" value={`${attendance}%`} hint="Placement sessions" />}
            {features.daily_five && active > 0 && <Stat label="Did a Daily Five" value={active} hint="Students, last 7 days" />}
            {features.leetcode && report.leetcode > 0 && <Stat label="LeetCode solved" value={report.leetcode} hint="Whole batch" />}
            {features.fyp && report.projects + report.projectsDone > 0 && <Stat label="Open projects" value={report.projects} hint={`${report.projectsDone} completed`} />}
          </div>
          <SearchInput label="Search name or number" value={query} onChange={(event) => setQuery(event.target.value)} />
          {!shown.length ? <EmptyState>Nobody matches this search.</EmptyState> : (
            <Card className="!p-0">
              <ul className="divide-y divide-border-light">
                {shown.map((student) => (
                  <li key={student.id} className="grid gap-3 px-4 py-4 sm:grid-cols-[1fr_12rem_6rem_8rem] sm:items-center sm:px-5">
                    <div className="min-w-0"><p className="truncate font-bold">{student.name}</p><p className="text-sm text-text-muted">{student.regNo}</p></div>
                    <div>
                      <p className="mb-1.5 flex justify-between text-sm"><span className="text-text-muted">Readiness</span><strong>{student.readiness === null ? 'No score yet' : Math.round(student.readiness)}</strong></p>
                      {student.readiness !== null && <Progress value={student.readiness} label={`Readiness of ${student.name}`} />}
                    </div>
                    <p className="flex justify-between text-sm sm:block"><span className="text-text-muted">Attendance</span><strong className="sm:block">{student.attendance === null ? '—' : `${Math.round(student.attendance)}%`}</strong></p>
                    {features.daily_five && <div className="sm:text-right"><Badge tone={student.practised ? 'good' : 'neutral'}>{student.practised ? 'Practised' : 'Not this week'}</Badge></div>}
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
