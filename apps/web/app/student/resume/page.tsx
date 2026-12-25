'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Circle, Plus, Printer, Trash2 } from 'lucide-react'
import { Button, Card, Field, Loading, Notice, PageHeader, Progress, Tabs, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { printResume, ResumeSheet } from '@/components/placements/ResumeSheet'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { getCurrentProfile } from '@/lib/current-profile'
import { checkResume, emptyEntry, emptyResume, readResume, type Resume, type ResumeEntry } from '@/lib/resume'
import { createClient } from '@/lib/supabase/client'
import type { Json } from '@/../../supabase/types/database.types'

type Lists = 'education' | 'projects' | 'experience'
const LISTS: Record<Lists, { title: string; add: string; description: string; fields: [string, string, string]; example: string }> = {
  education: { title: 'Education', add: 'Add a course', description: 'Your latest course first.', fields: ['Course and marks', 'College or school', 'Years'], example: 'MCA, CGPA 8.4' },
  projects: { title: 'Projects', add: 'Add a project', description: 'Your two or three best ones. This is what recruiters ask about.', fields: ['Name', 'Built with', 'When'], example: 'Bus tracker' },
  experience: { title: 'Internships and jobs', add: 'Add an internship or job', description: 'Leave this out if you have none. That is fine for a first job.', fields: ['Role', 'Company', 'When'], example: 'Web development intern' },
}

export default function ResumePage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { institution, institution: { programme } } = useSettings()
  const { notice, failure, clear } = useNotice()
  const [resume, setResume] = useState<Resume | null>(null)
  const [saved, setSaved] = useState<'saved' | 'saving' | 'unsaved'>('saved')
  const [view, setView] = useState<'write' | 'look'>('write')
  const dirty = useRef(false)

  useEffect(() => {
    void Promise.all([
      supabase.from('resumes').select('content').eq('user_id', session.id).maybeSingle(),
      supabase.from('placement_profiles').select('phone').eq('user_id', session.id).maybeSingle(),
      getCurrentProfile(supabase),
    ]).then(([stored, marks, me]) => {
      if (stored.error) return failure('Your resume could not be loaded. Check your connection and refresh.')
      if (stored.data) return setResume(readResume(stored.data.content))
      // The first time, start from what the app already knows.
      setResume({
        ...emptyResume(), name: me?.name ?? session.name, email: me?.personal_email || me?.email || session.email, phone: marks.data?.phone ?? '', city: institution.city,
        links: [me?.linkedin_url, me?.github_url].filter((link): link is string => Boolean(link)),
        skills: [{ group: 'Languages', items: '' }, { group: 'Tools', items: (me?.skills ?? []).join(', ') }],
        education: [{ ...emptyEntry(), title: programme, place: institution.name }], projects: [emptyEntry(), emptyEntry()],
      })
    })
  }, [supabase, session.id, session.name, session.email, institution.city, institution.name, programme, failure])

  // Saves by itself a moment after the last change.
  useEffect(() => {
    if (!resume || !dirty.current) return
    const timer = setTimeout(async () => {
      setSaved('saving')
      const { error } = await supabase.from('resumes').upsert({ user_id: session.id, content: resume as unknown as Json })
      if (error) {
        setSaved('unsaved')
        failure(error.code === '23514' ? 'Your resume is too long to save. Shorten it a little.' : 'Your last changes are not saved yet. Check your connection; the next change tries again.')
      } else { dirty.current = false; setSaved('saved'); clear() }
    }, 800)
    return () => clearTimeout(timer)
  }, [resume, supabase, session.id, failure, clear])
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty.current) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  if (!resume) return notice ? <><PageHeader title="My resume" /><Notice notice={notice} onClose={clear} /></> : <Loading />

  const change = (changes: Partial<Resume>) => { dirty.current = true; setSaved('unsaved'); setResume({ ...resume, ...changes }) }
  const changeEntry = (key: Lists, index: number, changes: Partial<ResumeEntry>) => change({ [key]: resume[key].map((entry, at) => (at === index ? { ...entry, ...changes } : entry)) })
  const checks = checkResume(resume)
  const done = checks.filter((check) => check.done).length
  const input = (label: string, value: string, onChange: (value: string) => void, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label}><input value={value} maxLength={200} onChange={(event) => onChange(event.target.value)} className={`${inputClass} h-11`} {...props} /></Field>
  )
  const removeButton = (label: string, onClick: () => void) => <button type="button" onClick={onClick} aria-label={label} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-text-muted hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>

  const list = (key: Lists) => {
    const { title, add, description, fields, example } = LISTS[key]
    return (
      <Card title={title} description={description}>
        <div className="space-y-6">
          {resume[key].map((entry, index) => (
            <div key={index} className="space-y-4 border-b border-border-light pb-6 last:border-0 last:pb-0">
              <div className="flex items-end gap-2"><div className="min-w-0 flex-1">{input(fields[0], entry.title, (value) => changeEntry(key, index, { title: value }), { placeholder: example })}</div>{removeButton(`Remove ${entry.title || 'this entry'}`, () => change({ [key]: resume[key].filter((_, at) => at !== index) }))}</div>
              <div className="grid gap-4 sm:grid-cols-2">
                {input(fields[1], entry.place, (value) => changeEntry(key, index, { place: value }), key === 'projects' ? { placeholder: 'React, Node.js, PostgreSQL' } : {})}
                {input(fields[2], entry.dates, (value) => changeEntry(key, index, { dates: value }), { maxLength: 60, placeholder: '2024 - 2026' })}
              </div>
              {key !== 'education' && <>
                {key === 'projects' && input('Link (optional)', entry.link, (value) => changeEntry(key, index, { link: value }), { maxLength: 300, placeholder: 'github.com/you/project' })}
                <Field label="What you did, one point per line" hint="Start with a verb and add a number if you can: “Built a booking page that 120 students used”."><textarea rows={3} maxLength={2000} value={entry.points} onChange={(event) => changeEntry(key, index, { points: event.target.value })} className={inputClass} /></Field>
              </>}
            </div>
          ))}
          {resume[key].length < 6 && <Button variant="secondary" onClick={() => change({ [key]: [...resume[key], emptyEntry()] })}><Plus className="h-4 w-4" aria-hidden="true" />{add}</Button>}
        </div>
      </Card>
    )
  }

  return (
    <>
      <PageHeader title="My resume" description="Fill in the boxes and get a clean one-page resume that recruiters and their software can read.">
        <Button onClick={() => printResume(resume.name)}><Printer className="h-4 w-4" aria-hidden="true" />Save as PDF</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      <div className="flex items-center justify-between gap-3 lg:justify-end">
        <div className="lg:hidden"><Tabs value={view} onChange={setView} tabs={[{ id: 'write', label: 'Write' }, { id: 'look', label: 'Preview' }]} /></div>
        <p role="status" className="text-sm font-semibold text-text-muted">{saved === 'saved' ? 'Saved' : saved === 'saving' ? 'Saving…' : 'Not saved yet'}</p>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className={`space-y-5 ${view === 'write' ? '' : 'hidden lg:block'}`}>
          <Card title={done === checks.length ? 'Ready to send' : `${done} of ${checks.length} done`} description={done === checks.length ? 'Ask a friend or your mentor to read it once more.' : 'What recruiters look for first.'}>
            <Progress value={(done / checks.length) * 100} label="Resume finished" />
            <ul className="mt-4 space-y-2.5">
              {checks.map((check) => (
                <li key={check.id} className="flex gap-3 text-sm">
                  {check.done ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-label="Done" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" aria-label="To do" />}
                  <span><span className={check.done ? 'text-text-muted' : 'font-semibold text-text-main'}>{check.label}</span>{!check.done && <span className="block text-text-muted">{check.hint}</span>}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="About you">
            <div className="grid gap-4 sm:grid-cols-2">
              {input('Name', resume.name, (value) => change({ name: value }), { autoComplete: 'name', maxLength: 120 })}
              {input('The job you want', resume.headline, (value) => change({ headline: value }), { placeholder: 'Software developer', maxLength: 160 })}
              {input('Email', resume.email, (value) => change({ email: value }), { type: 'email', autoComplete: 'email' })}
              {input('Phone', resume.phone, (value) => change({ phone: value }), { type: 'tel', autoComplete: 'tel', maxLength: 40 })}
              {input('City', resume.city, (value) => change({ city: value }), { maxLength: 120 })}
              {[0, 1].map((at) => <React.Fragment key={at}>{input(at ? 'GitHub or website' : 'LinkedIn', resume.links[at] ?? '', (value) => { const links = [resume.links[0] ?? '', resume.links[1] ?? '']; links[at] = value; change({ links }) }, { maxLength: 300, placeholder: at ? 'github.com/you' : 'linkedin.com/in/you' })}</React.Fragment>)}
            </div>
            <Field className="mt-4" label="Two sentences about you (optional)" hint="What you are good at and what you want to work on."><textarea rows={3} maxLength={600} value={resume.summary} onChange={(event) => change({ summary: event.target.value })} className={inputClass} /></Field>
          </Card>
          {list('education')}
          <Card title="Skills" description="In groups, separated by commas. Only what you can explain in an interview.">
            <div className="space-y-4">
              {resume.skills.map((skill, index) => {
                const update = (changes: Partial<typeof skill>) => change({ skills: resume.skills.map((entry, at) => (at === index ? { ...entry, ...changes } : entry)) })
                return (
                  <div key={index} className="flex items-end gap-2">
                    <div className="grid min-w-0 flex-1 grid-cols-[2fr_3fr] gap-2 sm:grid-cols-[1fr_3fr]">
                      {input('Group', skill.group, (value) => update({ group: value }), { maxLength: 60 })}
                      {input('Skills', skill.items, (value) => update({ items: value }), { maxLength: 400, placeholder: 'Java, Python, SQL' })}
                    </div>
                    {removeButton(`Remove ${skill.group || 'group'}`, () => change({ skills: resume.skills.filter((_, at) => at !== index) }))}
                  </div>
                )
              })}
              {resume.skills.length < 6 && <Button variant="secondary" onClick={() => change({ skills: [...resume.skills, { group: '', items: '' }] })}><Plus className="h-4 w-4" aria-hidden="true" />Add a group</Button>}
            </div>
          </Card>
          {list('projects')}
          {list('experience')}
          <Card title="Achievements" description="Prizes, certificates, events you organised. One per line."><textarea aria-label="Achievements" rows={4} maxLength={2000} value={resume.achievements} onChange={(event) => change({ achievements: event.target.value })} className={inputClass} /></Card>
        </div>
        <div className={`lg:sticky lg:top-0 ${view === 'look' ? '' : 'hidden lg:block'}`}>
          <ResumeSheet resume={resume} className="resume-print min-h-[34rem] rounded-2xl border border-border-light p-6 text-[11px] sm:p-9 sm:text-[12px]" />
          <p className="mt-3 text-sm leading-6 text-text-muted">“Save as PDF” opens the print window of your phone or laptop. Choose <strong>Save as PDF</strong> as the printer. Your placement team sees this resume when you apply.</p>
        </div>
      </div>
    </>
  )
}
