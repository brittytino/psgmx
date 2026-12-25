'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { CalendarClock, Check, ChevronRight, Clock, MapPin } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Loading, Notice, PageHeader, Stat, Tabs, useNotice } from '@/components/kit'
import { MarksDialog } from '@/components/student/MarksDialog'
import { usePlacements } from '@/components/student/use-placements'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { formatDay } from '@/lib/dates'
import { isOpen, payText, statusText, timeLeft, type Company } from '@/lib/placements'
import { createClient } from '@/lib/supabase/client'

type Tab = 'open' | 'mine' | 'past'
interface Summary { students: number; companies: number; placed: number; highest: number | null; median: number | null }

export default function CompaniesPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { placements } = useSettings()
  const { notice, success, clear } = useNotice()
  const { data, error, reload } = usePlacements()
  const [tab, setTab] = useState<Tab>('open')
  const [editing, setEditing] = useState(false)
  const [summary, setSummary] = useState<Summary | null>(null)

  useEffect(() => {
    if (session.batchId) void supabase.rpc('placement_summary', { p_batch_id: session.batchId }).then(({ data: numbers }) => setSummary(numbers as unknown as Summary | null))
  }, [supabase, session.batchId])

  if (!data) return <Loading />
  const { companies, applications, problems, profile } = data
  const active = (company: Company) => { const own = applications.get(company.id); return own && own.status !== 'withdrawn' ? own : undefined }
  const byDeadline = (a: Company, b: Company) => (a.apply_by ?? '9').localeCompare(b.apply_by ?? '9')
  const newest = (a: Company, b: Company) => (b.visit_date ?? b.created_at).localeCompare(a.visit_date ?? a.created_at)
  const lists: Record<Tab, Company[]> = {
    // What you can apply to comes first.
    open: companies.filter((company) => isOpen(company) && !active(company)).sort((a, b) => Number((problems.get(a.id)?.length ?? 1) > 0) - Number((problems.get(b.id)?.length ?? 1) > 0) || byDeadline(a, b)),
    mine: companies.filter(active).sort((a, b) => Number(['selected', 'not_selected'].includes(active(a)!.status)) - Number(['selected', 'not_selected'].includes(active(b)!.status)) || newest(a, b)),
    past: companies.filter((company) => !isOpen(company) && !active(company)).sort(newest),
  }
  const incomplete = !profile || profile.grade === null || profile.backlogs === null
  const empty: Record<Tab, [string, string]> = {
    open: ['No company is open right now', 'You hear about it here as soon as your placement team adds one. Until then, keep practising.'],
    mine: ['You have not applied yet', 'Companies you apply to appear here, with every round and result.'],
    past: ['Nothing here yet', 'Companies that already came to your batch appear here.'],
  }

  return (
    <>
      <PageHeader title="Companies" description="See who is coming, whether you can apply, and how it is going.">
        <Button variant={incomplete ? 'primary' : 'secondary'} onClick={() => setEditing(true)}>{incomplete ? 'Add my marks' : 'My marks'}</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {error && <Notice notice={{ tone: 'error', text: 'Some things could not be loaded. Check your connection and refresh.' }} onClose={() => void reload()} />}
      {incomplete && companies.length > 0 && <Card title="Add your marks first" description="With them we can tell you right away which companies you can apply to. It takes one minute.">{null}</Card>}
      {profile && !incomplete && placements.checked_marks_only && !profile.verified_at && <Card title="Your marks are waiting for a check" description="Your placement team compares them with your mark sheets. After that you can apply.">{null}</Card>}

      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'open', label: 'Open', count: lists.open.length }, { id: 'mine', label: 'My applications', count: lists.mine.length }, { id: 'past', label: 'Past', count: lists.past.length }]} />

      {!lists[tab].length ? <EmptyState title={empty[tab][0]} pose="work">{empty[tab][1]}</EmptyState> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {lists[tab].map((company) => {
            const own = active(company)
            const reasons = problems.get(company.id) ?? []
            const pay = payText(company, placements.pay_unit)
            const left = isOpen(company) && !own ? timeLeft(company.apply_by) : ''
            const status = own && statusText(own, company.rounds)
            return (
              <li key={company.id}>
                <Link href={`/student/companies/${company.id}`} className="flex h-full flex-col gap-3 rounded-2xl border border-border-light bg-white p-5 transition-colors hover:border-brand-300 focus-visible:outline-2 focus-visible:outline-brand">
                  <span className="flex items-start gap-3">
                    <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-100 font-heading text-xl font-bold text-brand-800">{company.name.charAt(0).toUpperCase()}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-heading text-lg font-bold leading-6 text-text-main">{company.name}</span>
                      <span className="mt-0.5 block break-words text-sm text-text-muted">{company.roles_offered.join(', ') || 'Role to be announced'}</span>
                    </span>
                    <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" />
                  </span>
                  {pay && <span className="text-[15px] font-bold text-text-main">{pay}</span>}
                  <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-muted">
                    {company.visit_date && <span className="flex items-center gap-1.5"><CalendarClock className="h-4 w-4" aria-hidden="true" />{formatDay(company.visit_date)}</span>}
                    {company.location && <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden="true" />{company.location}</span>}
                  </span>
                  <span className="mt-auto flex flex-wrap gap-2 pt-1">
                    {status ? <Badge tone={status.tone}>{status.label}</Badge>
                      : company.status === 'cancelled' ? <Badge>Cancelled</Badge>
                      : !isOpen(company) ? <Badge>Closed</Badge>
                      : reasons.length === 0 ? <Badge tone="good"><Check className="h-3.5 w-3.5" aria-hidden="true" />You can apply</Badge>
                      : reasons.every((reason) => reason.startsWith('Add your')) ? <Badge tone="warn">Add your marks</Badge>
                      : <Badge>You cannot apply</Badge>}
                    {left && <Badge tone="warn"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{left}</Badge>}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {summary && summary.placed > 0 && (
        <section>
          <h2 className="mb-3 text-xl">Your batch so far</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Placed" value={summary.placed} hint={`of ${summary.students} students`} />
            <Stat label="Companies" value={summary.companies} />
            {summary.highest !== null && <Stat label="Highest pay" value={Number(summary.highest)} hint={placements.pay_unit} />}
            {summary.median !== null && <Stat label="Median pay" value={Number(summary.median)} hint={placements.pay_unit} />}
          </div>
        </section>
      )}
      {editing && <MarksDialog profile={profile} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); success('Your marks are saved.'); void reload() }} />}
    </>
  )
}
