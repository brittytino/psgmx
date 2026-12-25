'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Badge, Button, buttonClass, Card, Field, inputClass, Loading, Notice, PageHeader, useNotice } from '@/components/kit'
import { useSession } from '@/components/portal/session-context'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Project { id: string; title: string; description: string | null; guide_name: string | null; status: string; repository_url: string | null }
interface Entry { id: string; text: string; created_at: string }

const STATUS: Record<string, { label: string; tone: 'neutral' | 'brand' | 'good' }> = {
  proposal: { label: 'Proposal', tone: 'neutral' }, in_progress: { label: 'In progress', tone: 'brand' },
  completed: { label: 'Completed', tone: 'good' }, archived: { label: 'Archived', tone: 'neutral' },
}

function Entries({ entries }: { entries: Entry[] }) {
  return (
    <ul className="divide-y divide-border-light">
      {entries.map((entry) => <li key={entry.id} className="py-3 first:pt-0 last:pb-0"><p className="whitespace-pre-wrap break-words text-[15px] leading-6 text-text-main">{entry.text}</p><p className="mt-1 text-sm text-text-muted">{formatDate(entry.created_at)}</p></li>)}
    </ul>
  )
}

export default function ProjectPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [project, setProject] = useState<Project | null>(null)
  const [logs, setLogs] = useState<Entry[]>([])
  const [feedback, setFeedback] = useState<Entry[]>([])
  const [form, setForm] = useState({ title: '', description: '', guide_name: '', repository_url: '' })
  const [note, setNote] = useState('')
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('fyp_projects').select('id, title, description, guide_name, status, repository_url')
      .eq('student_id', session.id).order('updated_at', { ascending: false }).limit(1).maybeSingle()
    if (error) {
      failure('Your project could not be loaded. Check your connection and try again.')
      return setState('failed')
    }
    if (data) {
      const [progress, comments] = await Promise.all([
        supabase.from('fyp_progress_logs').select('id, note, created_at').eq('project_id', data.id).order('created_at', { ascending: false }),
        supabase.from('fyp_feedback').select('id, comment, created_at').eq('project_id', data.id).order('created_at', { ascending: false }),
      ])
      if (progress.error || comments.error) failure('Your updates could not be loaded. Check your connection and open this page again.')
      setLogs((progress.data ?? []).map((row) => ({ id: row.id, text: row.note, created_at: row.created_at })))
      setFeedback((comments.data ?? []).map((row) => ({ id: row.id, text: row.comment, created_at: row.created_at })))
    }
    setProject(data)
    setState('ready')
  }, [supabase, session.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function create(event: React.FormEvent) {
    event.preventDefault()
    if (!form.title.trim()) return
    setBusy(true)
    const { error } = await supabase.from('fyp_projects').insert({
      student_id: session.id, batch_id: session.batchId, title: form.title.trim(),
      description: form.description.trim() || null, guide_name: form.guide_name.trim() || null, repository_url: form.repository_url.trim() || null,
    })
    if (error) failure('Your project could not be saved. Please try again.')
    else {
      success('Your project is saved. Add an update whenever you make progress.')
      await load()
    }
    setBusy(false)
  }

  async function addUpdate(event: React.FormEvent) {
    event.preventDefault()
    if (!project || !note.trim()) return
    setBusy(true)
    const { data, error } = await supabase.from('fyp_progress_logs').insert({ project_id: project.id, student_id: session.id, note: note.trim() }).select('id, note, created_at').single()
    if (error) failure('Your update could not be saved. Please try again.')
    else {
      clear()
      setLogs((current) => [{ id: data.id, text: data.note, created_at: data.created_at }, ...current])
      setNote('')
    }
    setBusy(false)
  }

  if (state === 'loading') return <Loading />
  const input = (key: keyof typeof form, props: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <input value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className={inputClass} {...props} />

  return (
    <>
      <PageHeader title="Final-year project" description="Write down your progress every week. It helps you talk about your project in interviews." />
      <Notice notice={notice} onClose={clear} />
      {state === 'failed' && <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>}

      {state === 'ready' && !project && (
        <Card title="Add your project">
          <form onSubmit={create} className="space-y-4">
            <Field label="Title">{input('title', { required: true })}</Field>
            <Field label="What does it do?"><textarea rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="The problem it solves and the tools you use" className={inputClass} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Your guide">{input('guide_name', { placeholder: 'Name of your faculty guide' })}</Field>
              <Field label="Link to the code">{input('repository_url', { type: 'url', placeholder: 'https://github.com/you/project' })}</Field>
            </div>
            <Button type="submit" busy={busy}>Save project</Button>
          </form>
        </Card>
      )}

      {project && (
        <>
          <Card title={project.title} description={project.guide_name ? `Guide: ${project.guide_name}` : undefined} actions={<Badge tone={STATUS[project.status]?.tone}>{STATUS[project.status]?.label ?? project.status}</Badge>}>
            <p className="whitespace-pre-wrap text-[15px] leading-6 text-text-muted">{project.description || 'No description yet.'}</p>
            {project.repository_url && <a href={project.repository_url} target="_blank" rel="noopener noreferrer" className={`${buttonClass('secondary')} mt-5`}>Open the code <ExternalLink className="h-4 w-4" /></a>}
          </Card>
          {feedback.length > 0 && <Card title="From your guide"><Entries entries={feedback} /></Card>}
          <Card title="Weekly updates">
            <form onSubmit={addUpdate} className="mb-5 flex flex-col gap-3 sm:flex-row">
              <input value={note} onChange={(event) => setNote(event.target.value)} aria-label="What did you do this week?" placeholder="What did you do this week?" className={inputClass} />
              <Button type="submit" busy={busy} disabled={!note.trim()} className="shrink-0">Add update</Button>
            </form>
            {logs.length > 0 ? <Entries entries={logs} /> : <p className="text-sm text-text-muted">No updates yet.</p>}
          </Card>
        </>
      )}
    </>
  )
}
