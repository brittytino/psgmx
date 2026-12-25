'use client'

import React, { useEffect, useState } from 'react'
import { CheckCircle2, CircleDashed, FlaskConical, RotateCcw } from 'lucide-react'
import { Button, Card, Field, Notice, PageHeader, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { INTEGRATIONS, type IntegrationField, type IntegrationGroup } from '@/lib/integrations/fields'
import type { FieldStatus } from '@/lib/integrations/server'

type Status = Record<string, FieldStatus>

async function call(method: 'PUT' | 'POST', body: unknown) {
  const response = await fetch('/api/admin/integrations', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)
  const answer = await response?.json().catch(() => null)
  if (!response?.ok) throw new Error(answer?.error ?? 'The server could not be reached.')
  return answer
}

export default function IntegrationsPage() {
  const [status, setStatus] = useState<Status | null>(null)
  const [canStore, setCanStore] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    void fetch('/api/admin/integrations').then(async (response) => {
      const answer = await response.json()
      if (!response.ok) throw new Error(answer.error)
      setStatus(answer.fields)
      setCanStore(answer.can_store)
    }).catch((cause: Error) => setError(cause.message))
  }, [])

  return (
    <>
      <PageHeader title="Integrations" description="Connect the services this installation uses. Keys are stored encrypted and never shown again." />
      {error && <Card><p role="alert" className="text-sm font-semibold text-red-700">{error}</p></Card>}
      {!canStore && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <strong>Values cannot be saved here yet.</strong> Set <code>APP_ENCRYPTION_KEY</code> to a random text of at least 32 characters on the server and restart it. Until then only environment variables are used.
        </div>
      )}
      {!status && !error && <div className="h-96 animate-pulse rounded-2xl border border-border-light bg-white" />}
      {status && INTEGRATIONS.map((group) => <Integration key={group.id} group={group} status={status} canStore={canStore} onChange={setStatus} />)}
    </>
  )
}

const DONE: Record<string, (status: Status) => boolean> = {
  email: (s) => s.smtp_host.source !== 'unset' || s.resend_api_key.source !== 'unset',
  ai: (s) => s.ai_model.source !== 'unset' && (s.ai_base_url.source !== 'unset' || s.ai_api_key.source !== 'unset'),
  speech: (s) => s.stt_api_url.source !== 'unset' || s.stt_api_key.source !== 'unset',
  code_runner: (s) => s.piston_api_url.source !== 'unset',
  ecampus: (s) => s.ecampus_api_url.source !== 'unset' && s.ecampus_api_secret.source !== 'unset',
}

function Integration({ group, status, canStore, onChange }: { group: IntegrationGroup; status: Status; canStore: boolean; onChange: (status: Status) => void }) {
  const { notice, success, failure, clear } = useNotice()
  const [changes, setChanges] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<'save' | 'test' | null>(null)
  const connected = DONE[group.id]?.(status)

  async function save(values: Record<string, string>) {
    setBusy('save')
    try {
      const answer = await call('PUT', { changes: values })
      onChange(answer.fields)
      setChanges({})
      success('Saved.')
    } catch (cause) {
      failure(cause)
    }
    setBusy(null)
  }

  async function test() {
    setBusy('test')
    clear()
    try {
      success((await call('POST', { test: group.id })).message)
    } catch (cause) {
      failure(cause)
    }
    setBusy(null)
  }

  const dirty = Object.keys(changes).length > 0
  return (
    <Card title={group.title} description={group.description} actions={
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${connected ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600'}`}>
        {connected ? <CheckCircle2 className="h-3.5 w-3.5" /> : <CircleDashed className="h-3.5 w-3.5" />} {connected ? 'Set up' : 'Not set up'}
      </span>
    }>
      <form onSubmit={(event) => { event.preventDefault(); void save(changes) }} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {group.fields.map((field) => (
            <IntegrationInput key={field.key} field={field} status={status[field.key]} value={changes[field.key]} disabled={!canStore}
              onChange={(value) => setChanges((current) => {
                const next = { ...current, [field.key]: value }
                if (field.secret ? value === '' : value === (status[field.key].value ?? '')) delete next[field.key]
                return next
              })}
              onReset={() => void save({ [field.key]: '' })} />
          ))}
        </div>
        <Notice notice={notice} onClose={clear} />
        <div className="flex flex-wrap justify-end gap-2">
          {group.test && <Button variant="secondary" busy={busy === 'test'} disabled={dirty || !connected || busy !== null} title={dirty ? 'Save first' : undefined} onClick={() => void test()}><FlaskConical className="h-4 w-4" /> {group.test}</Button>}
          <Button type="submit" busy={busy === 'save'} disabled={!dirty || busy !== null}>Save</Button>
        </div>
      </form>
    </Card>
  )
}

function IntegrationInput({ field, status, value, disabled, onChange, onReset }: { field: IntegrationField; status: FieldStatus; value: string | undefined; disabled: boolean; onChange: (value: string) => void; onReset: () => void }) {
  const origin = status.source === 'environment' ? 'Set on the server.'
    : status.source === 'unreadable' ? 'The saved value cannot be read because APP_ENCRYPTION_KEY has changed. Enter it again.' : ''
  return (
    <div>
      <Field label={field.label} hint={[field.hint, origin].filter(Boolean).join(' ') || undefined}>
        <input
          type={field.secret ? 'password' : 'text'}
          autoComplete={field.secret ? 'new-password' : 'off'}
          disabled={disabled}
          value={value ?? (field.secret ? '' : status.value ?? '')}
          placeholder={field.secret && (status.source === 'saved' || status.source === 'environment') ? '•••••••• (unchanged)' : field.placeholder}
          onChange={(event) => onChange(event.target.value)}
          className={inputClass}
        />
      </Field>
      {(status.source === 'saved' || status.source === 'unreadable') && field.secret && (
        <button type="button" onClick={onReset} className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-text-muted hover:text-red-700"><RotateCcw className="h-3 w-3" /> Remove saved value</button>
      )}
    </div>
  )
}
