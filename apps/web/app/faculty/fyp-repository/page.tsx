'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Download, ExternalLink } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Loading, Notice, PageHeader, Progress, SearchInput, Tabs, useNotice } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { downloadCsv } from '@/lib/csv'
import { formatDate, localDay } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

type Status = 'proposal' | 'in_progress' | 'completed' | 'archived'
interface Project {
  id: string; title: string; description: string | null; guide_name: string | null; team_members_count: number; status: Status
  repository_url: string | null; created_at: string; users?: { name: string; reg_no: string } | null
}
interface Update { id: string; note: string; created_at: string; fyp_projects: { title: string } | null }
type View = 'all' | 'mine' | Status

const STATUS: Record<Status, { label: string; tone: 'neutral' | 'good' | 'warn' | 'brand' }> = {
  proposal: { label: 'Proposal', tone: 'warn' }, in_progress: { label: 'In progress', tone: 'brand' }, completed: { label: 'Completed', tone: 'good' }, archived: { label: 'Archived', tone: 'neutral' },
}
const PAGE = 10

export default function FacultyProjectsPage() {
  const supabase = useMemo(() => createClient(), [])
  const me = useSession().name.trim().toLowerCase()
  const { notice, failure, clear } = useNotice()
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [updates, setUpdates] = useState<Update[]>([])
  const [view, setView] = useState<View>('all')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)

  useEffect(() => {
    void Promise.all([
      fetch('/api/projects').then((response) => (response.ok ? response.json() : null)).catch(() => null),
      supabase.from('fyp_progress_logs').select('id, note, created_at, fyp_projects(title)').order('created_at', { ascending: false }).limit(5),
    ]).then(([answer, notes]) => {
      if (!answer?.success) failure('The projects could not be loaded. Refresh to try again.')
      setProjects(answer?.projects ?? [])
      setUpdates((notes.data ?? []) as unknown as Update[])
    })
  }, [supabase, failure])

  if (!projects) return <Loading />

  const isMine = (project: Project) => Boolean(me) && project.guide_name?.trim().toLowerCase() === me
  const count = (status: Status) => projects.filter((project) => project.status === status).length
  const term = query.trim().toLowerCase()
  const shown = projects.filter((project) =>
    (view === 'all' || (view === 'mine' ? isMine(project) : project.status === view))
    && `${project.title} ${project.users?.name ?? ''} ${project.users?.reg_no ?? ''} ${project.guide_name ?? ''}`.toLowerCase().includes(term))
  const perGuide = new Map<string, number>()
  for (const { guide_name } of projects) if (guide_name?.trim()) perGuide.set(guide_name.trim(), (perGuide.get(guide_name.trim()) ?? 0) + 1)
  const guides = [...perGuide].sort((a, b) => b[1] - a[1]).slice(0, 6)

  function exportCsv() {
    downloadCsv(`fyp-projects-${localDay()}.csv`, [
      ['Title', 'Student', 'Register No', 'Guide', 'Status', 'Members', 'Repository', 'Created'],
      ...shown.map((project) => [project.title, project.users?.name, project.users?.reg_no, project.guide_name, STATUS[project.status].label, project.team_members_count, project.repository_url, localDay(new Date(project.created_at))]),
    ])
  }

  return (
    <>
      <PageHeader title="Final-year projects" pose="read" description="See every project, its guide and how far it is.">
        <Button variant="secondary" onClick={exportCsv} disabled={!shown.length}><Download className="h-4 w-4" /> Export</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {!projects.length ? <EmptyState title="No projects yet" pose="work">Projects appear here when students register them.</EmptyState> : (
        <>
          <Tabs<View> value={view} onChange={(next) => { setView(next); setLimit(PAGE) }} tabs={[
            { id: 'all', label: 'All', count: projects.length }, { id: 'mine', label: 'I guide', count: projects.filter(isMine).length },
            ...(Object.keys(STATUS) as Status[]).map((id) => ({ id, label: STATUS[id].label, count: count(id) })),
          ]} />
          <SearchInput label="Search title, student or guide" value={query} onChange={(event) => setQuery(event.target.value)} />
          {!shown.length ? <EmptyState>{term ? 'Nothing matches this search.' : view === 'mine' ? 'No project names you as its guide.' : 'Nothing here.'}</EmptyState> : (
            <Card className="!p-0">
              <ul className="divide-y divide-border-light">
                {shown.slice(0, limit).map((project) => (
                  <li key={project.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <div className="min-w-0">
                      <p className="font-bold">{project.title}</p>
                      <p className="text-sm text-text-muted">{project.users ? `${project.users.name}, ${project.users.reg_no}` : 'Unknown student'}</p>
                      <p className="text-sm text-text-muted">{project.guide_name ? `Guide: ${project.guide_name}` : 'No guide yet'}, {project.team_members_count} {project.team_members_count === 1 ? 'member' : 'members'}</p>
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-3">
                      <Badge tone={STATUS[project.status].tone}>{STATUS[project.status].label}</Badge>
                      {project.repository_url && <a href={project.repository_url} target="_blank" rel="noreferrer" aria-label={`Open the code of ${project.title}`} className={buttonClass('secondary')}>Code <ExternalLink className="h-4 w-4" aria-hidden="true" /></a>}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {limit < shown.length && <Button variant="secondary" className="w-full" onClick={() => setLimit(limit + PAGE)}>Show more</Button>}
          {(guides.length > 0 || updates.length > 0) && (
            <div className="grid items-start gap-5 lg:grid-cols-2">
              {guides.length > 0 && (
                <Card title="Projects per guide">
                  <ul className="space-y-4">
                    {guides.map(([name, number]) => <li key={name}><p className="mb-1.5 flex justify-between gap-3 text-sm font-semibold"><span className="truncate">{name}</span><span>{number}</span></p><Progress value={(number / guides[0][1]) * 100} label={`${name}: ${number}`} /></li>)}
                  </ul>
                </Card>
              )}
              {updates.length > 0 && (
                <Card title="Latest updates">
                  <ul className="divide-y divide-border-light">
                    {updates.map((update) => <li key={update.id} className="py-3 first:pt-0 last:pb-0"><p className="flex justify-between gap-3 text-sm"><strong className="min-w-0 truncate">{update.fyp_projects?.title ?? 'A project'}</strong><span className="shrink-0 text-text-muted">{formatDate(update.created_at)}</span></p><p className="mt-1 line-clamp-2 text-sm text-text-muted">{update.note}</p></li>)}
                  </ul>
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </>
  )
}
