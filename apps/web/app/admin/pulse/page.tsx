'use client'

import React from 'react'
import { Award, BookOpen, Brain, Code2, FolderKanban, MessageSquare, RefreshCw, type LucideIcon } from 'lucide-react'
import { WithBatch } from '@/components/admin/active-batch'
import { Button, Card, PageHeader } from '@/components/admin/ui'
import { usePulse } from '@/components/admin/use-pulse'
import { formatDateTime } from '@/lib/dates'

const DIMENSIONS: Record<string, { name: string; icon: LucideIcon }> = {
  aptitude_reasoning: { name: 'Aptitude and reasoning', icon: Brain },
  coding_problem_solving: { name: 'Coding', icon: Code2 },
  core_computer_science: { name: 'Core subjects', icon: BookOpen },
  communication_interview: { name: 'Communication', icon: MessageSquare },
  assessment_performance: { name: 'Mock exams', icon: Award },
  portfolio_project: { name: 'Projects', icon: FolderKanban },
}

function status(value: number | null) {
  if (value === null) return { label: 'No data yet', colour: 'bg-stone-100 text-stone-600' }
  if (value >= 70) return { label: 'Good', colour: 'bg-emerald-50 text-emerald-800' }
  if (value >= 50) return { label: 'Building', colour: 'bg-sky-50 text-sky-800' }
  return { label: 'Needs focus', colour: 'bg-amber-50 text-amber-800' }
}

export default function PulsePage() {
  return <WithBatch>{(batch) => <Pulse batchId={batch.id} batchCode={batch.batch_code} />}</WithBatch>
}

function Pulse({ batchId, batchCode }: { batchId: string; batchCode: string }) {
  const { data, error, reload } = usePulse(batchId)
  const measured = (data?.dimensions ?? []).flatMap((entry) => (entry.average === null ? [] : [{ key: entry.key, average: entry.average }]))
  const strongest = measured.length > 1 ? measured.reduce((best, entry) => (entry.average > best.average ? entry : best)) : null
  const weakest = measured.length > 1 ? measured.reduce((worst, entry) => (entry.average < worst.average ? entry : worst)) : null

  return (
    <>
      <PageHeader title="Readiness pulse" description={`Where batch ${batchCode} is strong and where the next sessions should go.`}>
        <Button variant="secondary" onClick={() => void reload()}><RefreshCw className="h-4 w-4" /> Refresh</Button>
      </PageHeader>
      {error && <Card><p role="alert" className="text-sm font-semibold text-red-700">{error}</p></Card>}
      {!data && !error && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">{Object.keys(DIMENSIONS).map((key) => <div key={key} className="h-36 animate-pulse rounded-2xl border border-border-light bg-white" />)}</div>}
      {data && (
        <>
          {strongest && weakest && strongest.key !== weakest.key && (
            <p className="rounded-2xl border border-border-light bg-white px-5 py-4 text-sm">
              The batch does best in <strong>{DIMENSIONS[strongest.key].name.toLowerCase()}</strong> ({strongest.average}%) and needs most work in <strong>{DIMENSIONS[weakest.key].name.toLowerCase()}</strong> ({weakest.average}%).
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.dimensions.map((entry) => {
              const { name, icon: Icon } = DIMENSIONS[entry.key]
              const badge = status(entry.average)
              return (
                <div key={entry.key} className="rounded-2xl border border-border-light bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-sm font-bold"><Icon className="h-4 w-4 text-brand" /> {name}</p>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${badge.colour}`}>{badge.label}</span>
                  </div>
                  <p className="mt-4 text-3xl font-black">{entry.average === null ? '—' : `${entry.average}%`}</p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/[.05]"><div className="h-full rounded-full bg-brand" style={{ width: `${entry.average ?? 0}%` }} /></div>
                  <p className="mt-2 text-xs text-text-muted">{entry.measuredStudents} of {data.totalStudents} students measured</p>
                </div>
              )
            })}
          </div>
          <p className="text-xs text-text-muted">Averages only; no student is named here. Updated {formatDateTime(data.generatedAt)}.</p>
        </>
      )}
    </>
  )
}
