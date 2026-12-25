'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, EmptyState, Field, Loading, Notice, PageHeader, SearchInput, Stat, Tabs, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/../../supabase/types/database.types'

type Request = Database['public']['Tables']['mentorship_requests']['Row']
type Student = Pick<Database['public']['Tables']['users']['Row'], 'id' | 'name' | 'reg_no'>
type View = 'active' | 'requested' | 'accepted' | 'answered' | 'declined' | 'all'

const STATUS: Record<string, { label: string; tone: 'neutral' | 'good' | 'warn' | 'brand' }> = {
  requested: { label: 'New', tone: 'warn' }, accepted: { label: 'Accepted', tone: 'brand' }, answered: { label: 'Answered', tone: 'good' },
  declined: { label: 'Declined', tone: 'neutral' }, redirected: { label: 'Passed on', tone: 'neutral' }, cancelled: { label: 'Cancelled', tone: 'neutral' },
}
const CONTACT: Record<string, string> = { async: 'Prefers a written answer', call: 'Prefers a call', in_person: 'Prefers to meet' }

export default function FacultyMentorshipPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [requests, setRequests] = useState<Request[] | null>(null)
  const [students, setStudents] = useState<Map<string, Student>>(new Map())
  const [query, setQuery] = useState('')
  const [view, setView] = useState<View>('active')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState('')

  const load = useCallback(async () => {
    const [asked, people] = await Promise.all([
      supabase.from('mentorship_requests').select('*').order('updated_at', { ascending: false }),
      supabase.from('users').select('id, name, reg_no').eq('role_label', 'Student').order('name'),
    ])
    if (asked.error || people.error) failure('The requests could not be loaded. Refresh to try again.')
    setRequests(asked.data ?? [])
    setStudents(new Map((people.data ?? []).map((student) => [student.id, student])))
  }, [supabase, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function answer(item: Request, status: 'accepted' | 'answered' | 'declined') {
    setBusyId(item.id)
    clear()
    const now = new Date().toISOString()
    const { error } = await supabase.from('mentorship_requests').update({
      mentor_id: status === 'declined' ? item.mentor_id : session.id,
      status,
      resolution_note: notes[item.id]?.trim() || null,
      resolved_at: status === 'accepted' ? null : now,
      updated_at: now,
    }).eq('id', item.id)
    if (error) failure('Your answer could not be saved. Try again.')
    else {
      success(status === 'accepted' ? 'Request accepted. Now agree on one small next step with the student.' : status === 'answered' ? 'Marked as answered.' : 'Request declined.')
      await load()
    }
    setBusyId('')
  }

  if (!requests) return <Loading />

  const count = (status: string) => requests.filter((item) => item.status === status).length
  const isOpen = (item: Request) => ['requested', 'accepted'].includes(item.status)
  const shown = requests.filter((item) => {
    const student = students.get(item.requester_id)
    return (view === 'all' || (view === 'active' ? isOpen(item) : item.status === view))
      && `${item.topic} ${item.context} ${student?.name ?? ''} ${student?.reg_no ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())
  })

  return (
    <>
      <PageHeader title="Mentoring" pose="work" description="Students ask for advice here. Accept a request, help, and write down the next step." />
      <Notice notice={notice} onClose={clear} />
      {!requests.length ? <EmptyState title="No requests yet">When a student asks for a mentor, the request appears here.</EmptyState> : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Waiting for an answer" value={count('requested')} />
            <Stat label="Accepted" value={count('accepted')} hint="Not answered yet" />
          </div>
          <Tabs<View> value={view} onChange={setView} tabs={[
            { id: 'active', label: 'Open' }, { id: 'requested', label: 'New' }, { id: 'accepted', label: 'Accepted' }, { id: 'answered', label: 'Answered' }, { id: 'declined', label: 'Declined' }, { id: 'all', label: 'All' },
          ]} />
          <SearchInput label="Search student or topic" value={query} onChange={(event) => setQuery(event.target.value)} />
          {!shown.length && (query ? <EmptyState>Nothing matches this search.</EmptyState> : view === 'active' ? <EmptyState title="All answered" pose="jump">New requests appear here.</EmptyState> : <EmptyState>Nothing here.</EmptyState>)}
          <div className="grid gap-4 lg:grid-cols-2">
            {shown.map((item) => {
              const student = students.get(item.requester_id)
              return (
                <Card key={item.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><h2 className="text-lg">{item.topic}</h2><p className="mt-1 text-sm text-text-muted">{student ? `${student.name}, ${student.reg_no}` : 'Student'}</p></div>
                    <Badge tone={STATUS[item.status]?.tone}>{STATUS[item.status]?.label ?? item.status}</Badge>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{item.context}</p>
                  <p className="mt-2 text-sm text-text-muted">{CONTACT[item.preferred_response]}</p>
                  {item.resolution_note && <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm leading-6 text-emerald-900"><strong>Next step:</strong> {item.resolution_note}</p>}
                  {isOpen(item) && (
                    <>
                      <Field label="Your answer or the next step" className="mt-4">
                        <textarea rows={3} value={notes[item.id] ?? ''} onChange={(event) => setNotes({ ...notes, [item.id]: event.target.value })} className={inputClass} />
                      </Field>
                      <div className="mt-4 flex justify-end gap-2">
                        {item.status === 'requested' ? (
                          <>
                            <Button variant="secondary" disabled={busyId === item.id} onClick={() => void answer(item, 'declined')}>Decline</Button>
                            <Button busy={busyId === item.id} onClick={() => void answer(item, 'accepted')}>Accept</Button>
                          </>
                        ) : <Button busy={busyId === item.id} disabled={!notes[item.id]?.trim()} onClick={() => void answer(item, 'answered')}>Mark as answered</Button>}
                      </div>
                    </>
                  )}
                </Card>
              )
            })}
          </div>
        </>
      )}
    </>
  )
}
