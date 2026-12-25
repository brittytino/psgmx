'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, FileUp, Pencil, Search, Trash2, UserPlus } from 'lucide-react'
import { WithBatch, useActiveBatch, type Batch } from '@/components/admin/active-batch'
import { ImportDialog } from '@/components/admin/ImportDialog'
import { Button, Card, EmptyState, Field, Modal, Notice, PageHeader, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { downloadCsv } from '@/lib/csv'
import { createClient } from '@/lib/supabase/client'

interface Member {
  key: string
  name: string
  regNo: string
  personalEmail: string
  collegeEmail: string
  section: string
  role: string
  batchId: string | null
  signedIn: boolean
}

type Draft = Omit<Member, 'signedIn'>
type View = 'batch' | 'staff'

export default function MembersPage() {
  return <WithBatch>{(batch) => <Members batch={batch} />}</WithBatch>
}

async function send(method: 'PUT' | 'DELETE', body: unknown) {
  const response = await fetch('/api/admin/members', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const answer = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(answer.error || 'The change could not be saved.')
}

function Members({ batch }: { batch: Batch }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { identity, labels } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [view, setView] = useState<View>('batch')
  const [members, setMembers] = useState<Member[] | null>(null)
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [removing, setRemoving] = useState<Member | null>(null)
  const [importing, setImporting] = useState(false)

  const load = useCallback(async () => {
    const roster = supabase.from('whitelist').select('email, name, reg_no, personal_email, college_email, batch, batch_id, role_label').order('reg_no')
    const { data: rows, error } = await (view === 'staff' ? roster.in('role_label', ['Faculty', 'HOD']) : roster.eq('batch_id', batch.id))
    if (error) {
      failure(error)
      setMembers([])
      return
    }
    const people = supabase.from('users').select('reg_no, email')
    const { data: profiles } = await (view === 'staff' ? people.in('role_label', ['Faculty', 'HOD']) : people.eq('batch_id', batch.id))
    const known = new Set((profiles ?? []).flatMap((profile) => [profile.reg_no, profile.email]))
    setMembers(rows.map((row) => ({
      key: row.email,
      name: row.name ?? '',
      regNo: row.reg_no ?? '',
      personalEmail: row.personal_email ?? '',
      collegeEmail: row.college_email ?? '',
      section: row.batch ?? '',
      role: row.role_label,
      batchId: row.batch_id,
      signedIn: known.has(row.reg_no ?? '') || known.has(row.email),
    })))
  }, [supabase, batch.id, view, failure])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  const term = query.trim().toLowerCase()
  const shown = (members ?? []).filter((member) =>
    [member.name, member.regNo, member.personalEmail, member.collegeEmail].some((value) => value.toLowerCase().includes(term)))

  function newDraft(): Draft {
    return { key: '', name: '', regNo: '', personalEmail: '', collegeEmail: '', section: identity.sections[0] ?? '', role: view === 'staff' ? 'Faculty' : 'Student', batchId: view === 'staff' ? null : batch.id }
  }

  function exportCsv() {
    downloadCsv(`members-${view === 'staff' ? 'staff' : batch.batch_code}.csv`, [
      ['register_number', 'full_name', 'personal_email', 'college_email', 'section', 'signed_in'],
      ...shown.map((m) => [m.regNo, m.name, m.personalEmail, m.collegeEmail, m.section, m.signedIn ? 'yes' : 'no']),
    ])
  }

  return (
    <>
      <PageHeader title="Members" description="Only people listed here can sign in. Anyone with an email address gets in with a one-time code; there are no passwords to hand out.">
        <Button variant="secondary" onClick={exportCsv} disabled={!shown.length}><Download className="h-4 w-4" /> Export</Button>
        {view === 'batch' && <Button variant="secondary" onClick={() => setImporting(true)}><FileUp className="h-4 w-4" /> Import</Button>}
        <Button onClick={() => setDraft(newDraft())}><UserPlus className="h-4 w-4" /> Add person</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />

      <Card className="!p-0">
        <div className="flex flex-col gap-3 border-b border-border-light p-4 sm:flex-row sm:items-center">
          {session.isSuperadmin && (
            <div className="flex rounded-xl bg-black/[.04] p-1" role="tablist">
              {([['batch', `Batch ${batch.batch_code}`], ['staff', 'Staff']] as const).map(([id, name]) => (
                <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => { setMembers(null); setView(id) }} className={`rounded-lg px-3 py-1.5 text-[13px] font-bold ${view === id ? 'bg-white shadow-sm' : 'text-text-muted'}`}>{name}</button>
              ))}
            </div>
          )}
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, number or email" aria-label="Search members" className={`${inputClass} pl-9`} />
          </div>
          {members && (
            <p className="text-[13px] font-semibold text-text-muted sm:ml-auto">
              {members.length} {members.length === 1 ? 'person' : 'people'} · {members.filter((member) => member.signedIn).length} signed in
            </p>
          )}
        </div>
        {!members ? (
          <div className="h-40 animate-pulse bg-black/[.02]" />
        ) : !shown.length ? (
          <div className="p-4"><EmptyState>{query ? 'Nobody matches this search.' : view === 'staff' ? 'No staff yet. Add the first person above.' : 'Nobody is in this batch yet. Import a CSV file or add people one by one.'}</EmptyState></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border-light text-xs text-text-muted">
                  <th className="px-4 py-3 font-bold">{identity.register_number_label}</th>
                  <th className="px-4 py-3 font-bold">Name</th>
                  <th className="px-4 py-3 font-bold">Email</th>
                  <th className="px-4 py-3 font-bold">{view === 'staff' ? 'Role' : 'Section'}</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light">
                {shown.map((member) => (
                  <tr key={member.key}>
                    <td className="px-4 py-3 font-mono text-[13px] font-semibold">{member.regNo || '—'}</td>
                    <td className="px-4 py-3 font-bold">{member.name}</td>
                    <td className="px-4 py-3 text-[13px] text-text-muted">
                      {[member.personalEmail, member.collegeEmail].filter(Boolean).map((email) => <span key={email} className="block">{email}</span>)}
                      {!member.personalEmail && !member.collegeEmail && <span className="font-semibold text-amber-700">No email: cannot sign in</span>}
                    </td>
                    <td className="px-4 py-3 text-[13px]">{view === 'staff' ? (member.role === 'HOD' ? labels.hod : labels.faculty) : member.section || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${member.signedIn ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600'}`}>{member.signedIn ? 'Active' : 'Not signed in yet'}</span>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button type="button" aria-label={`Edit ${member.name}`} onClick={() => setDraft(member)} className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-black/5 hover:text-text-main"><Pencil className="h-4 w-4" /></button>
                      <button type="button" aria-label={`Remove ${member.name}`} onClick={() => setRemoving(member)} className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {draft && <MemberDialog draft={draft} onClose={() => setDraft(null)} onSaved={async (name) => { setDraft(null); success(`${name} was saved.`); await load() }} />}
      {removing && <RemoveDialog member={removing} canErase={session.isSuperadmin} onClose={() => setRemoving(null)} onRemoved={async (name) => { setRemoving(null); success(`${name} was removed.`); await load() }} />}
      {importing && <ImportDialog batch={batch} existing={new Set((members ?? []).map((member) => member.regNo.toUpperCase()))} onClose={() => setImporting(false)} onDone={load} />}
    </>
  )
}

function MemberDialog({ draft: initial, onClose, onSaved }: { draft: Draft; onClose: () => void; onSaved: (name: string) => Promise<void> }) {
  const { identity, labels } = useSettings()
  const { batches } = useActiveBatch()
  const { isSuperadmin } = useSession()
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const staff = draft.role === 'Faculty' || draft.role === 'HOD'
  const set = (changes: Partial<Draft>) => setDraft((current) => ({ ...current, ...changes }))
  const roles = [['Student', labels.student], ['Alumni', labels.alumni], ...(isSuperadmin ? [['Faculty', labels.faculty], ['HOD', labels.hod]] : [])]

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await send('PUT', {
        key: draft.key || undefined, name: draft.name, reg_no: draft.regNo, personal_email: draft.personalEmail,
        college_email: draft.collegeEmail, section: draft.section, role_label: draft.role, batch_id: staff ? null : draft.batchId,
      })
      await onSaved(draft.name)
    } catch (cause) {
      setError((cause as Error).message)
      setBusy(false)
    }
  }

  return (
    <Modal title={initial.key ? 'Edit person' : 'Add person'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name"><input required autoFocus maxLength={120} value={draft.name} onChange={(e) => set({ name: e.target.value })} className={inputClass} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role">
            <select value={draft.role} onChange={(e) => set({ role: e.target.value })} className={inputClass}>
              {roles.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </Field>
          <Field label={staff ? `${identity.register_number_label} (optional)` : identity.register_number_label}>
            <input required={!staff} value={draft.regNo} placeholder={identity.register_number_example} onChange={(e) => set({ regNo: e.target.value })} className={inputClass} />
          </Field>
        </div>
        {!staff && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Batch">
              <select required value={draft.batchId ?? batches[0]?.id ?? ''} onChange={(e) => set({ batchId: e.target.value })} className={inputClass}>
                {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.batch_code}</option>)}
              </select>
            </Field>
            <Field label="Section">
              {identity.sections.length ? (
                <select value={draft.section} onChange={(e) => set({ section: e.target.value })} className={inputClass}>
                  <option value="">None</option>
                  {identity.sections.map((section) => <option key={section}>{section}</option>)}
                </select>
              ) : <input value={draft.section} onChange={(e) => set({ section: e.target.value })} className={inputClass} />}
            </Field>
          </div>
        )}
        <Field label="Personal email"><input type="email" value={draft.personalEmail} onChange={(e) => set({ personalEmail: e.target.value })} className={inputClass} /></Field>
        <Field label="College email" hint="Either address can be used to sign in."><input type="email" value={draft.collegeEmail} onChange={(e) => set({ collegeEmail: e.target.value })} className={inputClass} /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={busy}>Save</Button>
        </div>
      </form>
    </Modal>
  )
}

function RemoveDialog({ member, canErase, onClose, onRemoved }: { member: Member; canErase: boolean; onClose: () => void; onRemoved: (name: string) => Promise<void> }) {
  const [erase, setErase] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Modal title={`Remove ${member.name}?`} onClose={onClose}>
      <p className="text-sm text-text-muted">They are signed out and can no longer sign in. Their attendance and results are kept, unless you delete them below.</p>
      {canErase && member.signedIn && (
        <label className="mt-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <input type="checkbox" checked={erase} onChange={(e) => setErase(e.target.checked)} className="mt-0.5 h-4 w-4 accent-red-600" />
          <span><strong>Also delete their account and all their data.</strong> This cannot be undone.</span>
        </label>
      )}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" busy={busy} onClick={async () => {
          setBusy(true)
          setError('')
          try {
            await send('DELETE', { key: member.key, erase })
            await onRemoved(member.name)
          } catch (cause) {
            setError((cause as Error).message)
            setBusy(false)
          }
        }}>{erase ? 'Remove and delete data' : 'Remove'}</Button>
      </div>
    </Modal>
  )
}
