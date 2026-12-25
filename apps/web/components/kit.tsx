'use client'

import React, { useCallback, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Loader2, Search, X, type LucideIcon } from 'lucide-react'
import { useSettings } from '@/components/providers/settings-provider'

export type Pose = 'wave' | 'jump' | 'sit' | 'read' | 'work' | 'robot' | 'checklist'

/** The mascot. Superadmins can switch it off under Settings > Branding. */
export function Mascot({ pose = 'wave', size = 120, className = '' }: { pose?: Pose; size?: number; className?: string }) {
  const { branding } = useSettings()
  if (!branding.show_mascot) return null
  return <img src={`/art/${pose}.webp`} alt="" width={size} height={size} style={{ width: size, height: size }} className={`pointer-events-none select-none object-contain ${className}`} />
}

/** Rolling hills and a low sun, the backdrop of every page header. */
export function Hills({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 180" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" className={`pointer-events-none ${className}`}>
      <circle cx="430" cy="86" r="42" fill="var(--sun)" opacity=".55" />
      <path d="M0 150C90 104 170 98 262 122s170 22 338-34v92H0Z" fill="var(--hill-far)" />
      <path d="M70 180c70-46 150-52 240-34s190 14 290-28v62Z" fill="var(--hill-near)" />
      <g fill="var(--hill-tree)"><path d="M300 128c0-16 6-26 10-26s10 10 10 26-20 16-20 0Z" /><path d="M326 132c0-12 5-20 8-20s8 8 8 20-16 13-16 0Z" /><path d="M556 108c0-18 7-29 12-29s12 11 12 29-24 18-24 0Z" /></g>
    </svg>
  )
}

/** Which pose greets people on a page; the longest matching path wins. */
const POSES: Array<[path: string, pose: Pose]> = [
  ['ai-senior', 'robot'], ['ai-insights', 'robot'], ['integrations', 'robot'],
  ['exams', 'checklist'], ['tasks', 'checklist'], ['assess', 'checklist'], ['attendance', 'checklist'], ['reports', 'checklist'], ['audit-log', 'checklist'],
  ['question-bank', 'checklist'], ['knowledge-brain', 'read'], ['interview-patterns', 'work'], ['codebox', 'read'], ['quest-studio', 'read'], ['tracks', 'read'],
  ['contribute', 'read'], ['fyp', 'read'], ['readiness', 'jump'], ['progress', 'jump'], ['pulse', 'jump'], ['analytics', 'jump'], ['journey', 'work'],
  ['train', 'jump'], ['recovery', 'sit'], ['inbox', 'sit'], ['announcements', 'wave'], ['settings', 'sit'], ['governance', 'work'], ['roles', 'work'], ['marketplace', 'work'],
]

function usePose(): Pose {
  const pathname = usePathname()
  return POSES.find(([part]) => pathname.includes(part))?.[1] ?? 'wave'
}

/** Every page starts with this: what the page is for, its main action, and the mascot. */
export function PageHeader({ title, description, pose, children }: { title: React.ReactNode; description?: React.ReactNode; pose?: Pose; children?: React.ReactNode }) {
  const fallback = usePose()
  return (
    <header className="relative isolate overflow-hidden rounded-3xl border border-border-light bg-gradient-to-br from-white via-brand-50 to-gold/25 px-5 py-5 sm:px-8 sm:py-7">
      <Hills className="absolute inset-y-0 right-0 -z-10 h-full w-full opacity-60 [mask-image:linear-gradient(to_right,transparent_35%,black_75%)] sm:w-3/4 sm:opacity-100" />
      <div className="max-w-[calc(100%-5.5rem)] sm:max-w-[calc(100%-11rem)]">
        <h1 className="text-[1.65rem] sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-xl text-sm leading-6 text-text-muted sm:text-[15px]">{description}</p>}
      </div>
      {children && <div className="relative z-10 mt-4 flex max-w-full flex-wrap gap-2 sm:max-w-[calc(100%-11rem)]">{children}</div>}
      <Mascot pose={pose ?? fallback} size={136} className="absolute -bottom-1 right-2 !h-20 !w-20 sm:right-7 sm:!h-[8.5rem] sm:!w-[8.5rem]" />
    </header>
  )
}

/** One number with its name. */
export function Stat({ label, value, hint, icon: Icon }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <div className="rounded-2xl border border-border-light bg-white p-4 sm:p-5">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-text-muted">{Icon && <Icon className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />}{label}</p>
      <p className="mt-2 font-heading text-2xl font-bold tabular-nums text-text-main sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-text-muted">{hint}</p>}
    </div>
  )
}

const BADGE_TONES = {
  neutral: 'bg-black/[.05] text-text-main',
  brand: 'bg-brand-50 text-brand-800',
  good: 'bg-emerald-100 text-emerald-900',
  warn: 'bg-amber-100 text-amber-900',
  bad: 'bg-red-100 text-red-900',
}

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof BADGE_TONES; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${BADGE_TONES[tone]}`}>{children}</span>
}

/** Switches between views of one page. Scrolls sideways on a phone. */
export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: Array<{ id: T; label: string; count?: number }>; value: T; onChange: (id: T) => void }) {
  return (
    <div role="tablist" className="custom-scrollbar-hide -mx-1 flex gap-1.5 overflow-x-auto px-1 py-1">
      {tabs.map((tab) => (
        <button key={tab.id} type="button" role="tab" aria-selected={tab.id === value} onClick={() => onChange(tab.id)}
          className={`h-10 shrink-0 rounded-full px-5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand ${tab.id === value ? 'bg-text-main text-white' : 'border border-border-light bg-white text-text-muted hover:text-text-main'}`}>
          {tab.label}{tab.count !== undefined && <span className="ml-1.5 opacity-70">{tab.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Progress({ value, label }: { value: number; label: string }) {
  const percent = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-brand-100">
      <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${percent}%` }} />
    </div>
  )
}

export function SearchInput({ label, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="relative block w-full sm:max-w-sm">
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
      <input type="search" placeholder={label} {...props} className={`${inputClass} pl-10`} />
    </label>
  )
}

/** Shown while a page fetches its data. */
export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-64 flex-col items-center justify-center gap-3 text-sm font-semibold text-text-muted">
      <Mascot pose="jump" size={88} className="animate-hop" />
      {label}…
    </div>
  )
}

export function Card({ title, description, actions, className = '', children }: { title?: string; description?: React.ReactNode; actions?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-2xl border border-border-light bg-white p-5 sm:p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-lg">{title}</h2>}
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
  `inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_STYLES[variant]}`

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
        <h2 className="text-lg">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg text-text-muted hover:bg-black/5"><X className="h-4 w-4" /></button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  )
}

/** What to show when there is nothing yet. Say what will appear here, and what to do. */
export function EmptyState({ title, pose = 'sit', action, children }: { title?: string; pose?: Pose; action?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-brand-200 bg-brand-50/40 px-5 py-9 text-center">
      <Mascot pose={pose} size={104} />
      {title && <p className="mt-4 font-heading text-lg font-bold text-text-main">{title}</p>}
      {children && <div className="mt-1.5 max-w-md text-sm leading-6 text-text-muted">{children}</div>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}
