'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarClock, ChevronRight, Pencil, Plus } from 'lucide-react'
import type { Batch } from '@/components/admin/active-batch'
import { Badge, Button, Card, EmptyState, Loading, Modal, Notice, PageHeader, Stat, Tabs, useNotice } from '@/components/kit'
import { useSettings } from '@/components/providers/settings-provider'
import { formatDateTime, formatDay } from '@/lib/dates'
import { isOpen, payText, type Company } from '@/lib/placements'
import { createClient } from '@/lib/supabase/client'
import { Applicants } from './Applicants'
import { CompanyDialog } from './CompanyDialog'
import { MarksCheck } from './MarksCheck'

type Tab = 'open' | 'drafts' | 'finished' | 'marks'
interface Summary { students: number; companies: number; offers: number; placed: number; highest: number | null; median: number | null }

const STATE = (company: Company) => (company.status === 'draft' ? { label: 'Draft', tone: 'neutral' as const }
  : company.status === 'cancelled' ? { label: 'Cancelled', tone: 'neutral' as const }
  : company.status === 'closed' ? { label: 'Finished', tone: 'neutral' as const }
  : isOpen(company) ? { label: 'Open', tone: 'good' as const } : { label: 'Rounds running', tone: 'brand' as const })

/** Company visits of one batch, for the placement team and faculty. */
export function DriveManager({ batch }: { batch: Batch }) {
  const supabase = useMemo(() => createClient(), [])
  const { placements } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [companies, setCompanies] = useState<Company[] | null>(null)
  const [counts, setCounts] = useState<Map<string, { applied: number; selected: number }>>(new Map())
  const [summary, setSummary] = useState<Summary | null>(null)
  const [tab, setTab] = useState<Tab>('open')
  const [editing, setEditing] = useState<Partial<Company> | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [ending, setEnding] = useState<{ company: Company; to: 'closed' | 'cancelled' } | null>(null)

  const load = useCallback(async () => {
    const [list, applications, numbers] = await Promise.all([
      supabase.from('companies').select('*').eq('batch_id', batch.id).order('visit_date', { ascending: false, nullsFirst: true }),
      supabase.rpc('drive_counts', { p_batch_id: batch.id }),
      supabase.rpc('placement_summary', { p_batch_id: batch.id }),
    ])
    if (list.error || applications.error) failure('The companies could not be loaded. Check your connection and refresh.')
    setCounts(new Map((applications.data ?? []).map((row) => [row.company_id, row])))
    setSummary(numbers.data as unknown as Summary | null)
    setCompanies((list.data ?? []) as unknown as Company[])
  }, [supabase, batch.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function setStatus(company: Company, status: Company['status'], message: string) {
    setEnding(null)
    const { error } = await supabase.from('companies').update({ status }).eq('id', company.id)
    if (error) return failure('That did not work. Check your connection and try again.')
    success(message)
    await load()
  }

  if (!companies) return <Loading />
  const lists: Record<Exclude<Tab, 'marks'>, Company[]> = {
    open: companies.filter((company) => company.status === 'open'),
    drafts: companies.filter((company) => company.status === 'draft'),
    finished: companies.filter((company) => ['closed', 'cancelled'].includes(company.status)),
  }
  const company = companies.find((entry) => entry.id === selected)
  const dialogs = (
    <>
      {editing && <CompanyDialog batchId={batch.id} initial={editing} onClose={() => setEditing(null)} onSaved={(name, status) => { setEditing(null); setTab(status === 'draft' ? 'drafts' : status === 'open' ? 'open' : 'finished'); success(status === 'open' ? `${name} is saved. Students can see it.` : `${name} is saved.`); void load() }} />}
      {ending && (
        <Modal title={ending.to === 'closed' ? `Finish ${ending.company.name}?` : `Cancel ${ending.company.name}?`} onClose={() => setEnding(null)}>
          <p className="text-sm leading-6 text-text-muted">{ending.to === 'closed' ? 'It moves to “Finished”, and nobody can apply any more. Results you recorded stay. You can open it again.' : 'Everyone who applied hears that the company is not coming.'}</p>
          <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setEnding(null)}>Go back</Button><Button variant={ending.to === 'closed' ? 'primary' : 'danger'} onClick={() => void setStatus(ending.company, ending.to, ending.to === 'closed' ? `${ending.company.name} is finished.` : `${ending.company.name} was cancelled, and applicants were told.`)}>{ending.to === 'closed' ? 'Finish' : 'Cancel the visit'}</Button></div>
        </Modal>
      )}
    </>
  )

  if (company) {
    return (
      <>
        <PageHeader title={company.name} description={[company.roles_offered.join(', '), payText(company, placements.pay_unit)].filter(Boolean).join(' · ') || undefined}>
          <Button variant="secondary" onClick={() => setSelected(null)}>All companies</Button>
          <Button variant="secondary" onClick={() => setEditing(company)}><Pencil className="h-4 w-4" aria-hidden="true" />Edit</Button>
          {company.status === 'draft' && <Button onClick={() => void setStatus(company, 'open', `${company.name} is open. Students were told.`)}>Publish</Button>}
          {company.status === 'open' && <><Button variant="secondary" onClick={() => setEnding({ company, to: 'closed' })}>Finish</Button><Button variant="secondary" onClick={() => setEnding({ company, to: 'cancelled' })}>Cancel visit</Button></>}
          {['closed', 'cancelled'].includes(company.status) && <Button variant="secondary" onClick={() => void setStatus(company, 'open', `${company.name} is open again.`)}>Open again</Button>}
        </PageHeader>
        <Notice notice={notice} onClose={clear} />
        <Applicants company={company} onChanged={load} />
        {dialogs}
      </>
    )
  }

  const nothing: Record<Exclude<Tab, 'marks'>, [string, string]> = {
    open: ['No open companies', 'Add a company, and students who fit see at once that they can apply.'],
    drafts: ['No drafts', 'A draft is only visible to your team until you publish it.'],
    finished: ['Nothing finished yet', 'Companies move here once you finish or cancel them.'],
  }
  return (
    <>
      <PageHeader title="Companies" description={`Visits, applications and results of batch ${batch.batch_code}.`}>
        <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" aria-hidden="true" />Add company</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {summary && summary.placed > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Placed" value={summary.placed} hint={`of ${summary.students} students, ${Math.round((summary.placed / Math.max(1, summary.students)) * 100)}%`} />
          <Stat label="Offers" value={summary.offers} hint={`${summary.companies} ${summary.companies === 1 ? 'company' : 'companies'} so far`} />
          {summary.highest !== null && <Stat label="Highest pay" value={Number(summary.highest)} hint={placements.pay_unit} />}
          {summary.median !== null && <Stat label="Median pay" value={Number(summary.median)} hint={placements.pay_unit} />}
        </div>
      )}
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'open', label: 'Open', count: lists.open.length }, { id: 'drafts', label: 'Drafts', count: lists.drafts.length }, { id: 'finished', label: 'Finished', count: lists.finished.length }, { id: 'marks', label: 'Marks' }]} />
      {tab === 'marks' ? <MarksCheck batch={batch} /> : !lists[tab].length ? <EmptyState title={nothing[tab][0]} pose="work" action={tab === 'open' && <Button onClick={() => setEditing({})}>Add company</Button>}>{nothing[tab][1]}</EmptyState> : (
        <Card>
          <ul className="-my-2 divide-y divide-border-light">
            {lists[tab].map((entry) => {
              const state = STATE(entry)
              const count = counts.get(entry.id)
              return (
                <li key={entry.id}>
                  <button type="button" onClick={() => { clear(); setSelected(entry.id) }} className="flex w-full items-center gap-4 rounded-xl py-4 text-left focus-visible:outline-2 focus-visible:outline-brand">
                    <span aria-hidden="true" className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-100 font-heading text-xl font-bold text-brand-800 sm:flex">{entry.name.charAt(0).toUpperCase()}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2"><span className="break-words font-heading text-lg font-bold text-text-main">{entry.name}</span><Badge tone={state.tone}>{state.label}</Badge></span>
                      <span className="mt-0.5 block break-words text-sm text-text-muted">{[entry.roles_offered.join(', '), payText(entry, placements.pay_unit)].filter(Boolean).join(' · ')}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-text-muted">
                        {entry.status === 'open' && entry.apply_by ? <span className="flex items-center gap-1.5"><CalendarClock className="h-4 w-4" aria-hidden="true" />Apply by {formatDateTime(entry.apply_by)}</span> : entry.visit_date && <span className="flex items-center gap-1.5"><CalendarClock className="h-4 w-4" aria-hidden="true" />{formatDay(entry.visit_date)}</span>}
                        <strong className="text-text-main">{count?.applied ?? 0} applied{count?.selected ? `, ${count.selected} selected` : ''}</strong>
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
      {dialogs}
    </>
  )
}
