'use client'

import React, { useState } from 'react'
import { Button, Card, Field, Mascot } from '@/components/kit'
import { inputClass } from '@/components/styles'

export default function SetupForm({ emailReady, canStore }: { emailReady: boolean; canStore: boolean }) {
  const year = new Date().getFullYear()
  const [form, setForm] = useState({
    token: '', institution: '', department: '', app_name: '', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
    batch_code: '', start_year: String(year - 1), end_year: String(year + 1),
    name: '', email: '', reg_no: '', smtp_host: '', smtp_port: '587', smtp_user: '', smtp_password: '', email_from: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [warnings, setWarnings] = useState<string[] | null>(null)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const response = await fetch('/api/setup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) }).catch(() => null)
    const answer = await response?.json().catch(() => null)
    if (!response?.ok) {
      setError(answer?.error ?? 'The server could not be reached.')
      setBusy(false)
    } else if (answer.warnings.length) setWarnings(answer.warnings)
    else window.location.assign('/admin')
  }

  if (warnings) {
    return (
      <Card>
        <Mascot pose="jump" size={104} />
        <h2 className="mt-4 text-2xl">Almost done</h2>
        <p className="mt-2 text-sm leading-6">You are signed in as the first superadmin, but some details need another look:</p>
        <ul className="my-4 list-disc space-y-1 pl-5 text-sm text-amber-900">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
        <Button onClick={() => window.location.assign('/admin')}>Open the admin console</Button>
      </Card>
    )
  }

  const text = (key: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> & { hint?: string } = {}) => {
    const { hint, ...input } = props
    return <Field label={label} hint={hint}><input value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className={inputClass} {...input} /></Field>
  }

  return (
    <form onSubmit={submit} className="space-y-5 sm:space-y-6">
      <Card title="Server">{text('token', 'Setup token', { required: true, type: 'password', autoComplete: 'off', hint: 'SETUP_TOKEN from the server’s .env file.' })}</Card>
      <Card title="Your college">
        <div className="grid gap-4 sm:grid-cols-2">
          {text('institution', 'Institution', { required: true, maxLength: 120 })}
          {text('department', 'Department (optional)', { maxLength: 120 })}
          {text('app_name', 'Name of this platform', { required: true, maxLength: 60, placeholder: 'Placement Platform' })}
          {text('timezone', 'Time zone', { required: true })}
        </div>
      </Card>
      <Card title="First batch">
        <div className="grid gap-4 sm:grid-cols-3">
          {text('batch_code', 'Name', { required: true, maxLength: 20, placeholder: `${year - 1}–${year + 1}` })}
          {text('start_year', 'First year', { required: true, type: 'number', min: 2000, max: 2100 })}
          {text('end_year', 'Graduation year', { required: true, type: 'number', min: 2000, max: 2100 })}
        </div>
      </Card>
      <Card title="You, the Placement Representative" description="You become the first superadmin and can appoint others.">
        <div className="grid gap-4 sm:grid-cols-2">
          {text('name', 'Name', { required: true, maxLength: 120, autoComplete: 'name' })}
          {text('email', 'Email address', { required: true, type: 'email', autoComplete: 'email' })}
          {text('reg_no', 'Register number', { required: true, maxLength: 40 })}
        </div>
      </Card>
      {emailReady ? <p className="text-sm text-text-muted">Email is already set up on this server.</p> : (
        <Card title="Email" description={canStore ? 'Sign-in codes are sent by email, so nobody can sign in without it. You can also add it later under Integrations.' : 'Set APP_ENCRYPTION_KEY on the server to store these here, or put them in the server’s .env file.'}>
          {canStore && (
            <div className="grid gap-4 sm:grid-cols-2">
              {text('smtp_host', 'SMTP server', { placeholder: 'smtp.example.edu' })}
              {text('smtp_port', 'Port', { type: 'number', min: 1, max: 65535 })}
              {text('smtp_user', 'User name', { autoComplete: 'off' })}
              {text('smtp_password', 'Password', { type: 'password', autoComplete: 'new-password' })}
              {text('email_from', 'Sender address', { type: 'email', required: Boolean(form.smtp_host) })}
            </div>
          )}
        </Card>
      )}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}
      <Button type="submit" busy={busy} className="h-12 w-full">Finish setup</Button>
    </form>
  )
}
