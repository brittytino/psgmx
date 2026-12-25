'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, Download, ExternalLink, FileText } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Loading, Modal, Notice, SearchInput, Tabs, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSettings } from '@/components/providers/settings-provider'
import { downloadCsv } from '@/lib/csv'
import { isOpen, statusText, type ApplicationStatus, type Company } from '@/lib/placements'
import { readResume, type Resume } from '@/lib/resume'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/../../supabase/types/database.types'
import { printResume, ResumeSheet } from './ResumeSheet'

// Left joins: everything about the application is null for people who have not applied.
type Row = Omit<Database['public']['Functions']['get_drive_applicants']['Returns'][number], 'status'> & { status: ApplicationStatus | null }
type Action = 'next' | 'back' | 'selected' | 'not_selected'

export function Applicants({ company, onChanged }: { company: Company; onChanged: () => Promise<void> }) {
  const supabase = useMemo(() => createClient(), [])
  const { identity, placements } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [stage, setStage] = useState('active')
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<Action | null>(null)
  const [confirm, setConfirm] = useState<'selected' | 'not_selected' | null>(null)
  const [pay, setPay] = useState(company.pay?.toString() ?? '')
  const [resume, setResume] = useState<{ name: string; content: Resume } | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_drive_applicants', { p_company_id: company.id })
    if (error) failure('The applicants could not be loaded. Check your connection and refresh.')
    setRows((data ?? []) as Row[])
  }, [supabase, company.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function move(action: Action) {
    setConfirm(null)
    setBusy(action)
    clear()
    const { data: count, error } = await supabase.rpc('move_applicants', { p_company_id: company.id, p_user_ids: [...chosen], p_action: action, ...(action === 'selected' && pay ? { p_offer_pay: Number(pay) } : {}) })
    setBusy(null)
    if (error) return failure('That did not work. Check your connection and try again.')
    if (!count) failure(action === 'next' ? 'Nobody was moved. After the last round, choose “Selected” or “Not selected”.' : 'Nobody was moved.')
    else success(`${count} ${count === 1 ? 'student' : 'students'} moved${action === 'back' ? ' back. They were not told.' : ' and told.'}`)
    setChosen(new Set())
    await Promise.all([load(), onChanged()])
  }

  async function openResume(row: Row) {
    const { data } = await supabase.from('resumes').select('content').eq('user_id', row.user_id).maybeSingle()
    if (data) setResume({ name: row.name, content: readResume(data.content) })
    else failure('This resume could not be opened.')
  }

  if (!rows) return <Loading />
  const applicants = rows.filter((row) => row.status && row.status !== 'withdrawn')
  const inStage = (id: string) => (row: Row) => (id === 'missing' ? row.status === null
    : id === 'active' ? row.status === 'applied' || row.status === 'in_progress'
    : id.startsWith('round-') ? (row.status === 'applied' || row.status === 'in_progress') && row.round === Number(id.slice(6)) : row.status === id)
  const stages = [
    { id: 'active', label: 'In the running' }, { id: 'round-0', label: 'Only applied' }, ...company.rounds.map((round, index) => ({ id: `round-${index + 1}`, label: round.name })),
    { id: 'selected', label: 'Selected' }, { id: 'not_selected', label: 'Not selected' }, { id: 'missing', label: isOpen(company) ? 'Could still apply' : 'Did not apply' }, { id: 'withdrawn', label: 'Withdrawn' },
  ].map((entry) => ({ ...entry, count: rows.filter(inStage(entry.id)).length })).filter((entry) => entry.id === 'active' || entry.count > 0)
  const current = stages.some((entry) => entry.id === stage) ? stage : 'active'
  const shown = rows.filter(inStage(current)).filter((row) => `${row.name} ${row.reg_no}`.toLowerCase().includes(query.trim().toLowerCase()))
  const selectable = !['missing', 'withdrawn'].includes(current)
  const all = shown.length > 0 && shown.every((row) => chosen.has(row.user_id))
  const marks = (row: Row) => [
    row.grade !== null && `${placements.grade_label} ${Number(row.grade)}`, row.backlogs !== null && `${row.backlogs} ${row.backlogs === 1 ? 'backlog' : 'backlogs'}`,
    row.tenth !== null && `10th ${Number(row.tenth)}%`, row.twelfth !== null && `12th ${Number(row.twelfth)}%`, row.degree !== null && `Bachelor’s ${Number(row.degree)}%`,
  ].filter(Boolean).join(' · ')

  return (
    <>
      <Notice notice={notice} onClose={clear} />
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <SearchInput label="Search a name or number" value={query} onChange={(event) => setQuery(event.target.value)} />
          <Button variant="secondary" disabled={!shown.length} onClick={() => downloadCsv(`${company.name}-${current}.csv`, [
            [identity.register_number_label, 'Name', 'Section', 'Email', 'Phone', placements.grade_label, 'Backlogs', '10th', '12th', 'Bachelor', 'Marks checked', 'Status', 'Resume link'],
            ...shown.map((row) => [row.reg_no, row.name, row.section, row.email, row.phone, row.grade, row.backlogs, row.tenth, row.twelfth, row.degree, row.verified ? 'yes' : 'no', row.status ? statusText(row as { status: ApplicationStatus; round: number }, company.rounds).label : 'not applied', row.resume_url]),
          ])}><Download className="h-4 w-4" aria-hidden="true" />Export for Excel</Button>
        </div>
        <Tabs value={current} onChange={(id) => { setStage(id); setChosen(new Set()) }} tabs={stages} />
        {!shown.length ? <div className="mt-4"><EmptyState title={query ? 'Nobody found' : applicants.length ? 'Nobody is here right now' : 'Nobody has applied yet'} pose="sit">{!query && !applicants.length && company.status === 'open' && 'Students who fit see this company on their first page.'}</EmptyState></div> : (
          <>
            {selectable && <label className="mt-3 flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={all} onChange={() => setChosen(all ? new Set() : new Set(shown.map((row) => row.user_id)))} className="h-5 w-5 accent-brand" />Choose all {shown.length}</label>}
            <ul className="divide-y divide-border-light border-t border-border-light">
              {shown.map((row) => (
                <li key={row.user_id} className="flex items-start gap-3 py-3">
                  {selectable && <input type="checkbox" aria-label={`Choose ${row.name}`} checked={chosen.has(row.user_id)} onChange={() => { const next = new Set(chosen); if (!next.delete(row.user_id)) next.add(row.user_id); setChosen(next) }} className="mt-1 h-5 w-5 shrink-0 accent-brand" />}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="font-bold text-text-main">{row.name}</span><span className="text-sm text-text-muted">{row.reg_no}</span>{row.status && current === 'active' && <Badge tone={statusText(row as { status: ApplicationStatus; round: number }, company.rounds).tone}>{statusText(row as { status: ApplicationStatus; round: number }, company.rounds).label}</Badge>}</p>
                    <p className="mt-0.5 text-sm text-text-muted">{marks(row) || 'No marks entered'}{row.verified && <span className="ml-2 inline-flex items-center gap-1 font-semibold text-emerald-800"><Check className="h-3.5 w-3.5" aria-hidden="true" />checked</span>}{row.status === 'selected' && row.offer_pay !== null && ` · offer ${Number(row.offer_pay)} ${placements.pay_unit}`}</p>
                  </div>
                  <div className="flex shrink-0">
                    {row.has_resume && <button type="button" onClick={() => void openResume(row)} aria-label={`Resume of ${row.name}`} title="Resume" className="flex h-11 w-11 items-center justify-center rounded-xl text-brand-800 hover:bg-brand-50"><FileText className="h-5 w-5" /></button>}
                    {row.resume_url && <a href={row.resume_url} target="_blank" rel="noreferrer" aria-label={`Resume link of ${row.name}`} title="Resume link" className="flex h-11 w-11 items-center justify-center rounded-xl text-brand-800 hover:bg-brand-50"><ExternalLink className="h-5 w-5" /></a>}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      {chosen.size > 0 && (
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 rounded-2xl border border-border-light bg-white p-3 shadow-lg">
          <span className="mr-auto px-2 text-sm font-bold">{chosen.size} chosen</span>
          {['selected', 'not_selected'].includes(current) ? <Button variant="secondary" busy={busy === 'back'} onClick={() => void move('back')}>Take the result back</Button> : (
            <>
              {current !== 'round-0' && <Button variant="secondary" busy={busy === 'back'} onClick={() => void move('back')}>One round back</Button>}
              <Button variant="danger" busy={busy === 'not_selected'} onClick={() => setConfirm('not_selected')}>Not selected</Button>
              <Button variant="secondary" busy={busy === 'selected'} onClick={() => setConfirm('selected')}>Selected</Button>
              {company.rounds.length > 0 && <Button busy={busy === 'next'} onClick={() => void move('next')}>Next round</Button>}
            </>
          )}
        </div>
      )}
      {confirm && (
        <Modal title={confirm === 'selected' ? `${chosen.size} selected by ${company.name}?` : `${chosen.size} not selected?`} onClose={() => setConfirm(null)}>
          <p className="text-sm leading-6 text-text-muted">{confirm === 'selected' ? 'They get your congratulations at once.' : 'They get a friendly message at once.'}</p>
          {confirm === 'selected' && <label className="mt-4 block"><span className="mb-1.5 block text-[13px] font-bold">Pay of the offer in {placements.pay_unit}</span><input type="number" min={0} step="0.01" value={pay} onChange={(event) => setPay(event.target.value)} className={`${inputClass} h-11`} /></label>}
          <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setConfirm(null)}>Go back</Button><Button variant={confirm === 'selected' ? 'primary' : 'danger'} onClick={() => void move(confirm)}>{confirm === 'selected' ? 'Selected' : 'Not selected'}</Button></div>
        </Modal>
      )}
      {resume && <Modal wide title={`Resume of ${resume.name}`} onClose={() => setResume(null)}><div className="mb-4 flex justify-end"><Button variant="secondary" onClick={() => printResume(resume.name)}>Save as PDF</Button></div><ResumeSheet resume={resume.content} className="resume-print text-[12px] sm:p-6" /></Modal>}
    </>
  )
}
