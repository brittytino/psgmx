'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Button, Card, Field, Notice, PageHeader, Toggle, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import PushCard from '@/components/app/PushCard'
import Avatar from '@/components/basic/Avatar'
import { useSettings } from '@/components/providers/settings-provider'
import { getCurrentProfile, type Profile } from '@/lib/current-profile'
import { createClient } from '@/lib/supabase/client'

const editable = (profile: Profile) => ({
  linkedin_url: profile.linkedin_url ?? '', github_url: profile.github_url ?? '', leetcode_username: profile.leetcode_username ?? '',
  skills: profile.skills?.join(', ') ?? '', mentorship_open: profile.mentorship_open,
  task_reminders_enabled: profile.task_reminders_enabled, attendance_alerts_enabled: profile.attendance_alerts_enabled,
  announcements_enabled: profile.announcements_enabled, leetcode_notifications_enabled: profile.leetcode_notifications_enabled,
})
type Form = ReturnType<typeof editable>

export default function StudentSettingsPage() {
  const supabase = useMemo(() => createClient(), [])
  const { identity, features } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void getCurrentProfile(supabase).then((me) => {
      if (!me) return failure('Your profile could not be loaded.')
      setProfile(me)
      setForm(editable(me))
    })
  }, [supabase, failure])

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const response = await fetch('/api/user/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) }).catch(() => null)
    const answer = await response?.json().catch(() => null)
    if (response?.ok) success('Saved.')
    else failure(answer?.error ?? 'The server could not be reached.')
    setBusy(false)
  }

  if (!profile || !form) return <div className="space-y-6"><PageHeader title="Settings" description="Your details, reminders and notifications." /><Notice notice={notice} onClose={clear} /></div>
  const text = (key: 'linkedin_url' | 'github_url' | 'leetcode_username' | 'skills', label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <Field label={label}><input value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className={inputClass} {...props} /></Field>
  const toggle = (key: keyof Form, label: string, hint?: string) =>
    <Toggle label={label} hint={hint} checked={Boolean(form[key])} onChange={(value) => setForm({ ...form, [key]: value })} />

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" description="Your details, reminders and notifications." />
      <Card>
        <div className="flex items-center gap-4">
          <Avatar name={profile.name} avatarUrl={profile.avatar_url} size={56} />
          <div className="min-w-0"><p className="truncate text-lg font-black">{profile.name}</p><p className="truncate text-sm text-text-muted">{profile.email}</p><p className="text-sm text-text-muted">{identity.register_number_label} {profile.reg_no}</p></div>
        </div>
        <p className="mt-4 text-[13px] text-text-muted">These details come from the roster. Ask your placement team to correct them.{features.companies && <> Your marks are on the <Link href="/student/companies" className="font-bold text-brand-800 underline">Companies</Link> page.</>}</p>
      </Card>
      <form onSubmit={save} className="space-y-6">
        <Card title="Profile">
          <div className="grid gap-4 sm:grid-cols-2">
            {text('linkedin_url', 'LinkedIn', { type: 'url', placeholder: 'https://linkedin.com/in/you' })}
            {text('github_url', 'GitHub', { type: 'url', placeholder: 'https://github.com/you' })}
            {features.leetcode && text('leetcode_username', 'LeetCode username')}
            {text('skills', 'Skills, separated by commas')}
          </div>
        </Card>
        <Card title="Notifications and sharing">
          <div className="space-y-3">
            {toggle('task_reminders_enabled', 'Practice reminders')}
            {toggle('attendance_alerts_enabled', 'Sessions and attendance')}
            {features.announcements && toggle('announcements_enabled', 'Announcements')}
            {features.leetcode && toggle('leetcode_notifications_enabled', 'LeetCode reminders')}
            {features.lineage && toggle('mentorship_open', 'Open to questions from juniors', 'Juniors can see that you are happy to help.')}
          </div>
        </Card>
        <Notice notice={notice} onClose={clear} />
        <div className="flex justify-end"><Button type="submit" busy={busy}>Save</Button></div>
      </form>
      <PushCard />
    </div>
  )
}
