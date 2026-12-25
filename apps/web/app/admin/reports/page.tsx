'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { ArrowUpDown, Download } from 'lucide-react'
import type { ReportRow } from '@/app/api/admin/report/route'
import { WithBatch, type Batch } from '@/components/admin/active-batch'
import { Button, Card, EmptyState, PageHeader } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSettings } from '@/components/providers/settings-provider'
import { downloadCsv } from '@/lib/csv'

type Column = { key: keyof ReportRow; label: string; numeric?: boolean; show: boolean; format?: (value: number) => string }

export default function ReportsPage() {
  return <WithBatch>{(batch) => <Report batch={batch} />}</WithBatch>
}

function Report({ batch }: { batch: Batch }) {
  const { identity, features } = useSettings()
  const [rows, setRows] = useState<ReportRow[] | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<{ key: keyof ReportRow; down: boolean }>({ key: 'regNo', down: false })

  useEffect(() => {
    void fetch(`/api/admin/report?batch_id=${batch.id}`).then(async (response) => {
      const answer = await response.json()
      if (response.ok) setRows(answer.rows)
      else setError(answer.error)
    }).catch(() => setError('The server could not be reached.'))
  }, [batch.id])

  const columns = useMemo<Column[]>(() => ([
    { key: 'regNo', label: identity.register_number_label, show: true },
    { key: 'name', label: 'Name', show: true },
    { key: 'section', label: 'Section', show: identity.sections.length > 0 },
    { key: 'attendancePct', label: 'Attendance', numeric: true, show: true, format: (value: number) => `${Math.round(value)}%` },
    { key: 'dailyFive', label: 'Daily Five (30 days)', numeric: true, show: features.daily_five },
    { key: 'tasksDone', label: 'Tasks (30 days)', numeric: true, show: features.tasks },
    { key: 'leetcode', label: 'LeetCode solved', numeric: true, show: features.leetcode },
  ] satisfies Column[]).filter((column) => column.show), [identity, features])

  const term = query.trim().toLowerCase()
  const shown = (rows ?? [])
    .filter((row) => `${row.name} ${row.regNo}`.toLowerCase().includes(term))
    .sort((a, b) => {
      const [x, y] = [a[sort.key], b[sort.key]]
      if (x === y) return 0
      if (x === null) return 1
      if (y === null) return -1
      const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })
      return sort.down ? -order : order
    })

  return (
    <>
      <PageHeader title="Preparation reports" description={`What each student of batch ${batch.batch_code} has done.`}>
        <Button disabled={!shown.length} onClick={() => downloadCsv(`preparation-${batch.batch_code}.csv`, [columns.map((column) => column.label), ...shown.map((row) => columns.map((column) => row[column.key]))])}><Download className="h-4 w-4" /> Export</Button>
      </PageHeader>
      <Card className="!p-0">
        <div className="border-b border-border-light p-4"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or number" aria-label="Search students" className={`${inputClass} sm:max-w-sm`} /></div>
        {error ? <p role="alert" className="p-5 text-sm font-semibold text-red-700">{error}</p>
          : !rows ? <div className="h-48 animate-pulse bg-black/[.02]" />
            : !shown.length ? <div className="p-4"><EmptyState>{term ? 'Nobody matches this search.' : 'Nobody in this batch has signed in yet.'}</EmptyState></div>
              : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead><tr className="border-b border-border-light text-xs text-text-muted">
                      {columns.map((column) => (
                        <th key={column.key} aria-sort={sort.key === column.key ? (sort.down ? 'descending' : 'ascending') : 'none'} className={`px-4 py-3 font-bold ${column.numeric ? 'text-right' : 'text-left'}`}>
                          <button type="button" onClick={() => setSort({ key: column.key, down: sort.key === column.key ? !sort.down : Boolean(column.numeric) })} className="inline-flex items-center gap-1 hover:text-text-main">{column.label}<ArrowUpDown className={`h-3 w-3 ${sort.key === column.key ? 'text-brand' : 'opacity-40'}`} /></button>
                        </th>
                      ))}
                    </tr></thead>
                    <tbody className="divide-y divide-border-light">
                      {shown.map((row) => (
                        <tr key={row.id}>
                          {columns.map((column) => {
                            const value = row[column.key]
                            return <td key={column.key} className={`px-4 py-3 ${column.numeric ? 'text-right tabular-nums' : ''} ${column.key === 'name' ? 'font-bold' : ''}`}>{value === null || value === '' ? <span className="text-text-muted">—</span> : typeof value === 'number' && column.format ? column.format(value) : value}</td>
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
      </Card>
    </>
  )
}
