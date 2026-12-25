'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ImageUp, Trash2 } from 'lucide-react'
import { Button, Card, Field, Notice, PageHeader, Toggle, useNotice } from '@/components/kit'
import { buttonClass, inputClass } from '@/components/styles'
import { SETTING_GROUPS, type SettingField, type SettingGroup } from '@/lib/settings/form'
import { DEFAULT_SETTINGS } from '@/lib/settings/schema'
import { createClient } from '@/lib/supabase/client'

type Value = string | number | boolean | string[]
type Values = Record<string, Value>

export default function SettingsPage() {
  const supabase = useMemo(() => createClient(), [])
  const [stored, setStored] = useState<Record<string, Values> | null>(null)
  const [error, setError] = useState('')
  const [active, setActive] = useState(SETTING_GROUPS[0].section)

  useEffect(() => {
    void supabase.rpc('get_org_settings').then(({ data, error: problem }) => {
      if (problem) setError(problem.message)
      else setStored(data as Record<string, Values>)
    })
  }, [supabase])

  const group = SETTING_GROUPS.find((entry) => entry.section === active)!
  return (
    <>
      <PageHeader title="Settings" description="Everything here takes effect for everyone within a minute. Nothing needs a developer or a restart." />
      <div className="grid gap-6 lg:grid-cols-[210px_1fr]">
        <nav aria-label="Settings sections" className="-mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0">
          {SETTING_GROUPS.map((entry) => (
            <button key={entry.section} type="button" aria-current={entry.section === active} onClick={() => setActive(entry.section)} className={`shrink-0 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-bold ${entry.section === active ? 'bg-white text-text-main shadow-sm' : 'text-text-muted hover:bg-black/[.035]'}`}>
              {entry.title}
            </button>
          ))}
        </nav>
        {error ? <Card><p role="alert" className="text-sm font-semibold text-red-700">{error}</p></Card>
          : !stored ? <div className="h-96 animate-pulse rounded-2xl border border-border-light bg-white" />
            : <SettingsForm key={active} group={group} initial={stored[active]} onSaved={(values) => setStored({ ...stored, [active]: values })} />}
      </div>
    </>
  )
}

function SettingsForm({ group, initial, onSaved }: { group: SettingGroup; initial: Values; onSaved: (values: Values) => void }) {
  const router = useRouter()
  const { notice, success, failure, clear } = useNotice()
  const [values, setValues] = useState(initial)
  const [busy, setBusy] = useState(false)
  const changed = Object.fromEntries(Object.entries(values).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(initial[key])))
  const dirty = Object.keys(changed).length > 0

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    clear()
    const response = await fetch('/api/admin/settings', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ section: group.section, values: changed }),
    }).catch(() => null)
    const answer = await response?.json().catch(() => null)
    setBusy(false)
    if (!response?.ok) return failure(answer?.error ?? 'The server could not be reached.')
    setValues(answer.values)
    onSaved(answer.values)
    success('Saved.')
    router.refresh() // the menu, colours and names come from the server
  }

  const defaults = DEFAULT_SETTINGS[group.section] as unknown as Values
  const toggles = group.fields.every((field) => field.type === 'toggle')
  return (
    <form onSubmit={save}>
      <Card title={group.title} description={group.description}>
        <div className={toggles ? 'grid gap-3 sm:grid-cols-2' : 'grid gap-5 sm:grid-cols-2'}>
          {group.fields.map((field) => (
            <SettingInput key={field.key} field={field} value={values[field.key]} fallback={defaults[field.key]} onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))} />
          ))}
        </div>
        <div className="mt-6 space-y-4 border-t border-border-light pt-5">
          <Notice notice={notice} onClose={clear} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={!dirty || busy} onClick={() => { setValues(initial); clear() }}>Undo changes</Button>
            <Button type="submit" busy={busy} disabled={!dirty}>Save</Button>
          </div>
        </div>
      </Card>
    </form>
  )
}

function SettingInput({ field, value, fallback, onChange }: { field: SettingField; value: Value; fallback: Value; onChange: (value: Value) => void }) {
  const placeholder = field.placeholder ?? (typeof fallback === 'string' ? fallback : undefined)
  switch (field.type) {
    case 'toggle':
      return <Toggle label={field.label} hint={field.hint} checked={value === true} onChange={onChange} />
    case 'textarea':
      return <Field label={field.label} hint={field.hint} className="sm:col-span-2"><textarea rows={String(value).length > 300 ? 14 : 4} value={String(value)} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className={inputClass} /></Field>
    case 'number':
      return <Field label={field.label} hint={field.hint}><input type="number" required min={field.min} max={field.max} step={field.step ?? 1} value={Number.isNaN(value) ? '' : Number(value)} onChange={(event) => onChange(event.target.valueAsNumber)} className={inputClass} /></Field>
    case 'choice':
      return <Field label={field.label} hint={field.hint}><select value={String(value)} onChange={(event) => onChange(event.target.value)} className={inputClass}>{field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></Field>
    case 'list':
      return <ListInput field={field} value={value as string[]} onChange={onChange} />
    case 'color':
      return (
        <Field label={field.label} hint={field.hint}>
          <span className="flex gap-2">
            <input type="color" aria-label="Pick a colour" value={/^#[0-9a-f]{6}$/i.test(String(value)) ? String(value) : '#000000'} onChange={(event) => onChange(event.target.value.toUpperCase())} className="h-11 w-14 shrink-0 cursor-pointer rounded-xl border border-border-light bg-white p-1" />
            <input value={String(value)} pattern="#[0-9A-Fa-f]{6}" onChange={(event) => onChange(event.target.value)} className={inputClass} />
          </span>
        </Field>
      )
    case 'image':
      return <ImageInput field={field} value={String(value)} onChange={onChange} />
    default:
      return <Field label={field.label} hint={field.hint}><input type={field.type ?? 'text'} value={String(value)} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className={inputClass} /></Field>
  }
}

function ListInput({ field, value, onChange }: { field: SettingField; value: string[]; onChange: (value: string[]) => void }) {
  const [text, setText] = useState(value.join(', '))
  return (
    <Field label={field.label} hint={field.hint ?? 'Separate with commas.'}>
      <input value={text} placeholder={field.placeholder} onChange={(event) => {
        setText(event.target.value)
        onChange([...new Set(event.target.value.split(',').map((entry) => entry.trim()).filter(Boolean))])
      }} className={inputClass} />
    </Field>
  )
}

function ImageInput({ field, value, onChange }: { field: SettingField; value: string; onChange: (value: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function upload(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setError('')
    const form = new FormData()
    form.set('file', file)
    const response = await fetch('/api/admin/logo', { method: 'POST', body: form }).catch(() => null)
    const answer = await response?.json().catch(() => null)
    setBusy(false)
    if (response?.ok) onChange(answer.url)
    else setError(answer?.error ?? 'The picture could not be uploaded.')
  }
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-bold text-text-main">{field.label}</p>
      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border-light bg-white">
          { }
          <img src={value || '/logo.png'} alt="" className={`h-full w-full object-contain p-1 ${value ? '' : 'opacity-40'}`} />
        </span>
        <label className={`${buttonClass('secondary')} cursor-pointer`}>
          <ImageUp className="h-4 w-4" /> {busy ? 'Uploading…' : 'Upload'}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/x-icon" className="sr-only" disabled={busy} onChange={(event) => void upload(event.target.files?.[0])} />
        </label>
        {value && <button type="button" aria-label={`Remove ${field.label.toLowerCase()}`} onClick={() => onChange('')} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}
      </div>
      {(error || field.hint) && <p className={`mt-1.5 text-xs ${error ? 'font-semibold text-red-700' : 'text-text-muted'}`}>{error || field.hint}</p>}
    </div>
  )
}
