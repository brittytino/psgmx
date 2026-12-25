'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Activity, AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Circle, TrendingUp, Users } from 'lucide-react'
import { WithBatch, type Batch } from '@/components/admin/active-batch'
import { Button, Card, PageHeader } from '@/components/kit'
import { usePulse } from '@/components/admin/use-pulse'
import { useSession } from '@/components/portal/session-context'
import { navigationFor } from '@/components/portal/navigation'
import { useSettings } from '@/components/providers/settings-provider'
import { greetingName } from '@/lib/names'
import { createClient } from '@/lib/supabase/client'

export default function AdminOverviewPage() {
  return <WithBatch>{(batch) => <Overview batch={batch} />}</WithBatch>
}

const BANDS = [['strong', 'Strong', 'bg-emerald-600'], ['building', 'Building', 'bg-sky-600'], ['needs_attention', 'Needs attention', 'bg-amber-500'], ['at_risk', 'At risk', 'bg-red-500']] as const

function Overview({ batch }: { batch: Batch }) {
  const session = useSession()
  const { can } = useMemo(() => ({ can: (permission: string) => session.isSuperadmin || session.permissions.includes(permission) }), [session])
  const firstName = greetingName(session.name)
  return (
    <>
      <PageHeader title={`Hello, ${firstName}`} description={`Batch ${batch.batch_code} at a glance.`} />
      {session.isSuperadmin && <GettingStarted batch={batch} />}
      {can('view_batch_analytics') ? <Figures batch={batch} /> : <Shortcuts />}
    </>
  )
}

function Figures({ batch }: { batch: Batch }) {
  const { data, error, reload } = usePulse(batch.id)
  if (error) return <Card><p role="alert" className="text-sm font-semibold text-red-700">{error}</p><Button variant="secondary" className="mt-4" onClick={() => void reload()}>Try again</Button></Card>
  if (!data) return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">{[0, 1, 2, 3].map((item) => <div key={item} className="h-32 animate-pulse rounded-2xl border border-border-light bg-white" />)}</div>

  const measured = Object.values(data.bandCounts).reduce((sum, count) => sum + count, 0)
  const figures = [
    { label: 'Students signed in', value: data.totalStudents, note: `${data.activeThisWeekPct}% active this week`, icon: Users, href: '/admin/members' },
    { label: 'Preparation score', value: data.avgReadinessScore ?? '—', note: data.avgReadinessScore === null ? 'No activity measured yet' : 'Batch average out of 100', icon: Activity, href: '/admin/pulse' },
    { label: 'Session attendance', value: data.avgAttendance === null ? '—' : `${Math.round(data.avgAttendance)}%`, note: 'Of sessions with a register', icon: TrendingUp, href: '/admin/reports' },
    { label: 'Upcoming sessions', value: data.upcomingSessions, note: 'Planned for this batch', icon: CalendarClock, href: '/admin/sessions' },
  ]
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {figures.map((figure) => (
          <Link key={figure.label} href={figure.href} className="group rounded-2xl border border-border-light bg-white p-5 transition-colors hover:border-brand/40">
            <p className="flex items-center gap-2 text-[13px] font-bold text-text-muted"><figure.icon className="h-4 w-4 text-brand" /> {figure.label}</p>
            <p className="mt-3 text-3xl font-black text-text-main">{figure.value}</p>
            <p className="mt-1 text-xs text-text-muted">{figure.note}</p>
          </Link>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card title="How prepared the batch is" description="Counts only. Individual scores are shown to the student and to faculty.">
          {!measured ? <p className="text-sm text-text-muted">Scores appear once students practise, attend sessions or finish tasks.</p> : (
            <dl className="space-y-4">
              {BANDS.map(([key, label, colour]) => (
                <div key={key}>
                  <div className="mb-1.5 flex justify-between text-sm"><dt className="font-semibold text-text-muted">{label}</dt><dd className="font-black">{data.bandCounts[key]}</dd></div>
                  <div className="h-2 overflow-hidden rounded-full bg-black/[.05]"><div className={`h-full rounded-full ${colour}`} style={{ width: `${(data.bandCounts[key] / measured) * 100}%` }} /></div>
                </div>
              ))}
            </dl>
          )}
        </Card>
        <Card title="Signals">
          <ul className="space-y-4 text-sm">
            <li className="flex gap-3"><AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" /><span><strong>{data.declineSignalCount}</strong> {data.declineSignalCount === 1 ? 'student has' : 'students have'} dropped by 5 points or more this week. Faculty can see who.</span></li>
            <li className="flex gap-3"><AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" /><span><strong>{data.flaggedAttempts}</strong> mock exam {data.flaggedAttempts === 1 ? 'attempt was' : 'attempts were'} flagged for review.</span></li>
          </ul>
        </Card>
      </div>
    </>
  )
}

/** For coordinators who may not see figures: their pages instead of an empty screen. */
function Shortcuts() {
  const session = useSession()
  const settings = useSettings()
  const items = navigationFor('admin', session, settings).flatMap((group) => group.items).filter((item) => item.href !== '/admin')
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-2xl border border-border-light bg-white p-5 font-bold hover:border-brand/40">
          <item.icon className="h-5 w-5 text-brand" /> {item.name} <ArrowRight className="ml-auto h-4 w-4 text-text-muted" />
        </Link>
      ))}
    </div>
  )
}

/** What is left to do before a batch can work with the platform. Disappears when done. */
function GettingStarted({ batch }: { batch: Batch }) {
  const supabase = useMemo(() => createClient(), [])
  const settings = useSettings()
  const [steps, setSteps] = useState<Array<{ label: string; hint: string; href: string; done: boolean }>>([])

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10)
    const count = async (request: PromiseLike<{ count: number | null }>) => (await request).count ?? 0
    void Promise.all([
      count(supabase.from('whitelist').select('email', { count: 'exact', head: true }).eq('batch_id', batch.id)),
      count(supabase.from('users').select('id', { count: 'exact', head: true }).or('roles->>isCoordinator.eq.true')),
      count(supabase.from('teams').select('id', { count: 'exact', head: true }).eq('batch_id', batch.id)),
      count(supabase.from('daily_tasks').select('id', { count: 'exact', head: true }).eq('batch_id', batch.id).gte('date', today)),
      count(supabase.from('placement_sessions').select('id', { count: 'exact', head: true }).eq('batch_id', batch.id)),
      count(supabase.from('announcements').select('id', { count: 'exact', head: true }).eq('batch_id', batch.id)),
    ]).then(([members, admins, squads, tasks, sessions, announcements]) => {
      const named = settings.institution.name !== ''
      setSteps([
        { label: 'Add your college’s name, logo and colour', hint: 'Settings', href: '/admin/settings', done: named },
        { label: 'Import the students of this batch', hint: 'Members', href: '/admin/members', done: members > 1 },
        { label: 'Appoint coordinators as admins', hint: 'Admins', href: '/admin/roles', done: admins > 0 },
        ...(settings.features.squads ? [{ label: 'Create squads', hint: 'Squads & mentors', href: '/admin/squads', done: squads > 0 }] : []),
        ...(settings.features.tasks ? [{ label: 'Publish the first daily task', hint: 'Daily tasks', href: '/admin/tasks', done: tasks > 0 }] : []),
        { label: 'Plan the first session', hint: 'Sessions', href: '/admin/sessions', done: sessions > 0 },
        ...(settings.features.announcements ? [{ label: 'Welcome everyone with an announcement', hint: 'Announcements', href: '/admin/announcements', done: announcements > 0 }] : []),
      ])
    })
  }, [supabase, batch.id, settings])

  // Tasks are published daily, so an empty day alone does not bring the list back.
  const open = steps.filter((step) => !step.done)
  if (!open.length || (open.length === 1 && open[0].href === '/admin/tasks')) return null
  return (
    <Card title="Get this batch started" description={`${steps.length - open.length} of ${steps.length} done.`}>
      <ul className="grid gap-x-6 sm:grid-cols-2">
        {steps.map((step) => (
          <li key={step.href}>
            <Link href={step.href} className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm hover:bg-black/[.02]">
              {step.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : <Circle className="h-5 w-5 shrink-0 text-text-muted" />}
              <span className={step.done ? 'text-text-muted line-through' : 'font-bold'}>{step.label}</span>
              {!step.done && <ArrowRight className="ml-auto h-4 w-4 text-brand" />}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
