'use client'

import React, { useState } from 'react'
import { Button, Card, Field, PageHeader } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSettings } from '@/components/providers/settings-provider'

export default function FirstLoginPage() {
  const { branding, features } = useSettings()
  const [form, setForm] = useState({ github_url: '', linkedin_url: '', leetcode_username: '', skills: '', interests: '', career_goal: '', arrears: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = (key: keyof typeof form, props: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <input value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className={inputClass} {...props} />

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const response = await fetch('/api/user/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, onboarding_complete: true }) }).catch(() => null)
    const answer = await response?.json().catch(() => null)
    // A full page load: the router remembers that this address led back here.
    if (response?.ok) return window.location.replace(answer.redirect)
    setError(answer?.error ?? 'The server could not be reached. Check your connection and try again.')
    setBusy(false)
  }

  return (
    <main className="mx-auto max-w-2xl space-y-5 p-4 py-6 sm:py-10">
      <PageHeader title={`Welcome to ${branding.app_name}`} pose="wave" description="Tell us a little about yourself. You can leave fields empty and change them later in Settings." />
      <form onSubmit={save} className="space-y-5">
        <Card title="About you">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="GitHub">{input('github_url', { type: 'url', placeholder: 'https://github.com/you' })}</Field>
            <Field label="LinkedIn">{input('linkedin_url', { type: 'url', placeholder: 'https://linkedin.com/in/you' })}</Field>
            {features.leetcode && <Field label="LeetCode username">{input('leetcode_username')}</Field>}
            <Field label="Skills" hint="Separate with commas.">{input('skills', { placeholder: 'Java, SQL, React' })}</Field>
            <Field label="Interests" hint="Separate with commas.">{input('interests', { placeholder: 'Web development, data' })}</Field>
            <Field label="Career goal">{input('career_goal', { maxLength: 500 })}</Field>
          </div>
        </Card>
        {features.recovery_hub && <Card title="Subjects to clear" description="If you have arrears, list the subjects so that your faculty can help you."><Field label="Subjects" hint="Separate with commas. Leave empty if you have none.">{input('arrears')}</Field></Card>}
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <Button type="submit" busy={busy} className="h-12 w-full">Start</Button>
      </form>
    </main>
  )
}
