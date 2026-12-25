'use client'

import React, { useState } from 'react'
import { FileDown, FileUp } from 'lucide-react'
import type { Batch } from '@/components/admin/active-batch'
import { Button, Modal } from '@/components/admin/ui'
import { useSettings } from '@/components/providers/settings-provider'
import { normalizeEmail, normalizeRosterStudent } from '@/lib/auth-input'
import { downloadCsv, parseCsv } from '@/lib/csv'
import type { ImportResult } from '@/lib/roster'

const COLUMNS = ['register_number', 'full_name', 'personal_email', 'college_email', 'section', 'gender', 'leetcode_username']

interface Row { regNo: string; name: string; problem: string; isNew: boolean; raw: Record<string, string> }

/** Check a CSV file, then import the valid rows. */
export function ImportDialog({ batch, existing, onClose, onDone }: { batch: Batch; existing: Set<string>; onClose: () => void; onDone: () => Promise<void> }) {
  const { identity } = useSettings()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [results, setResults] = useState<ImportResult[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function read(file: File | undefined) {
    if (!file) return
    setError('')
    const parsed = parseCsv(await file.text())
    if (!parsed.length) {
      setError('This file has no rows. Save the sheet as CSV and keep the first line with the column names.')
      return
    }
    const seen = new Set<string>()
    setRows(parsed.map((raw) => {
      const student = normalizeRosterStudent({ ...raw, personal_email: raw.personal_email || raw.email }, identity)
      const regNo = student?.reg_no ?? (raw.register_number || raw.reg_no || '—')
      const badEmail = ['personal_email', 'college_email', 'email'].some((column) => raw[column] && !normalizeEmail(raw[column]))
      const problem = !student ? 'Name or register number is missing or not valid'
        : seen.has(regNo) ? 'Listed twice in this file'
          : badEmail ? 'Email address is not valid' : ''
      seen.add(regNo)
      return { regNo, name: student?.name ?? (raw.full_name || raw.name || '—'), problem, isNew: !existing.has(regNo), raw: { ...raw, personal_email: raw.personal_email || raw.email } }
    }))
  }

  async function submit(valid: Row[]) {
    setBusy(true)
    setError('')
    const response = await fetch('/api/admin/members', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ batch_id: batch.id, members: valid.map((row) => row.raw) }),
    })
    const answer = await response.json().catch(() => ({}))
    setBusy(false)
    if (!response.ok) {
      setError(answer.error || 'The import failed.')
      return
    }
    setResults(answer.results)
    await onDone()
  }

  if (results) {
    const failed = results.filter((result) => result.status === 'failed')
    const noEmail = results.filter((result) => result.can_sign_in === false).length
    return (
      <Modal title="Import finished" onClose={onClose}>
        <p className="text-sm"><strong>{results.length - failed.length}</strong> people are on the roster of {batch.batch_code}.{noEmail > 0 && ` ${noEmail} of them have no email address yet and cannot sign in.`}</p>
        {failed.length > 0 && <ProblemList items={failed.map((result) => [result.reg_no, result.error ?? ''])} />}
        <div className="mt-5 flex justify-end"><Button onClick={onClose}>Done</Button></div>
      </Modal>
    )
  }

  const valid = rows?.filter((row) => !row.problem) ?? []
  const problems = rows?.filter((row) => row.problem) ?? []
  return (
    <Modal title={`Import members into ${batch.batch_code}`} onClose={onClose}>
      {!rows ? (
        <div className="space-y-4">
          <p className="text-sm text-text-muted">Use a CSV file with a header line. Only <code>register_number</code> and <code>full_name</code> are required. People already on the roster are updated, never duplicated.</p>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border-light px-4 py-10 text-center hover:border-brand">
            <FileUp className="h-7 w-7 text-brand" />
            <span className="text-sm font-bold">Choose a CSV file</span>
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(event) => void read(event.target.files?.[0])} />
          </label>
          <button type="button" className="inline-flex items-center gap-2 text-[13px] font-bold text-brand hover:underline" onClick={() => downloadCsv('members-template.csv', [COLUMNS, [identity.register_number_example || '1001', 'Example Student', 'student@example.com', '', identity.sections[0] ?? '', '', '']])}>
            <FileDown className="h-4 w-4" /> Download a template
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm">{valid.filter((row) => row.isNew).length} new, {valid.filter((row) => !row.isNew).length} to update{problems.length > 0 && `, ${problems.length} with problems that will be skipped`}.</p>
          {problems.length > 0 && <ProblemList items={problems.map((row) => [`${row.regNo} ${row.name}`, row.problem])} />}
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
      {rows && (
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setRows(null)}>Choose another file</Button>
          <Button busy={busy} disabled={!valid.length} onClick={() => void submit(valid)}>Import {valid.length} people</Button>
        </div>
      )}
    </Modal>
  )
}

function ProblemList({ items }: { items: Array<[string, string]> }) {
  return (
    <ul className="mt-3 max-h-60 divide-y divide-border-light overflow-y-auto rounded-xl border border-border-light text-[13px]">
      {items.map(([who, why], index) => <li key={index} className="flex justify-between gap-4 px-3 py-2"><span className="font-semibold">{who}</span><span className="text-right text-red-700">{why}</span></li>)}
    </ul>
  )
}
