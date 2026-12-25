'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Loading, Modal, Notice, PageHeader, SearchInput, Tabs, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/../../supabase/types/database.types'

type SupportCase = Database['public']['Tables']['support_cases']['Row']
type Student = Pick<Database['public']['Tables']['users']['Row'], 'id' | 'name' | 'reg_no'>
type View = 'open' | 'requested' | 'active' | 'review_due' | 'resolved' | 'all'

const EMPTY = { studentId: '', title: '', context: '', goal: '', reviewAt: '' }
const STATUS: Record<string, { label: string; tone: 'neutral' | 'good' | 'warn' | 'brand' }> = {
  suggested: { label: 'Suggested', tone: 'neutral' }, requested: { label: 'New request', tone: 'warn' }, active: { label: 'In progress', tone: 'brand' },
  review_due: { label: 'Time to check', tone: 'warn' }, resolved: { label: 'Done', tone: 'good' }, closed: { label: 'Closed', tone: 'neutral' },
}
const isOpen = (item: SupportCase) => !['resolved', 'closed'].includes(item.status)

export default function FacultyRecoveryHubPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [cases, setCases] = useState<SupportCase[] | null>(null)
  const [students, setStudents] = useState<Student[]>([])
  const [query, setQuery] = useState('')
  const [view, setView] = useState<View>('open')
  const [form, setForm] = useState<typeof EMPTY | null>(null)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [plans, people] = await Promise.all([
      supabase.from('support_cases').select('*').order('updated_at', { ascending: false }),
      supabase.from('users').select('id, name, reg_no').eq('role_label', 'Student').order('name'),
    ])
    if (plans.error || people.error) failure('The support plans could not be loaded. Refresh to try again.')
    setCases(plans.data ?? [])
    setStudents(people.data ?? [])
  }, [supabase, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function create(event: React.FormEvent) {
    event.preventDefault()
    if (!form) return
    setBusy(true)
    setFormError('')
    const { error } = await supabase.from('support_cases').insert({
      student_id: form.studentId, case_type: 'evidence_gap', title: form.title.trim(), context: form.context.trim(), status: 'active',
      owner_id: session.id, created_by: session.id, goal: form.goal.trim() || null, review_at: form.reviewAt ? new Date(form.reviewAt).toISOString() : null,
    })
    setBusy(false)
    if (error) return setFormError('The plan could not be saved. Try again.')
    setForm(null)
    success('Plan started. The student can see the goal and the date.')
    await load()
  }

  async function update(item: SupportCase, status: 'review_due' | 'resolved') {
    clear()
    const { error } = await supabase.from('support_cases').update({
      status, resolution: status === 'resolved' ? 'Recovery goal reviewed with the student.' : item.resolution, updated_at: new Date().toISOString(),
    }).eq('id', item.id)
    if (error) return failure('The plan could not be changed. Try again.')
    setCases((current) => current?.map((entry) => (entry.id === item.id ? { ...entry, status } : entry)) ?? null)
    success(status === 'resolved' ? 'Marked as done.' : 'Marked as time to check.')
  }

  if (!cases) return <Loading />

  const byId = new Map(students.map((student) => [student.id, student]))
  const shown = cases.filter((item) => {
    const student = byId.get(item.student_id)
    return (view === 'all' || (view === 'open' ? isOpen(item) : item.status === view))
      && `${item.title} ${item.context} ${student?.name ?? ''} ${student?.reg_no ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())
  })
  const start = <Button onClick={() => { setFormError(''); setForm(EMPTY) }}><Plus className="h-4 w-4" /> Start a plan</Button>

  return (
    <>
      <PageHeader title="Support plans" description="Help a student who has fallen behind. Only faculty and the student can see a plan.">{start}</PageHeader>
      <Notice notice={notice} onClose={clear} />
      {!cases.length ? <EmptyState title="No plans yet">When a student asks for help, or you start a plan, it appears here.</EmptyState> : (
        <>
          <Tabs<View> value={view} onChange={setView} tabs={[
            { id: 'open', label: 'Open', count: cases.filter(isOpen).length }, { id: 'requested', label: 'New requests' }, { id: 'active', label: 'In progress' }, { id: 'review_due', label: 'Time to check' }, { id: 'resolved', label: 'Done' }, { id: 'all', label: 'All' },
          ]} />
          <SearchInput label="Search student or plan" value={query} onChange={(event) => setQuery(event.target.value)} />
          {!shown.length && <EmptyState>{query ? 'Nothing matches this search.' : 'Nothing here right now.'}</EmptyState>}
          <div className="grid gap-4 lg:grid-cols-2">
            {shown.map((item) => {
              const student = byId.get(item.student_id)
              return (
                <Card key={item.id} className="flex flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><h2 className="text-lg">{item.title}</h2><p className="mt-1 text-sm text-text-muted">{student ? `${student.name}, ${student.reg_no}` : 'Student'}</p></div>
                    <Badge tone={STATUS[item.status]?.tone}>{STATUS[item.status]?.label ?? item.status}</Badge>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{item.context}</p>
                  {item.goal && <p className="mt-3 rounded-xl bg-page-bg p-3 text-sm leading-6"><strong>Goal:</strong> {item.goal}</p>}
                  {item.review_at && <p className="mt-3 text-sm text-text-muted">Check on {formatDate(item.review_at)}</p>}
                  {isOpen(item) && (
                    <div className="mt-auto flex flex-wrap justify-end gap-2 pt-4">
                      {item.status !== 'review_due' && <Button variant="secondary" onClick={() => void update(item, 'review_due')}>Time to check</Button>}
                      <Button onClick={() => void update(item, 'resolved')}>Mark as done</Button>
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        </>
      )}

      {form && (
        <Modal title="Start a support plan" onClose={() => setForm(null)}>
          <form onSubmit={create} className="space-y-4">
            <Field label="Student">
              <select required value={form.studentId} onChange={(event) => setForm({ ...form, studentId: event.target.value })} className={inputClass}>
                <option value="">Choose a student</option>{students.map((student) => <option key={student.id} value={student.id}>{student.name}, {student.reg_no}</option>)}
              </select>
            </Field>
            <Field label="Title"><input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Catch up on DBMS" className={inputClass} /></Field>
            <Field label="Why does the student need help?"><textarea required minLength={10} rows={3} value={form.context} onChange={(event) => setForm({ ...form, context: event.target.value })} className={inputClass} /></Field>
            <Field label="Goal (optional)" hint="Something small that you can both check."><textarea rows={2} value={form.goal} onChange={(event) => setForm({ ...form, goal: event.target.value })} className={inputClass} /></Field>
            <Field label="Check progress on"><input required type="datetime-local" value={form.reviewAt} onChange={(event) => setForm({ ...form, reviewAt: event.target.value })} className={inputClass} /></Field>
            {formError && <p role="alert" className="text-sm font-semibold text-red-700">{formError}</p>}
            <Button type="submit" busy={busy} className="w-full">Start plan</Button>
          </form>
        </Modal>
      )}
    </>
  )
}
