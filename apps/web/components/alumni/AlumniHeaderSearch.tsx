'use client'

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { BookOpen, Loader2, Megaphone, MessagesSquare, Search, Users, X } from 'lucide-react'
import { useSettings } from '@/components/providers/settings-provider'
import { createClient } from '@/lib/supabase/client'
import { normalizeSearchTerm } from '@/lib/search-input'

interface SearchResultItem {
  id: string
  title: string
  subtitle: string
  type: 'article' | 'community' | 'announcement' | 'person'
  link: string
}

const ICONS = { article: BookOpen, community: MessagesSquare, announcement: Megaphone, person: Users }

export function AlumniHeaderSearch() {
  const { features } = useSettings()
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<SearchResultItem[]>([])
  const [selectedIndex, setSelectedIndex] = useState<number>(-1)
  const containerRef = useRef<HTMLDivElement>(null)

  const performSearch = useCallback(
    async (searchTerm: string) => {
      const q = normalizeSearchTerm(searchTerm)
      if (!q) {
        setResults([])
        setSelectedIndex(-1)
        setLoading(false)
        return
      }

      setLoading(true)
      try {
        const [
          { data: articles },
          { data: communityPosts },
          { data: announcements },
          { data: users },
        ] = await Promise.all([
          supabase
            .from('knowledge_brain_articles')
            .select('id, title, summary, company_name')
            .eq('approval_status', 'approved')
            .or(`title.ilike.%${q}%,summary.ilike.%${q}%,content.ilike.%${q}%`)
            .limit(4),
          supabase
            .from('collaboration_posts')
            .select('id, title, post_type')
            .eq('is_active', true)
            .or(`title.ilike.%${q}%,description.ilike.%${q}%`)
            .limit(3),
          supabase
            .from('announcements')
            .select('id, title, is_priority')
            .or(`title.ilike.%${q}%,message.ilike.%${q}%`)
            .limit(3),
          supabase
            .from('users')
            .select('id, name, reg_no, current_role_title, current_company')
            .or(`name.ilike.%${q}%,reg_no.ilike.%${q}%,current_company.ilike.%${q}%`)
            .limit(3),
        ])

        const searchResults: SearchResultItem[] = [
          ...(articles || []).map((a) => ({
            id: `article-${a.id}`,
            title: a.title,
            subtitle: a.company_name ? `Article, ${a.company_name}` : 'Article',
            type: 'article' as const,
            link: `/alumni/knowledge-brain?id=${a.id}&q=${encodeURIComponent(q)}`,
          })),
          ...(communityPosts || []).map((cp) => ({
            id: `cp-${cp.id}`,
            title: cp.title,
            subtitle: 'Community post',
            type: 'community' as const,
            link: '/alumni/community-board',
          })),
          ...(announcements || []).map((ann) => ({
            id: `ann-${ann.id}`,
            title: ann.title,
            subtitle: ann.is_priority ? 'Important news' : 'News',
            type: 'announcement' as const,
            link: '/alumni/announcements',
          })),
          ...(users || []).map((u) => ({
            id: `user-${u.id}`,
            title: u.name,
            subtitle: [u.reg_no, u.current_role_title || u.current_company].filter(Boolean).join(', ') || 'Member',
            type: 'person' as const,
            link: '/alumni/lineage',
          })),
        ]

        setResults(searchResults)
        setSelectedIndex(-1)
      } catch {
        // Safe fallback
      } finally {
        setLoading(false)
      }
    },
    [supabase]
  )

  // Debounced search on input change
  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim()) {
        void performSearch(query)
      } else {
        setResults([])
        setSelectedIndex(-1)
      }
    }, 150)
    return () => clearTimeout(timer)
  }, [query, performSearch])

  // Handle click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsOpen(false)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (results.length > 0) {
        setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0))
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (results.length > 0) {
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1))
      }
    }
  }

  // Enter opens the chosen result, or searches the articles.
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const chosen = results[selectedIndex]
    if (!chosen && !query.trim()) return
    if (!chosen && !features.knowledge_brain) return
    setIsOpen(false)
    router.push(chosen ? chosen.link : searchArticles)
  }

  const searchArticles = `/alumni/knowledge-brain?q=${encodeURIComponent(query.trim())}`
  const pages = [
    features.knowledge_brain && { label: 'Articles', href: '/alumni/knowledge-brain', icon: BookOpen },
    features.community && { label: 'Community', href: '/alumni/community-board', icon: MessagesSquare },
    features.lineage && { label: 'My juniors', href: '/alumni/lineage', icon: Users },
    { label: 'News', href: '/alumni/announcements', icon: Megaphone },
  ].filter((page) => page !== false)
  const itemClass = 'flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-page-bg'

  return (
    <div ref={containerRef} className="relative w-full max-w-sm">
      <form role="search" onSubmit={handleSubmit} className="flex h-11 items-center rounded-xl border border-border-light bg-white pl-3.5 pr-1 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15">
        <Search className="mr-2.5 h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
        <input
          type="text"
          enterKeyHint="search"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => { setQuery(e.target.value); setIsOpen(true) }}
          onKeyDown={handleKeyDown}
          aria-label="Search"
          placeholder="Search"
          className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-text-muted"
        />
        {loading ? <Loader2 className="mx-2.5 h-4 w-4 shrink-0 animate-spin text-brand" aria-label="Searching" /> : query && (
          <button type="button" onClick={() => { setQuery(''); setResults([]); setSelectedIndex(-1) }} aria-label="Clear search" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-black/5"><X className="h-4 w-4" /></button>
        )}
      </form>

      {isOpen && (
        <div className="custom-scrollbar absolute left-0 top-full z-50 mt-2 max-h-[70dvh] w-[26rem] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-border-light bg-white p-2 shadow-xl">
          {!query.trim() ? pages.map(({ label, href, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => setIsOpen(false)} className={`${itemClass} font-semibold`}><Icon className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />{label}</Link>
          )) : (
            <>
              {!results.length && !loading && <p className="px-3 py-3 text-sm text-text-muted">Nothing found for “{query}”. Try another word.</p>}
              {results.map((item, index) => {
                const Icon = ICONS[item.type]
                return (
                  <Link key={item.id} href={item.link} onClick={() => setIsOpen(false)} onMouseEnter={() => setSelectedIndex(index)} className={`${itemClass} ${index === selectedIndex ? 'bg-brand-50' : ''}`}>
                    <Icon className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                    <span className="min-w-0"><span className="block truncate font-bold">{item.title}</span><span className="block truncate text-xs text-text-muted">{item.subtitle}</span></span>
                  </Link>
                )
              })}
              {features.knowledge_brain && <Link href={searchArticles} onClick={() => setIsOpen(false)} className={`${itemClass} font-bold text-brand-800`}><BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate">Search all articles for “{query}”</span></Link>}
            </>
          )}
        </div>
      )}
    </div>
  )
}
