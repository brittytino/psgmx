import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { normalizeSearchTerm } from '@/lib/search-input'
import SearchView, { type Article } from './SearchView'

/** Searches the full text first, then titles and companies. */
async function searchArticles(query: string, supabase: Awaited<ReturnType<typeof createClient>>): Promise<Article[]> {
  const safeQuery = normalizeSearchTerm(query)
  if (!safeQuery) return []

  // Try full-text search via tsvector
  const tsQuery = safeQuery
    .trim()
    .split(/\s+/)
    .map(w => w.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(w => w.length > 1)
    .join(' or ')

  if (tsQuery) {
    const { data: ftsResults, error } = await supabase
      .from('knowledge_brain_articles')
      .select('id, title, summary, company_name, batch_year, created_at')
      .eq('approval_status', 'approved')
      .textSearch('search_vector', tsQuery, { type: 'websearch', config: 'english' })
      .order('view_count', { ascending: false })
      .limit(20)

    if (!error && ftsResults && ftsResults.length > 0) {
      return ftsResults as Article[]
    }
  }

  // Fallback: simple ilike search on title + company_name
  const { data: likeResults } = await supabase
    .from('knowledge_brain_articles')
    .select('id, title, summary, company_name, batch_year, created_at')
    .eq('approval_status', 'approved')
    .or(`title.ilike.%${safeQuery}%,company_name.ilike.%${safeQuery}%,summary.ilike.%${safeQuery}%`)
    .order('view_count', { ascending: false })
    .limit(20)

  return (likeResults ?? []) as Article[]
}

export default async function KnowledgeSearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?redirect=/knowledge/search')

  const { q: query = '' } = await searchParams
  const articles = query ? await searchArticles(query, supabase) : []
  return <SearchView query={query} articles={articles} />
}
