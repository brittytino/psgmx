'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { Link2, PenLine } from 'lucide-react'
import { SubmitArticleModal } from '@/components/brain/SubmitArticleModal'
import { Button, EmptyState, Loading, Modal, Notice, PageHeader, SearchInput, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { Markdown } from '@/components/student/Markdown'
import { topicName } from '@/components/student/Question'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Article { id: string; title: string; summary: string | null; content: string; tags: string[]; company_name: string | null; batch_year: string | null; created_at: string; author_id: string | null }

const PAGE = 24
const preview = (article: Article) => article.summary || article.content.replace(/[#*`_>|-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 300)

function KnowledgeBrain() {
  const supabase = useMemo(() => createClient(), [])
  const pathname = usePathname()
  const params = useSearchParams()
  const { notice, success, failure, clear } = useNotice()
  const [articles, setArticles] = useState<Article[] | null>(null)
  const [authors, setAuthors] = useState<Map<string, string>>(new Map())
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [shown, setShown] = useState(PAGE)
  const [writing, setWriting] = useState(false)
  const [copied, setCopied] = useState(false)

  // The search in the header leads here again with another address.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows the address
    setQuery(params.get('q') ?? '')
    setOpenId(params.get('id'))
  }, [params])

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('knowledge_brain_articles')
      .select('id, title, summary, content, tags, company_name, batch_year, created_at, author_id')
      .eq('approval_status', 'approved').order('created_at', { ascending: false }).limit(200)
    if (error) failure('The articles could not be loaded. Check your connection and try again.')
    setArticles((data ?? []) as Article[])
    const ids = [...new Set((data ?? []).flatMap((row) => row.author_id ?? []))]
    if (ids.length) {
      const { data: people } = await supabase.rpc('get_people', { p_ids: ids })
      setAuthors(new Map((people ?? []).map((person) => [person.id, person.name])))
    }
  }, [supabase, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  if (!articles) return <Loading />
  const search = query.trim().toLowerCase()
  const tags = [...new Set(articles.flatMap((article) => article.tags ?? []))].sort()
  const found = articles.filter((article) => (!tag || article.tags?.includes(tag))
    && [article.title, article.summary, article.company_name, article.content, ...(article.tags ?? [])].join(' ').toLowerCase().includes(search))
  const open = articles.find((article) => article.id === openId)
  const byline = (article: Article) => [article.author_id && authors.get(article.author_id), article.batch_year && `Batch ${article.batch_year}`, formatDate(article.created_at)].filter(Boolean).join(' · ')

  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}${pathname}?id=${openId}`).then(() => setCopied(true), () => undefined)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      <PageHeader title="Knowledge Brain" description="Guides and interview stories from your seniors.">
        <Button onClick={() => setWriting(true)}><PenLine className="h-4 w-4" /> Write an article</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {notice?.tone === 'error' && !articles.length && <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>}
      {articles.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <SearchInput label="Search a topic or company" value={query} onChange={(event) => { setQuery(event.target.value); setShown(PAGE) }} />
          {tags.length > 0 && <select aria-label="Topic" value={tag} onChange={(event) => { setTag(event.target.value); setShown(PAGE) }} className={`${inputClass} h-11 sm:max-w-56`}><option value="">All topics</option>{tags.map((name) => <option key={name} value={name}>{topicName(name)}</option>)}</select>}
        </div>
      )}
      {!articles.length && !notice && <EmptyState title="No articles yet" pose="read">Write the first one. It can help the next batch.</EmptyState>}
      {found.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {found.slice(0, shown).map((article) => (
            <li key={article.id}>
              <button type="button" onClick={() => setOpenId(article.id)} className="flex h-full w-full flex-col rounded-2xl border border-border-light bg-white p-5 text-left hover:border-brand-300 focus-visible:outline-2 focus-visible:outline-brand">
                <span className="break-words font-heading text-lg font-bold leading-6 text-text-main">{article.title}</span>
                <span className="mt-2 line-clamp-2 text-sm leading-6 text-text-muted">{preview(article)}</span>
                <span className="mt-auto pt-3 text-xs font-semibold text-text-muted">{byline(article)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {found.length > shown && <div className="flex justify-center"><Button variant="secondary" onClick={() => setShown(shown + PAGE)}>Show more</Button></div>}
      {articles.length > 0 && !found.length && <EmptyState title="Nothing found" action={<Button variant="secondary" onClick={() => { setQuery(''); setTag('') }}>Show all articles</Button>}>Try a shorter word or another topic.</EmptyState>}

      {open && (
        <Modal wide title={open.title} onClose={() => setOpenId(null)}>
          <article className="mx-auto max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border-light pb-4">
              <p className="text-sm text-text-muted">{[open.company_name, byline(open)].filter(Boolean).join(' · ')}</p>
              <Button variant="secondary" onClick={() => void copyLink()}><Link2 className="h-4 w-4" /> {copied ? 'Copied' : 'Copy link'}</Button>
            </div>
            <Markdown>{open.content}</Markdown>
          </article>
        </Modal>
      )}
      <SubmitArticleModal isOpen={writing} onClose={() => setWriting(false)} onSuccess={() => { setWriting(false); success('Thank you! Your article is sent. Everyone can read it once it is approved.'); void load() }} />
    </>
  )
}

export default function KnowledgeBrainPage() {
  return <Suspense fallback={<Loading />}><KnowledgeBrain /></Suspense>
}
