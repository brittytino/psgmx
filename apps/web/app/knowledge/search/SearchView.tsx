'use client'

import Link from 'next/link'
import { EmptyState, PageHeader } from '@/components/kit'
import { buttonClass, inputClass } from '@/components/styles'
import { formatDate } from '@/lib/dates'

export interface Article {
  id: string
  title: string
  summary: string | null
  company_name: string | null
  batch_year: string | null
  created_at: string
}

export default function SearchView({ query, articles }: { query: string; articles: Article[] }) {
  return (
    <main className="mx-auto max-w-3xl space-y-5 p-4 py-6 sm:py-10">
      <PageHeader title="Search the Knowledge Brain" pose="read" description="Guides and interview stories from your seniors." />
      <form method="GET" className="flex gap-2">
        <input type="search" name="q" defaultValue={query} aria-label="Search" placeholder="A topic or company" autoFocus className={inputClass} />
        <button type="submit" className={buttonClass()}>Search</button>
      </form>
      {articles.length > 0 && (
        <ul className="divide-y divide-border-light overflow-hidden rounded-2xl border border-border-light bg-white">
          {articles.map((article) => (
            <li key={article.id}>
              <Link href={`/student/knowledge-brain?id=${article.id}`} className="block p-4 hover:bg-black/[.02] sm:p-5">
                <h2 className="text-base">{article.title}</h2>
                {article.summary && <p className="mt-1 line-clamp-2 text-sm leading-6 text-text-muted">{article.summary}</p>}
                <p className="mt-2 text-xs font-semibold text-text-muted">{[article.company_name, article.batch_year && `Batch ${article.batch_year}`, formatDate(article.created_at)].filter(Boolean).join(' · ')}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {query && !articles.length && <EmptyState title="Nothing found" pose="read" action={<Link href="/student/knowledge-brain" className={buttonClass('secondary')}>All articles</Link>}>Try a shorter or different word.</EmptyState>}
    </main>
  )
}
