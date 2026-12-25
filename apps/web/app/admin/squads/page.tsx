'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronDown, Crown, GraduationCap, Pencil, Plus, Search, Trash2, WandSparkles } from 'lucide-react'
import { WithBatch, type Batch } from '@/components/admin/active-batch'
import { Button, Card, EmptyState, Field, Modal, Notice, PageHeader, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSettings } from '@/components/providers/settings-provider'
import { createClient } from '@/lib/supabase/client'

interface Student { id: string; name: string; reg_no: string; team_uuid: string | null }
interface Team { id: string; team_name: string; team_code: string; target_size: number; team_leader_id: string | null }
interface Mentor { id: string; name: string }

const selectClass = 'h-10 w-full rounded-lg border border-border-light bg-white px-2 text-[13px] outline-none focus:border-brand sm:w-44'

export default function SquadsPage() {
  return <WithBatch>{(batch) => <Squads batch={batch} />}</WithBatch>
}

function Squads({ batch }: { batch: Batch }) {
  const supabase = useMemo(() => createClient(), [])
  const { labels } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [data, setData] = useState<{ teams: Team[]; students: Student[]; mentors: Mentor[]; mentorOf: Record<string, string> } | null>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<Partial<Team> | null>(null)
  const [removing, setRemoving] = useState<Team | null>(null)
  const [balancing, setBalancing] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [teams, students, mentors, assignments] = await Promise.all([
      supabase.from('teams').select('id, team_name, team_code, target_size, team_leader_id').eq('batch_id', batch.id).order('team_code'),
      supabase.from('users').select('id, name, reg_no, team_uuid').eq('batch_id', batch.id).eq('role_label', 'Student').order('reg_no'),
      supabase.rpc('list_mentors'),
      supabase.from('mentor_assignments').select('student_id, mentor_id').eq('batch_id', batch.id).eq('active', true),
    ])
    const problem = [teams, students, mentors, assignments].find((result) => result.error)?.error
    if (problem) failure(problem)
    setData({
      teams: teams.data ?? [], students: students.data ?? [], mentors: mentors.data ?? [],
      mentorOf: Object.fromEntries((assignments.data ?? []).map((row) => [row.student_id, row.mentor_id])),
    })
  }, [supabase, batch.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function run(action: PromiseLike<{ data: unknown; error: { message: string } | null }>, done?: (result: Record<string, number>) => string) {
    setBusy(true)
    const { data: result, error } = await action
    if (error) failure(error)
    else {
      if (done) success(done((result ?? {}) as Record<string, number>))
      await load()
    }
    setBusy(false)
  }

  if (!data) return <div className="h-72 animate-pulse rounded-2xl border border-border-light bg-white" />
  const { teams, students, mentors, mentorOf } = data
  const term = query.trim().toLowerCase()
  const matches = students.filter((student) => `${student.name} ${student.reg_no}`.toLowerCase().includes(term))
  const unassigned = matches.filter((student) => !student.team_uuid)
  const withoutMentor = students.filter((student) => !mentorOf[student.id]).length

  const row = (student: Student, team: Team | null) => (
    <li key={student.id} className="flex flex-col gap-2 px-5 py-3 md:flex-row md:items-center">
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{student.name}</p><p className="font-mono text-xs text-text-muted">{student.reg_no}</p></div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {team && (
          <button type="button" disabled={busy || team.team_leader_id === student.id} onClick={() => void run(supabase.rpc('set_team_leader', { p_team_id: team.id, p_user_id: student.id }), () => `${student.name} leads ${team.team_name} now.`)} className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border px-3 text-[13px] font-bold ${team.team_leader_id === student.id ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-border-light text-text-muted hover:text-text-main'}`}>
            <Crown className="h-3.5 w-3.5" /> {team.team_leader_id === student.id ? labels.team_leader : 'Make leader'}
          </button>
        )}
        <select aria-label={`Squad of ${student.name}`} disabled={busy} value={student.team_uuid ?? ''} onChange={(event) => void run(supabase.rpc('assign_team_member', { p_user_id: student.id, p_team_id: event.target.value }))} className={selectClass}>
          <option value="" disabled>Choose squad…</option>
          {teams.map((entry) => <option key={entry.id} value={entry.id}>{entry.team_name}</option>)}
        </select>
        <select aria-label={`Mentor of ${student.name}`} disabled={busy || !mentors.length} value={mentorOf[student.id] ?? ''} onChange={(event) => void run(supabase.rpc('assign_student_mentor', { p_student_id: student.id, p_mentor_id: event.target.value }))} className={selectClass}>
          <option value="" disabled>{mentors.length ? 'Choose mentor…' : 'No mentors yet'}</option>
          {mentors.map((mentor) => <option key={mentor.id} value={mentor.id}>{mentor.name}</option>)}
        </select>
      </div>
    </li>
  )

  return (
    <>
      <PageHeader title="Squads and mentors" description={`${teams.length} squads and ${students.length} students in batch ${batch.batch_code}.`}>
        {withoutMentor > 0 && mentors.length > 0 && <Button variant="secondary" busy={busy} onClick={() => void run(supabase.rpc('pr_bulk_assign_mentors', { p_batch_id: batch.id }), (result) => `${result.assigned} students got a mentor.`)}><GraduationCap className="h-4 w-4" /> Assign mentors</Button>}
        {unassigned.length > 0 && <Button variant="secondary" onClick={() => setBalancing(true)}><WandSparkles className="h-4 w-4" /> Fill squads</Button>}
        <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" /> New squad</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {!students.length && <EmptyState>Nobody in this batch has signed in yet. Squads are filled with students who have.</EmptyState>}
      {students.length > 0 && <div className="relative sm:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or number" aria-label="Search students" className={`${inputClass} pl-9`} /></div>}

      {unassigned.length > 0 && (
        <Card className="!p-0">
          <h2 className="border-b border-border-light px-5 py-4 text-base">Without a squad ({unassigned.length})</h2>
          <ul className="max-h-[480px] divide-y divide-border-light overflow-y-auto">{unassigned.map((student) => row(student, null))}</ul>
        </Card>
      )}

      <div className="space-y-3">
        {teams.map((team) => {
          const members = matches.filter((student) => student.team_uuid === team.id)
          const total = students.filter((student) => student.team_uuid === team.id).length
          const leader = students.find((student) => student.id === team.team_leader_id)
          const expanded = open === team.id || (term !== '' && members.length > 0)
          return (
            <Card key={team.id} className="!p-0">
              <div className="flex items-center gap-1 pr-3">
                <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : team.id)} className="flex min-w-0 flex-1 items-center gap-4 px-5 py-4 text-left">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-[11px] font-black text-brand">{team.team_code}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-bold">{team.team_name}</span><span className="block truncate text-[13px] text-text-muted">{total} of {team.target_size} members{leader ? ` · led by ${leader.name}` : ' · no leader yet'}</span></span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${expanded ? 'rotate-180' : ''}`} />
                </button>
                <button type="button" onClick={() => setEditing(team)} aria-label={`Edit ${team.team_name}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-black/5"><Pencil className="h-4 w-4" /></button>
                <button type="button" onClick={() => setRemoving(team)} aria-label={`Delete ${team.team_name}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
              {expanded && (members.length ? <ul className="divide-y divide-border-light border-t border-border-light">{members.map((student) => row(student, team))}</ul> : <p className="border-t border-border-light px-5 py-4 text-sm text-text-muted">No members yet.</p>)}
            </Card>
          )
        })}
      </div>

      {mentors.length > 0 && students.length > 0 && (
        <Card title="Students per mentor">
          <ul className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {mentors.map((mentor) => <li key={mentor.id} className="flex justify-between gap-3"><span className="truncate">{mentor.name}</span><strong>{Object.values(mentorOf).filter((id) => id === mentor.id).length}</strong></li>)}
          </ul>
        </Card>
      )}

      {editing && <SquadDialog batchId={batch.id} teams={teams} initial={editing} onClose={() => setEditing(null)} onSaved={async (name) => { setEditing(null); success(`${name} was saved.`); await load() }} />}
      {balancing && <FillDialog count={unassigned.length} onClose={() => setBalancing(false)} onFill={(size) => { setBalancing(false); void run(supabase.rpc('auto_assign_unassigned_squads', { p_target_size: size, p_batch_id: batch.id }), (result) => `${result.assigned} students were placed in squads.`) }} />}
      {removing && (
        <Modal title={`Delete ${removing.team_name}?`} onClose={() => setRemoving(null)}>
          <p className="text-sm text-text-muted">Its members stay in the batch, without a squad.</p>
          <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button><Button variant="danger" onClick={() => { const team = removing; setRemoving(null); void run(supabase.from('teams').delete().eq('id', team.id), () => `${team.team_name} was deleted.`) }}>Delete</Button></div>
        </Modal>
      )}
    </>
  )
}

function SquadDialog({ batchId, teams, initial, onClose, onSaved }: { batchId: string; teams: Team[]; initial: Partial<Team>; onClose: () => void; onSaved: (name: string) => Promise<void> }) {
  const supabase = useMemo(() => createClient(), [])
  const [name, setName] = useState(initial.team_name ?? '')
  const [size, setSize] = useState(initial.target_size ?? 6)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const row = { team_name: name.trim(), target_size: size }
    const used = new Set(teams.map((team) => team.team_code))
    let number = 1
    while (used.has(`T${String(number).padStart(2, '0')}`)) number++
    const { error: problem } = initial.id
      ? await supabase.from('teams').update(row).eq('id', initial.id)
      : await supabase.from('teams').insert({ ...row, batch_id: batchId, team_code: `T${String(number).padStart(2, '0')}` })
    if (problem) {
      setError(problem.code === '23505' ? 'A squad with this name exists already.' : problem.message)
      setBusy(false)
    } else await onSaved(row.team_name)
  }

  return (
    <Modal title={initial.id ? 'Edit squad' : 'New squad'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name"><input required autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} /></Field>
        <Field label="Size"><input required type="number" min={3} max={20} value={Number.isNaN(size) ? '' : size} onChange={(e) => setSize(e.target.valueAsNumber)} className={inputClass} /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div>
      </form>
    </Modal>
  )
}

function FillDialog({ count, onClose, onFill }: { count: number; onClose: () => void; onFill: (size: number) => void }) {
  const [size, setSize] = useState(6)
  return (
    <Modal title="Fill squads" onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); onFill(size) }} className="space-y-4">
        <p className="text-sm text-text-muted">Places the {count} students without a squad evenly, and creates more squads if needed. Nobody is moved out of a squad.</p>
        <Field label="Students per squad"><input required type="number" min={3} max={20} value={Number.isNaN(size) ? '' : size} onChange={(e) => setSize(e.target.valueAsNumber)} className={inputClass} /></Field>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">Fill squads</Button></div>
      </form>
    </Modal>
  )
}
