'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Linkedin, Mail } from 'lucide-react'
import Avatar from '@/components/basic/Avatar'
import { Badge, Button, Card, EmptyState, Loading, Notice, PageHeader, Toggle, useNotice } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { getCurrentProfile } from '@/lib/current-profile'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Person { id: string; name: string; regNo: string | null; email: string | null; linkedin: string | null; job: string }
interface Question { id: string; student_id: string; topic: string; question: string; status: string; created_at: string }

const job = (role: string | null, company: string | null) => [role, company].filter(Boolean).join(' at ')
const STATUS: Record<string, { label: string; tone: 'neutral' | 'good' | 'warn' }> = {
  pending: { label: 'New', tone: 'warn' }, accepted: { label: 'You said yes', tone: 'good' }, declined: { label: 'You said no', tone: 'neutral' }, redirected: { label: 'Passed on', tone: 'neutral' },
}

export default function AlumniLineagePage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { identity } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [juniors, setJuniors] = useState<Person[]>([])
  const [senior, setSenior] = useState<Person | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [open, setOpen] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')

  const load = useCallback(async () => {
    // Nobody may read another person's row; these two functions return only the caller's own senior and juniors.
    const [me, above, below, asked] = await Promise.all([
      getCurrentProfile(supabase),
      supabase.rpc('get_my_lineage'),
      supabase.rpc('get_my_juniors'),
      supabase.from('lineage_requests').select('id, student_id, topic, question, status, created_at').eq('alumni_id', session.id).order('created_at', { ascending: false }).limit(30),
    ])
    if (!me || above.error || below.error || asked.error) failure('Some of this page could not be loaded. Refresh to try again.')
    setOpen(me ? Boolean(me.mentorship_open) : null)
    const first = above.data?.[0]
    setSenior(first ? {
      id: first.senior_user_id, name: first.senior_name, regNo: first.senior_reg_no, email: first.senior_email, linkedin: first.senior_linkedin_url,
      job: job(first.senior_current_role_title, first.senior_current_company),
    } : null)
    setJuniors((below.data ?? []).map((row) => ({
      id: row.junior_user_id, name: row.junior_name, regNo: row.junior_reg_no, email: row.junior_email, linkedin: row.junior_linkedin_url,
      job: job(row.junior_current_role_title, row.junior_current_company),
    })))
    setQuestions(asked.data ?? [])
    setLoading(false)
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function changeOpen(value: boolean) {
    setOpen(value)
    const { error } = await supabase.from('users').update({ mentorship_open: value }).eq('id', session.id)
    if (error) {
      setOpen(!value)
      failure('This could not be saved. Try again.')
    } else success(value ? 'Your juniors can ask you questions now.' : 'Your juniors see that you are not taking questions.')
  }

  async function respond(id: string, status: 'accepted' | 'declined') {
    setBusyId(id)
    const { error } = await supabase.from('lineage_requests').update({ status, responded_at: new Date().toISOString() }).eq('id', id)
    if (error) failure('Your answer could not be saved. Try again.')
    else {
      setQuestions((current) => current.map((entry) => (entry.id === id ? { ...entry, status } : entry)))
      success(status === 'accepted' ? 'Your junior sees that you said yes. Now write to them.' : 'Your junior sees that you cannot help this time.')
    }
    setBusyId('')
  }

  if (loading) return <Loading />

  const byId = new Map(juniors.map((junior) => [junior.id, junior]))
  return (
    <>
      <PageHeader title="My juniors" pose="wave" description={`People from each batch are matched by the end of their ${identity.register_number_label.toLowerCase()}.`} />
      <Notice notice={notice} onClose={clear} />
      {open !== null && <Toggle label="Open to questions" hint="Juniors can see that you are happy to help, and how to reach you." checked={open} onChange={(value) => void changeOpen(value)} />}

      {questions.length > 0 && (
        <Card title="Questions for you">
          <ul className="divide-y divide-border-light">
            {questions.map((item) => {
              const junior = byId.get(item.student_id)
              return (
                <li key={item.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><h3 className="text-base">{item.topic}</h3><p className="text-sm text-text-muted">{junior?.name ?? 'A junior'}, {formatDate(item.created_at)}</p></div>
                    <Badge tone={STATUS[item.status]?.tone}>{STATUS[item.status]?.label ?? item.status}</Badge>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{item.question}</p>
                  {item.status === 'pending' && (
                    <div className="mt-3 flex gap-2">
                      <Button busy={busyId === item.id} onClick={() => void respond(item.id, 'accepted')}>Yes, I can help</Button>
                      <Button variant="secondary" disabled={busyId === item.id} onClick={() => void respond(item.id, 'declined')}>Not this time</Button>
                    </div>
                  )}
                  {item.status === 'accepted' && junior && <Contacts person={junior} />}
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {juniors.length ? (
        <Card title={juniors.length === 1 ? 'Your junior' : `Your ${juniors.length} juniors`}>
          <ul className="divide-y divide-border-light">{juniors.map((person) => <PersonRow key={person.id} person={person} contacts={Boolean(open)} />)}</ul>
          {!open && <p className="mt-4 text-sm text-text-muted">Switch on “Open to questions” to see how to reach them.</p>}
        </Card>
      ) : <EmptyState title="No junior yet">You get one when the student with a matching number joins.</EmptyState>}
      {senior && <Card title="Your senior"><ul><PersonRow person={senior} contacts /></ul></Card>}
    </>
  )
}

function PersonRow({ person, contacts }: { person: Person; contacts: boolean }) {
  return (
    <li className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
      <Avatar name={person.name} size={44} />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{person.name}</p>
        <p className="text-sm text-text-muted">{[person.regNo, person.job].filter(Boolean).join(', ')}</p>
        {contacts && <Contacts person={person} />}
      </div>
    </li>
  )
}

function Contacts({ person }: { person: Person }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {person.email && <a href={`mailto:${person.email}`} className={buttonClass('secondary')}><Mail className="h-4 w-4" aria-hidden="true" /> Email</a>}
      {person.linkedin && <a href={person.linkedin} target="_blank" rel="noreferrer" className={buttonClass('secondary')}><Linkedin className="h-4 w-4" aria-hidden="true" /> LinkedIn</a>}
    </div>
  )
}
