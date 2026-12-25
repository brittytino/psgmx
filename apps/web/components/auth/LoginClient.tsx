'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Button, Field, Hills, Mascot } from '@/components/kit'
import { inputClass } from '@/components/styles'
import Logo from '@/components/basic/Logo'
import { useSettings } from '@/components/providers/settings-provider'

async function post(path: string, body: unknown) {
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)
  const answer = await response?.json().catch(() => null)
  if (!response?.ok) throw new Error(answer?.error ?? 'The server could not be reached. Check your connection.')
  return answer
}

export default function LoginClient() {
  const params = useSearchParams()
  const { branding, institution } = useSettings()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(params.get('error') === 'not-on-roster' ? 'This account is no longer on the roster. Ask your placement team.' : '')

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
    } catch (cause) {
      setError((cause as Error).message)
    }
    setBusy(false)
  }

  const requestCode = () => run(async () => {
    setMessage((await post('/api/auth/request-otp', { email })).message)
    setSent(true)
  })

  const verify = () => run(async () => {
    const answer = await post('/api/auth/verify', { email, token: code })
    const wanted = params.get('redirect')
    // Only paths on this site; "//host" and "/\host" would leave it.
    // A full page load, because the router remembers redirects from before.
    window.location.replace(wanted && /^\/(?![/\\])/.test(wanted) ? wanted : answer.redirect)
  })

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="relative isolate hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-50 via-brand-50 to-gold/30 p-12 lg:flex">
        <Link href="/" className="flex items-center gap-2.5 font-heading text-lg font-bold"><Logo size={36} /> {branding.app_name}</Link>
        <p className="max-w-md font-heading text-5xl font-bold leading-[1.05] tracking-tight">{branding.tagline}</p>
        <Hills className="absolute inset-x-0 bottom-0 -z-10 h-1/2 w-full" />
        <Mascot pose={sent ? 'jump' : 'wave'} size={320} className="mx-auto" />
      </section>
      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-6 flex items-center gap-2.5 font-heading text-lg font-bold lg:hidden"><Logo size={34} /> {branding.app_name}</Link>
          <Mascot pose={sent ? 'jump' : 'wave'} size={120} className="mb-5 lg:hidden" />
          <h1 className="text-3xl">{sent ? 'Check your email' : 'Sign in'}</h1>
          <p className="mt-2 text-sm leading-6 text-text-muted">{sent ? <>Enter the six-digit code for <strong className="text-text-main">{email}</strong>.</> : `Use an email address that ${institution.name} has on record. You get a code instead of needing a password.`}</p>
          <form onSubmit={(event) => { event.preventDefault(); void (sent ? verify() : requestCode()) }} className="mt-7 space-y-4">
            {sent
              ? <Field label="Code"><input key="code" autoFocus required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} className={`${inputClass} text-center text-xl font-black tracking-[.4em]`} /></Field>
              : <Field label="Email address"><input key="email" autoFocus required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value.trim().toLowerCase())} className={inputClass} /></Field>}
            {message && <p role="status" className="text-sm text-text-muted">{message}</p>}
            {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
            <Button type="submit" busy={busy} className="h-12 w-full">{sent ? 'Sign in' : 'Send code'}</Button>
          </form>
          {sent && (
            <div className="mt-4 flex justify-between text-sm font-bold text-text-muted">
              <button type="button" disabled={busy} onClick={() => { setSent(false); setCode(''); setMessage(''); setError('') }} className="hover:text-text-main">Other address</button>
              <button type="button" disabled={busy} onClick={() => void requestCode()} className="hover:text-text-main">Send a new code</button>
            </div>
          )}
          <p className="mt-8 border-t border-border-light pt-5 text-[13px] leading-6 text-text-muted">No code? Your address may not be on the roster. Graduates can ask to add a personal address. {branding.support_email ? <a href={`mailto:${branding.support_email}`} className="font-bold text-brand hover:underline">Contact the placement team</a> : 'Contact your placement team.'}</p>
        </div>
      </section>
    </main>
  )
}
