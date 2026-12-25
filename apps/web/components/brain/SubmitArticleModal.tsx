'use client'

import { useState } from 'react'
import { Button, Field, Modal } from '@/components/kit'
import { inputClass } from '@/components/styles'

const EMPTY = { title: '', content: '', tags: '', category: 'survival_guide' }

export function SubmitArticleModal({ isOpen, onClose, onSuccess }: { isOpen: boolean; onClose: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (key: keyof typeof EMPTY) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [key]: event.target.value })

  async function send(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const response = await fetch('/api/brain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean) }) }).catch(() => null)
    const data = await response?.json().catch(() => null)
    setBusy(false)
    if (!response?.ok) return setError(data?.error ?? 'Your article could not be sent. Check your connection and try again.')
    setForm(EMPTY)
    onSuccess()
  }

  if (!isOpen) return null
  return (
    <Modal title="Write an article" onClose={onClose}>
      <form onSubmit={send} className="space-y-4">
        <p className="text-sm leading-6 text-text-muted">Share something that helped you. Your faculty read it first, then everyone can see it.</p>
        <Field label="Title"><input required value={form.title} onChange={set('title')} placeholder="My first technical interview" className={inputClass} /></Field>
        <Field label="Kind">
          <select value={form.category} onChange={set('category')} className={`${inputClass} h-11`}>
            <option value="survival_guide">Clearing an arrear</option>
            <option value="interview_exp">Interview experience</option>
            <option value="project_arch">How a project was built</option>
            <option value="general">Something else</option>
          </select>
        </Field>
        <Field label="Topics" hint="Separate with commas."><input value={form.tags} onChange={set('tags')} placeholder="java, sql" className={inputClass} /></Field>
        <Field label="Your article"><textarea required rows={8} value={form.content} onChange={set('content')} className={inputClass} /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <Button type="submit" busy={busy} className="w-full">Send for review</Button>
      </form>
    </Modal>
  )
}
