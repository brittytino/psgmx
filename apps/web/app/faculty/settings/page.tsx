'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { LogOut } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { forgetDevice } from '@/components/app/device'
import PushCard from '@/components/app/PushCard'
import Avatar from '@/components/basic/Avatar'
import { Button, Card, Loading, Notice, PageHeader, Toggle, useNotice } from '@/components/kit'
import { useSettings } from '@/components/providers/settings-provider'
import { getCurrentProfile, type Profile } from '@/lib/current-profile'
import { createClient } from '@/lib/supabase/client'

const switches = (profile: Profile) => ({
  announcements_enabled: profile.announcements_enabled ?? true, task_reminders_enabled: profile.task_reminders_enabled ?? true,
  leetcode_notifications_enabled: profile.leetcode_notifications_enabled ?? false, attendance_alerts_enabled: profile.attendance_alerts_enabled ?? true,
})
type Form = ReturnType<typeof switches>

export default function FacultySettingsPage() {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const { labels, features } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void getCurrentProfile(supabase).then((me) => {
      if (me) {
        setProfile(me)
        setForm(switches(me))
      } else failure('Your profile could not be loaded. Refresh to try again.')
      setLoading(false)
    })
  }, [supabase, failure])

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const response = await fetch('/api/user/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) }).catch(() => null)
    if (response?.ok) success('Saved.')
    else failure((await response?.json().catch(() => null))?.error ?? 'The server could not be reached.')
    setBusy(false)
  }

  async function signOut() {
    await forgetDevice()
    await supabase.auth.signOut()
    router.replace('/login')
  }

  if (loading) return <Loading />
  const toggle = (key: keyof Form, label: string, hint: string) => form && <Toggle label={label} hint={hint} checked={form[key]} onChange={(value) => setForm({ ...form, [key]: value })} />

  return (
    <div className="mx-auto max-w-3xl space-y-5 sm:space-y-6">
      <PageHeader title="Settings" description="Your account and notifications." />
      <Notice notice={notice} onClose={clear} />
      {profile && (
        <>
          <Card>
            <div className="flex items-center gap-4">
              <Avatar name={profile.name} avatarUrl={profile.avatar_url} size={56} />
              <div className="min-w-0"><p className="truncate text-lg font-bold">{profile.name}</p><p className="truncate text-sm text-text-muted">{profile.email}</p><p className="text-sm text-text-muted">{[profile.role_label === 'HOD' ? labels.hod : labels.faculty, profile.reg_no].filter(Boolean).join(', ')}</p></div>
            </div>
            <p className="mt-4 text-sm text-text-muted">Ask your placement team to correct these details. You sign in with a code sent to your email, so there is no password.</p>
            <Button variant="secondary" onClick={() => void signOut()} className="mt-4"><LogOut className="h-4 w-4" /> Sign out</Button>
          </Card>
          <form onSubmit={save}>
            <Card title="What you hear about">
              <div className="space-y-3">
                {features.announcements && toggle('announcements_enabled', 'Announcements', 'News from your college.')}
                {toggle('task_reminders_enabled', 'Practice reminders', 'Exams, tasks and reviews.')}
                {features.leetcode && toggle('leetcode_notifications_enabled', 'LeetCode', 'Progress on coding practice.')}
                {toggle('attendance_alerts_enabled', 'Sessions and attendance', 'Sessions that need your attention.')}
              </div>
              <div className="mt-5 flex justify-end"><Button type="submit" busy={busy}>Save</Button></div>
            </Card>
          </form>
        </>
      )}
      <PushCard />
    </div>
  )
}
