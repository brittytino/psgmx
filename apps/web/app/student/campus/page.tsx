'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Loading, Modal, Notice, PageHeader, Progress, Stat, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { formatDateTime } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Subject { course_code: string; course_title: string; total_hours: number; total_present: number; percentage: number; can_bunk: number; classes_to_attend: number }
interface Attendance { subjects?: Subject[]; summary?: { total_hours: number; total_present: number; overall_percentage: number } }
interface Timetable { headers?: string[]; rows?: string[][] }

const classes = (count: number) => `${count} ${count === 1 ? 'class' : 'classes'}`

/** Class attendance and timetable from the college portal, fetched by the eCampus service. */
export default function CampusPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [row, setRow] = useState<{ data: Attendance; synced_at: string } | null>(null)
  const [timetable, setTimetable] = useState<Timetable | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [password, setPassword] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [attendance, week] = await Promise.all([
      supabase.from('ecampus_attendance').select('data, synced_at').eq('reg_no', session.regNo ?? '').maybeSingle(),
      supabase.from('ecampus_weekly_timetable').select('data').eq('reg_no', session.regNo ?? '').maybeSingle(),
    ])
    if (attendance.error) failure('Your attendance could not be loaded. Try again.')
    setRow(attendance.data as unknown as typeof row)
    setTimetable(week.data?.data as Timetable | null ?? null)
    setLoaded(true)
  }, [supabase, session.regNo, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function sync() {
    setSyncing(true)
    clear()
    const response = await fetch('/api/ecampus/sync', { method: 'POST' }).catch(() => null)
    if (response?.ok) {
      await load()
      success('Up to date.')
    } else {
      if (response?.status === 422) setPassword('')
      failure((await response?.json().catch(() => null))?.error ?? 'The server could not be reached.')
    }
    setSyncing(false)
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault()
    const { error } = await supabase.rpc('set_ecampus_password', { p_password: password ?? '' })
    setPassword(null)
    if (error) return failure('The password could not be saved.')
    await sync()
  }

  if (!loaded) return <Loading />
  const summary = row?.data.summary
  const subjects = row?.data.subjects ?? []
  return (
    <>
      <PageHeader title="Class attendance" pose="checklist" description={row ? `From your college portal, ${formatDateTime(row.synced_at)}.` : 'From your college portal.'}>
        <Button busy={syncing} onClick={() => void sync()}>{!syncing && <RefreshCw className="h-4 w-4" />} Refresh</Button>
        <Button variant="secondary" onClick={() => setPassword('')}>Portal password</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />

      {!row && <EmptyState title="Nothing here yet" pose="checklist" action={<Button busy={syncing} onClick={() => void sync()}>Fetch my attendance</Button>}>Your subjects, attendance and timetable appear after the first refresh.</EmptyState>}
      {summary && (
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Overall" value={`${summary.overall_percentage.toFixed(1)}%`} hint={summary.overall_percentage >= 75 ? 'Above 75%' : 'Below 75%'} />
          <Stat label="Hours attended" value={summary.total_present} hint={`of ${summary.total_hours}`} />
        </div>
      )}
      {subjects.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2">
          {subjects.map((subject) => (
            <li key={subject.course_code} className="rounded-2xl border border-border-light bg-white p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h2 className="text-base">{subject.course_title || subject.course_code}</h2><p className="mt-0.5 text-sm text-text-muted">{subject.total_present} of {subject.total_hours} hours</p></div>
                <span className="font-heading text-xl font-bold tabular-nums">{Math.round(subject.percentage)}%</span>
              </div>
              <div className="my-3"><Progress value={subject.percentage} label={`Attendance in ${subject.course_title}`} /></div>
              {subject.classes_to_attend > 0 ? <Badge tone="bad">Attend the next {classes(subject.classes_to_attend)}</Badge>
                : subject.can_bunk > 0 ? <Badge tone="good">You can miss {classes(subject.can_bunk)}</Badge>
                  : <Badge tone="warn">Do not miss the next class</Badge>}
            </li>
          ))}
        </ul>
      )}
      {timetable?.headers?.length && timetable.rows?.length ? (
        <Card title="This week">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Timetable">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead><tr>{timetable.headers.map((header, index) => <th key={index} className="border-b border-border-light p-2.5 font-bold">{header}</th>)}</tr></thead>
              <tbody>{timetable.rows.map((cells, line) => <tr key={line}>{timetable.headers?.map((_, index) => <td key={index} className="border-b border-border-light p-2.5 align-top text-text-muted">{cells[index] ?? ''}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {password !== null && (
        <Modal title="Portal password" onClose={() => setPassword(null)}>
          <form onSubmit={savePassword} className="space-y-5">
            <Field label="Password of your college portal" hint="Stored encrypted and used only to fetch your own data. Save an empty field to remove it.">
              <input type="password" autoFocus autoComplete="off" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />
            </Field>
            <Button type="submit" className="w-full">Save and refresh</Button>
          </form>
        </Modal>
      )}
    </>
  )
}
