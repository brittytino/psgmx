'use client'

import { use, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, CalendarPlus, Check, ExternalLink, X } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Loading, Mascot, Modal, Notice, PageHeader, useNotice } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { MarksDialog } from '@/components/student/MarksDialog'
import { ShareInterview } from '@/components/student/ShareInterview'
import { usePlacements } from '@/components/student/use-placements'
import { useSettings } from '@/components/providers/settings-provider'
import { downloadCalendar } from '@/lib/calendar'
import { formatDateTime, formatDay } from '@/lib/dates'
import { isOpen, KIND_NAMES, payText, practiceFor, roundSteps, statusText, timeLeft } from '@/lib/placements'
import { isPathEnabled } from '@/lib/settings/schema'
import { createClient } from '@/lib/supabase/client'

const isLink = (text: string) => /^https?:\/\/\S+$/.test(text)

export default function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const supabase = useMemo(() => createClient(), [])
  const settings = useSettings()
  const { placements, features } = settings
  const { notice, success, failure, clear } = useNotice()
  const { data, error, reload } = usePlacements()
  const [dialog, setDialog] = useState<'marks' | 'withdraw' | 'share' | null>(null)
  const [busy, setBusy] = useState(false)

  const back = <Link href="/student/companies" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-brand-800 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />All companies</Link>
  if (!data) return <Loading />
  const company = data.companies.find((entry) => entry.id === id)
  if (!company) return <>{back}<EmptyState title={error ? 'This company could not be loaded' : 'This company is not here any more'} pose="work" action={error && <Button onClick={() => void reload()}>Try again</Button>}>{error ? 'Check your connection.' : 'Your placement team may have removed it.'}</EmptyState></>

  const application = data.applications.get(id)
  const own = application && application.status !== 'withdrawn' ? application : undefined
  const open = isOpen(company)
  const problems = data.problems.get(id) ?? []
  const steps = roundSteps(company.rounds, own)
  const status = own && statusText(own, company.rounds)
  const finished = own && ['selected', 'not_selected'].includes(own.status)
  const upcoming = company.rounds.map((round, index) => ({ ...round, id: `${company.id}-${index}` })).filter((round) => round.at && new Date(round.at).getTime() > new Date().getTime())
  const pay = payText(company, placements.pay_unit)
  const needs = [
    company.min_grade !== null && [placements.grade_label, Number(company.min_grade)], company.min_tenth !== null && ['10th', `${Number(company.min_tenth)}%`],
    company.min_twelfth !== null && ['12th or diploma', `${Number(company.min_twelfth)}%`], company.min_degree !== null && ['Bachelor’s degree', `${Number(company.min_degree)}%`],
    company.max_backlogs !== null && ['Open backlogs', company.max_backlogs === 0 ? 'None' : `At most ${company.max_backlogs}`],
  ].filter(Boolean) as Array<[string, string | number]>
  const facts = [
    ['Pay', pay], ['Kind', KIND_NAMES[company.kind]], ['Place', company.location], ['Visit', company.visit_date && formatDay(company.visit_date)],
    ['Apply by', company.apply_by && formatDateTime(company.apply_by)],
  ].filter(([, value]) => value) as Array<[string, string]>

  async function act(action: 'apply_to_drive' | 'withdraw_from_drive', message: string) {
    setBusy(true)
    clear()
    const { error: problem } = await supabase.rpc(action, { p_company_id: id })
    setDialog(null)
    if (problem) failure(problem.code === 'P0001' || problem.code === '42501' ? problem.message : 'That did not work. Check your connection and try again.')
    else success(message)
    await reload()
    setBusy(false)
  }

  return (
    <>
      {back}
      <PageHeader title={company.name} description={company.roles_offered.join(', ') || undefined}>
        {status && <Badge tone={status.tone}>{status.label}</Badge>}
        {company.status === 'cancelled' && <Badge>Cancelled</Badge>}
      </PageHeader>
      <Notice notice={notice} onClose={clear} />

      {own?.status === 'selected' && (
        <Card className="flex flex-col items-center text-center"><Mascot pose="jump" size={128} /><h2 className="mt-3 text-3xl">You got it!</h2><p className="mt-2 max-w-md text-[15px] leading-6 text-text-muted">{company.name} selected you. Your placement team will tell you what comes next.</p></Card>
      )}
      {!own && open && (problems.length === 0 ? (
        <section className="flex flex-col gap-4 rounded-3xl border border-emerald-300 bg-emerald-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-2xl"><Check className="h-6 w-6 shrink-0 text-emerald-700" aria-hidden="true" />You can apply</h2>
            <p className="mt-1.5 text-[15px] leading-6 text-text-main">{timeLeft(company.apply_by) ? `${timeLeft(company.apply_by)}. ` : ''}Your placement team receives your marks and your resume.</p>
            {company.apply_url && <p className="mt-1.5 text-[15px] leading-6 text-text-main">This company also has its own form. Fill in both.</p>}
          </div>
          <div className="flex shrink-0 flex-col gap-2">
            <Button busy={busy} onClick={() => void act('apply_to_drive', company.apply_url ? 'You applied here. Now fill in the company’s own form too.' : 'You applied. We tell you when there is news.')} className="h-12 sm:px-8">Apply</Button>
            {company.apply_url && <a href={company.apply_url} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>Company form <ExternalLink className="h-4 w-4" aria-hidden="true" /></a>}
          </div>
        </section>
      ) : (
        <Card title="You cannot apply yet" actions={problems.some((problem) => problem.includes('to your profile')) && <Button onClick={() => setDialog('marks')}>Add my marks</Button>}>
          <ul className="space-y-2 text-[15px]">{problems.map((problem) => <li key={problem} className="flex gap-2.5"><X className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />{problem}.</li>)}</ul>
          <p className="mt-4 text-sm text-text-muted">Is something wrong with your marks? <button type="button" onClick={() => setDialog('marks')} className="font-bold text-brand-800 underline">Correct them</button> or talk to your placement team.</p>
        </Card>
      ))}
      {own?.status === 'applied' && company.apply_url && open && <Card title="Did you fill in the company’s form too?" description="They need both." actions={<a href={company.apply_url} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>Company form <ExternalLink className="h-4 w-4" aria-hidden="true" /></a>}>{null}</Card>}
      {finished && features.interview_patterns && <Card title="Help the next batch" description="Write down what they asked while you still remember it." actions={<Button variant={own?.status === 'selected' ? 'primary' : 'secondary'} onClick={() => setDialog('share')}>Share my interview</Button>}>{null}</Card>}

      <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-5">
          {company.rounds.length > 0 && (
            <Card title="The rounds" actions={upcoming.length > 0 && <Button variant="secondary" onClick={() => downloadCalendar(`${company.name}.ics`, upcoming.map((round) => ({ id: round.id, title: `${round.name}, ${company.name}`, at: round.at!, place: round.place })))}><CalendarPlus className="h-4 w-4" aria-hidden="true" />Add to calendar</Button>}>
              <ol>
                {company.rounds.map((round, index) => {
                  const step = steps[index]
                  const practice = step !== 'done' && !finished ? practiceFor(round.name) : null
                  return (
                    <li key={index} aria-current={step === 'now' ? 'step' : undefined} className="relative flex gap-4 pb-6 last:pb-0">
                      {index < company.rounds.length - 1 && <span aria-hidden="true" className={`absolute left-[17px] top-9 h-[calc(100%-2.25rem)] w-0.5 ${step === 'done' ? 'bg-emerald-600' : 'bg-border-light'}`} />}
                      <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${step === 'done' ? 'bg-emerald-600 text-white' : step === 'now' ? 'bg-brand text-on-brand' : step === 'stopped' ? 'bg-stone-400 text-white' : 'bg-brand-100 text-brand-800'}`}>{step === 'done' ? <Check className="h-4 w-4" /> : step === 'stopped' ? <X className="h-4 w-4" /> : index + 1}</span>
                      <div className="min-w-0 pt-1">
                        <p className="break-words font-bold text-text-main">{round.name}{step === 'done' && <span className="sr-only"> (passed)</span>}{step === 'now' && <span className="ml-2 text-sm font-bold text-brand-800">You are here</span>}</p>
                        {round.at || round.place ? <p className="mt-0.5 break-words text-sm text-text-muted">{round.at && formatDateTime(round.at)}{round.at && round.place && ' · '}{round.place && (isLink(round.place) ? <a href={round.place} target="_blank" rel="noreferrer" className="font-bold text-brand-800 underline">Open the meeting</a> : round.place)}</p> : step !== 'done' && <p className="mt-0.5 text-sm text-text-muted">Time and place will follow</p>}
                        {practice && isPathEnabled(practice.href.split('?')[0], settings) && <Link href={practice.href} className="inline-flex min-h-11 items-center text-sm font-bold text-brand-800 hover:underline">{practice.label}</Link>}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </Card>
          )}
          {company.description && <Card title="About the job"><p className="whitespace-pre-wrap break-words text-[15px] leading-7 text-text-main">{company.description}</p></Card>}
        </div>
        <div className="space-y-5">
          {facts.length > 0 && <Card title="At a glance"><dl className="space-y-3">{facts.map(([label, value]) => <div key={label}><dt className="text-[13px] font-semibold text-text-muted">{label}</dt><dd className="break-words text-[15px] font-semibold text-text-main">{value}</dd></div>)}</dl></Card>}
          {(needs.length > 0 || company.eligibility) && (
            <Card title="Who can apply">
              {needs.length > 0 && <dl className="space-y-2">{needs.map(([label, value]) => <div key={label} className="flex justify-between gap-4 text-[15px]"><dt className="text-text-muted">{label}</dt><dd className="font-bold tabular-nums">{value}{typeof value === 'number' ? ' or more' : value.endsWith('%') ? ' or more' : ''}</dd></div>)}</dl>}
              {company.eligibility && <p className={`whitespace-pre-wrap text-sm leading-6 text-text-muted ${needs.length ? 'mt-4' : ''}`}>{company.eligibility}</p>}
            </Card>
          )}
          <Card title="Get ready">
            <ul className="-my-2 divide-y divide-border-light text-[15px] font-semibold">
              {features.resume && <li><Link href="/student/resume" className="flex min-h-12 items-center text-brand-800 hover:underline">Check your resume</Link></li>}
              {features.interview_patterns && <li><Link href={`/student/interview-patterns?q=${encodeURIComponent(company.name)}`} className="flex min-h-12 items-center text-brand-800 hover:underline">What seniors say about {company.name}</Link></li>}
              {features.mock_interviews && <li><Link href="/student/mock-interviews" className="flex min-h-12 items-center text-brand-800 hover:underline">Ask a classmate for a mock interview</Link></li>}
            </ul>
          </Card>
          {own?.status === 'applied' && open && <Button variant="secondary" className="w-full" onClick={() => setDialog('withdraw')}>Withdraw my application</Button>}
        </div>
      </div>

      {dialog === 'marks' && <MarksDialog profile={data.profile} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); success('Your marks are saved.'); void reload() }} />}
      {dialog === 'share' && <ShareInterview company={company.name} onClose={() => setDialog(null)} onSent={() => { setDialog(null); success('Thank you! Faculty reads it first, then juniors can find it.') }} />}
      {dialog === 'withdraw' && (
        <Modal title="Withdraw your application?" onClose={() => setDialog(null)}>
          <p className="text-sm leading-6 text-text-muted">{company.name} will not consider you. You can apply again until applications close.</p>
          <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setDialog(null)}>Keep it</Button><Button variant="danger" busy={busy} onClick={() => void act('withdraw_from_drive', 'Your application was withdrawn.')}>Withdraw</Button></div>
        </Modal>
      )}
    </>
  )
}
