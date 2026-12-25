'use client'

import React, { useEffect, useMemo, useState } from 'react'
import PushCard from '@/components/app/PushCard'
import Avatar from '@/components/basic/Avatar'
import { Button, Card, Field, Loading, Notice, PageHeader, Toggle, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { getCurrentProfile, type Profile } from '@/lib/current-profile'
import { createClient } from '@/lib/supabase/client'

const editable = (me: Profile) => ({
  current_company: me.current_company ?? '', current_role_title: me.current_role_title ?? '', linkedin_url: me.linkedin_url ?? '',
  github_url: me.github_url ?? '', skills: me.skills?.join(', ') ?? '', mentorship_open: Boolean(me.mentorship_open),
})
type Form = ReturnType<typeof editable>

export default function AlumniSettingsPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { identity, features } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [form, setForm] = useState<Form | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void getCurrentProfile(supabase).then((me) => {
      if (me) setForm(editable(me))
      else failure('Your profile could not be loaded. Refresh to try again.')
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

  if (loading) return <Loading />
  const text = (key: Exclude<keyof Form, 'mentorship_open'>, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    form && <Field label={label}><input value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className={inputClass} {...props} /></Field>

  return (
    <div className="mx-auto max-w-3xl space-y-5 sm:space-y-6">
      <PageHeader title="Settings" description="Tell students what you do now, and choose if they can ask you questions." />
      <Card>
        <div className="flex items-center gap-4">
          <Avatar name={session.name} avatarUrl={session.avatarUrl} size={56} />
          <div className="min-w-0">
            <p className="truncate text-lg font-bold">{session.name}</p>
            <p className="truncate text-sm text-text-muted">{session.email}</p>
            <p className="text-sm text-text-muted">{[session.regNo && `${identity.register_number_label} ${session.regNo}`, session.batchCode && `Batch ${session.batchCode}`].filter(Boolean).join(', ')}</p>
          </div>
        </div>
        <p className="mt-4 text-sm text-text-muted">Ask your placement team to correct these details.</p>
      </Card>
      {form && (
        <form onSubmit={save} className="space-y-5 sm:space-y-6">
          <Card title="Your work">
            <div className="grid gap-4 sm:grid-cols-2">
              {text('current_role_title', 'Job title')}
              {text('current_company', 'Company')}
              {text('linkedin_url', 'LinkedIn', { type: 'url', placeholder: 'https://linkedin.com/in/you' })}
              {text('github_url', 'GitHub', { type: 'url', placeholder: 'https://github.com/you' })}
              {text('skills', 'Skills, separated by commas')}
            </div>
            {features.lineage && <div className="mt-5"><Toggle label="Open to questions" hint="Your juniors can see that you are happy to help." checked={form.mentorship_open} onChange={(value) => setForm({ ...form, mentorship_open: value })} /></div>}
          </Card>
          <Notice notice={notice} onClose={clear} />
          <div className="flex justify-end"><Button type="submit" busy={busy}>Save</Button></div>
        </form>
      )}
      {!form && <Notice notice={notice} onClose={clear} />}
      <PushCard />
    </div>
  )
}
