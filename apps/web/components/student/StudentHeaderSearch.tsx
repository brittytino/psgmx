'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { BookOpen, BrainCircuit, Building2, ClipboardList, Code2, Flame, Loader2, Megaphone, Search, type LucideIcon } from 'lucide-react'
import { inputClass } from '@/components/styles'
import { useSettings } from '@/components/providers/settings-provider'
import { normalizeSearchTerm } from '@/lib/search-input'
import { isPathEnabled } from '@/lib/settings/schema'
import { createClient } from '@/lib/supabase/client'

interface Entry { title: string; text: string; href: string; icon: LucideIcon }

const PLACES: Entry[] = [
  { title: 'Daily Five', text: 'Five questions a day', href: '/student/train', icon: Flame },
  { title: 'CodeBox', text: 'Coding problems', href: '/student/codebox', icon: Code2 },
  { title: 'Mock exams', text: 'Timed papers', href: '/student/exams', icon: ClipboardList },
  { title: 'Knowledge Brain', text: 'Guides from your seniors', href: '/student/knowledge-brain', icon: BookOpen },
  { title: 'AI Senior', text: 'Ask a question', href: '/student/ai-senior', icon: BrainCircuit },
]

export function StudentHeaderSearch() {
  const router = useRouter()
  const settings = useSettings()
  const supabase = useMemo(() => createClient(), [])
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [found, setFound] = useState<{ term: string; entries: Entry[] } | null>(null)
  const [selected, setSelected] = useState(-1)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const term = normalizeSearchTerm(query)

  useEffect(() => {
    if (!term) return
    let stale = false
    const like = (...columns: string[]) => columns.map((column) => `${column}.ilike.%${term}%`).join(',')
    const timer = setTimeout(async () => {
      const [articles, quests, exams, patterns, news] = await Promise.all([
        supabase.from('knowledge_brain_articles').select('id, title, company_name').eq('approval_status', 'approved').or(like('title', 'summary', 'content')).limit(3),
        supabase.from('quests').select('id, slug, title').eq('status', 'published').or(like('title', 'problem_md')).limit(3),
        supabase.from('mock_exams').select('id, title, duration_minutes').or(like('title', 'description')).limit(3),
        supabase.from('interview_patterns').select('id, title, company_name').eq('approval_status', 'approved').or(like('title', 'company_name', 'advice')).limit(2),
        supabase.from('announcements').select('id, title').or(like('title', 'message')).limit(2),
      ])
      if (stale) return
      setSelected(-1)
      setFound({ term, entries: [
        ...(articles.data ?? []).map((row) => ({ title: row.title, text: row.company_name ? `Article · ${row.company_name}` : 'Article', href: `/student/knowledge-brain?id=${row.id}`, icon: BookOpen })),
        ...(quests.data ?? []).map((row) => ({ title: row.title, text: 'Coding problem', href: `/student/codebox/${row.slug || row.id}`, icon: Code2 })),
        ...(exams.data ?? []).map((row) => ({ title: row.title, text: `Mock exam · ${row.duration_minutes} minutes`, href: '/student/exams', icon: ClipboardList })),
        ...(patterns.data ?? []).map((row) => ({ title: row.company_name || row.title, text: 'Interview pattern', href: `/student/interview-patterns?id=${row.id}`, icon: Building2 })),
        ...(news.data ?? []).map((row) => ({ title: row.title, text: 'Announcement', href: '/student/announcements', icon: Megaphone })),
      ] })
    }, 200)
    return () => { stale = true; clearTimeout(timer) }
  }, [term, supabase])

  useEffect(() => {
    const focus = () => { setOpen(true); setTimeout(() => input.current?.focus(), 50) }
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); focus() }
    }
    const onPress = (event: MouseEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('open-global-search', focus)
    document.addEventListener('mousedown', onPress)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('open-global-search', focus)
      document.removeEventListener('mousedown', onPress)
    }
  }, [])

  const loading = Boolean(term) && found?.term !== term
  const entries = (term ? found?.entries ?? [] : PLACES).filter(({ href }) => isPathEnabled(href.split('?')[0], settings))

  function submit(event: React.FormEvent) {
    event.preventDefault()
    const target = entries[selected]?.href ?? (term && settings.features.knowledge_brain ? `/student/knowledge-brain?q=${encodeURIComponent(query.trim())}` : '')
    if (!target) return
    setOpen(false)
    router.push(target)
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') setOpen(false)
    if (!entries.length || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
    event.preventDefault()
    setSelected((current) => event.key === 'ArrowDown' ? (current + 1) % entries.length : (current <= 0 ? entries.length : current) - 1)
  }

  return (
    <div ref={box} className="w-full max-w-sm sm:relative">
      <form onSubmit={submit} role="search" className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
        <input ref={input} type="search" aria-label="Search" placeholder="Search" autoComplete="off" value={query}
          onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setSelected(-1); setOpen(true) }} onKeyDown={onKeyDown} className={`${inputClass} h-11 pl-10`} />
      </form>
      {open && (
        <div className="absolute inset-x-3 top-full z-50 overflow-hidden rounded-2xl border border-border-light bg-white p-2 shadow-xl sm:inset-x-0 sm:mt-2">
          {loading && <p role="status" className="flex min-h-11 items-center gap-2 px-3 text-sm text-text-muted"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Searching…</p>}
          {!loading && !entries.length && <p className="px-3 py-3 text-sm text-text-muted">Nothing found. Try a shorter word.</p>}
          {!loading && (
            <ul className="custom-scrollbar max-h-[60dvh] overflow-y-auto">
              {entries.map(({ title, text, href, icon: Icon }, index) => (
                <li key={`${href}-${index}`}>
                  <Link href={href} onClick={() => setOpen(false)} className={`flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 hover:bg-brand-50 ${index === selected ? 'bg-brand-50' : ''}`}>
                    <Icon className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                    <span className="min-w-0"><span className="block truncate text-sm font-semibold text-text-main">{title}</span><span className="block truncate text-xs text-text-muted">{text}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
