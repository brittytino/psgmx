'use client'

import React, { useCallback, useState } from 'react'
import { Loader2, X } from 'lucide-react'

export function PageHeader({ title, description, children }: { title: string; description?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-text-muted">{description}</p>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function Card({ title, description, actions, className = '', children }: { title?: string; description?: React.ReactNode; actions?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-2xl border border-border-light bg-white p-5 sm:p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-base">{title}</h2>}
            {description && <p className="mt-1 max-w-2xl text-[13px] text-text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger'; busy?: boolean }

const BUTTON_STYLES = {
  primary: 'bg-brand text-on-brand hover:bg-brand-strong',
  secondary: 'border border-border-light bg-white text-text-main hover:bg-black/[.03]',
  danger: 'border border-red-200 bg-white text-red-700 hover:bg-red-50',
}

export const buttonClass = (variant: keyof typeof BUTTON_STYLES = 'primary') =>
  `inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_STYLES[variant]}`

export function Button({ variant = 'primary', busy = false, disabled, className = '', children, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || busy} className={`${buttonClass(variant)} ${className}`} {...props}>
      {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
}

export const inputClass = 'w-full rounded-xl border border-border-light bg-white px-3.5 py-2.5 text-sm text-text-main outline-none transition placeholder:text-text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-black/[.03] disabled:text-text-muted'

export function Field({ label, hint, className = '', children }: { label: string; hint?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[13px] font-bold text-text-main">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs leading-relaxed text-text-muted">{hint}</span>}
    </label>
  )
}

export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return (
    <label className={`flex items-start justify-between gap-4 rounded-xl border border-border-light p-3.5 ${disabled ? 'opacity-60' : 'cursor-pointer hover:bg-black/[.015]'}`}>
      <span>
        <span className="block text-[13px] font-bold text-text-main">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-text-muted">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span aria-hidden="true" className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-stone-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-brand peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand" />
    </label>
  )
}

export interface NoticeState { text: string; tone: 'success' | 'error' }

/** Result of the last action, shown above the page's content. */
export function useNotice() {
  const [notice, setNotice] = useState<NoticeState | null>(null)
  const success = useCallback((text: string) => setNotice({ text, tone: 'success' }), [])
  const failure = useCallback((cause: unknown) => setNotice({
    text: typeof cause === 'string' ? cause : (cause as { message?: string } | null)?.message || 'Something went wrong. Please try again.',
    tone: 'error',
  }), [])
  const clear = useCallback(() => setNotice(null), [])
  return { notice, success, failure, clear }
}

export function Notice({ notice, onClose }: { notice: NoticeState | null; onClose: () => void }) {
  if (!notice) return null
  return (
    <div role={notice.tone === 'error' ? 'alert' : 'status'} className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-semibold ${notice.tone === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
      <span>{notice.text}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss"><X className="h-4 w-4" /></button>
    </div>
  )
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useCallback((dialog: HTMLDialogElement | null) => {
    if (dialog && !dialog.open) dialog.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      aria-label={title}
      className={`m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl bg-white p-0 text-text-main shadow-2xl backdrop:bg-black/50 ${wide ? 'max-w-4xl' : 'max-w-lg'}`}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border-light bg-white px-5 py-4">
        <h2 className="text-base">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg text-text-muted hover:bg-black/5"><X className="h-4 w-4" /></button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  )
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-border-light px-4 py-10 text-center text-sm text-text-muted">{children}</p>
}
