'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Badge, Button, EmptyState, Loading, Modal, Notice, PageHeader, SearchInput, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { ShareInterview } from '@/components/student/ShareInterview'
import { createClient } from '@/lib/supabase/client'

interface Pattern {
  id: string
  title: string
  pattern_type: string
  historical_context: string | null
  preparation_helped: string
  mistakes: string | null
  example_themes: string[]
  advice: string
  company_name: string | null
  batch_year: string | null
}

const TYPES: Record<string, string> = {
  coding_round: 'Coding', technical_deep_dive: 'Technical', aptitude_screening: 'Aptitude', behavioural: 'HR',
  group_discussion: 'Group discussion', fyp_discussion: 'Project', general: 'General',
}
const typeName = (type: string) => TYPES[type] ?? type.replaceAll('_', ' ')
const company = (pattern: Pattern) => pattern.company_name || pattern.title.split('·')[0].trim()

interface Round { step: number; title: string; details: string }

/** Older records hold the rounds as free text or JSON; this finds them. */
function parseSelectionRounds(text: string | null): { rounds: Round[]; narrative: string } {
  if (!text) return { rounds: [], narrative: '' }

  let clean = text
  // Extract JSON structure if legacy record
  const jsonMatch = clean.match(/Recorded selection structure:\s*(\[.*?\])\./)
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1])
      if (parsed[0]?.description && parsed[0].description !== '-') {
        clean = parsed[0].description
      }
    } catch {}
  }

  // Strip JSON brackets if any remain
  clean = clean.replace(/\[\s*\{\s*"name".*?"description":\s*"(.*?)"\s*\}\s*\]/g, '$1')
  clean = clean.replace(/Archived department (record|placement record).*?\n+/i, '')
  clean = clean.replace(/\*Note: This represents historical interview intelligence.*?\*/i, '')
  clean = clean.trim()

  const rounds: Round[] = []

  // Check for markdown bullet list with "Round X:" or "- **Round X"
  const bulletMatches = [...clean.matchAll(/[-*]\s+\*\*Round\s*(\d+)[:\s]*(.*?)\*\*\s*[—–-]?\s*([^\n]+)/gi)]
  if (bulletMatches.length > 0) {
    for (const m of bulletMatches) {
      rounds.push({
        step: parseInt(m[1], 10),
        title: m[2].trim() || `Round ${m[1]}`,
        details: m[3].trim(),
      })
    }
  }

  // If no markdown bullets, look for textual round delimiters: "First Round:", "1st round", "Round 1:", etc.
  if (rounds.length === 0) {
    const delimiters = /(?:(?:First|Second|Third|Fourth|Fifth|Final|\b1st|\b2nd|\b3rd|\b4th|\b5th|Round\s*\d+)\s*(?:Round|Interview)?\s*[:\-\—]?)/gi
    const parts = clean.split(delimiters).map((s) => s.trim()).filter(Boolean)
    const matches = clean.match(delimiters)

    if (matches && matches.length > 0 && parts.length >= matches.length) {
      matches.forEach((label, idx) => {
        const rawTitle = label.replace(/[:\-\—]/g, '').trim()
        rounds.push({
          step: idx + 1,
          title: rawTitle,
          details: parts[idx] || '',
        })
      })
    }
  }

  // If still empty and clean text exists, check comma-separated parenthesized list like "3 (OA, Technical Interview, HR interview)"
  if (rounds.length === 0) {
    const parenMatch = clean.match(/\d+\s*[-–]?\s*\((.*?)\)/)
    if (parenMatch) {
      const subItems = parenMatch[1].split(/[,;]/).map((s) => s.trim()).filter(Boolean)
      subItems.forEach((item, idx) => {
        rounds.push({
          step: idx + 1,
          title: `Round ${idx + 1}`,
          details: item,
        })
      })
    }
  }

  return { rounds, narrative: clean }
}

function Details({ pattern, onClose }: { pattern: Pattern; onClose: () => void }) {
  const { rounds, narrative } = parseSelectionRounds(pattern.historical_context)
  const blocks = [['What helped', pattern.preparation_helped], ['Mistakes to avoid', pattern.mistakes], ['Advice', pattern.advice]]
  return (
    <Modal wide title={company(pattern)} onClose={onClose}>
      <div className="space-y-6 text-[15px] leading-7 text-text-main">
        <div className="flex flex-wrap gap-2"><Badge tone="brand">{typeName(pattern.pattern_type)}</Badge>{pattern.batch_year && <Badge>Batch {pattern.batch_year}</Badge>}</div>
        {rounds.length > 0 ? (
          <section>
            <h3 className="text-lg">The rounds</h3>
            <ol className="mt-3 space-y-3">
              {rounds.map((round) => (
                <li key={round.step} className="flex gap-3">
                  <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-800">{round.step}</span>
                  <div className="min-w-0"><p className="font-bold">{round.title}</p>{round.details && <p className="text-text-muted">{round.details}</p>}</div>
                </li>
              ))}
            </ol>
          </section>
        ) : narrative && <section><h3 className="text-lg">What happened</h3><p className="mt-1 whitespace-pre-wrap">{narrative}</p></section>}
        {blocks.map(([title, text]) => text && <section key={title}><h3 className="text-lg">{title}</h3><p className="mt-1 whitespace-pre-wrap">{text}</p></section>)}
        {pattern.example_themes?.length > 0 && <p className="text-sm text-text-muted"><span className="font-bold text-text-main">Topics: </span>{pattern.example_themes.join(', ')}</p>}
      </div>
    </Modal>
  )
}

export default function InterviewPatternsPage() {
  const supabase = useMemo(() => createClient(), [])
  const { notice, success, failure, clear } = useNotice()
  const [patterns, setPatterns] = useState<Pattern[] | null>(null)
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [batch, setBatch] = useState('')
  const params = useSearchParams()
  const [active, setActive] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('interview_patterns')
      .select('id, title, pattern_type, historical_context, preparation_helped, mistakes, example_themes, advice, company_name, batch_year')
      .eq('approval_status', 'approved').order('created_at', { ascending: false }).limit(200)
    if (error) failure('The interview stories could not be loaded. Check your connection and try again.')
    setPatterns(data ?? [])
  }, [supabase, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  // The search in the header links to one story.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- follows the address
  useEffect(() => { setActive(params.get('id')); if (params.get('q')) setQuery(params.get('q')!) }, [params])

  if (!patterns) return <Loading />
  const search = query.trim().toLowerCase()
  const found = patterns.filter((pattern) => (!type || pattern.pattern_type === type) && (!batch || pattern.batch_year === batch)
    && [pattern.title, pattern.company_name, pattern.preparation_helped, ...(pattern.example_themes ?? [])].join(' ').toLowerCase().includes(search))
  const open = patterns.find((pattern) => pattern.id === active)
  const types = [...new Set(patterns.map((pattern) => pattern.pattern_type))]
  const batches = [...new Set(patterns.flatMap((pattern) => pattern.batch_year ?? []))].sort()

  return (
    <>
      <PageHeader title="Interview patterns" description="How companies interviewed your seniors, and what helped them prepare.">
        <Button onClick={() => setSharing(true)}>Share my interview</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {notice?.tone === 'error' && !patterns.length && <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>}
      {!patterns.length && !notice && <EmptyState title="No stories yet" pose="work">When seniors share their interviews, you can read them here.</EmptyState>}
      {patterns.length > 0 && (
        <>
          <div className="flex flex-col gap-3 sm:flex-row">
            <SearchInput label="Search a company or topic" value={query} onChange={(event) => setQuery(event.target.value)} />
            <div className="grid flex-1 grid-cols-2 gap-3 sm:max-w-md">
              <select aria-label="Kind of round" value={type} onChange={(event) => setType(event.target.value)} className={`${inputClass} h-11`}><option value="">All rounds</option>{types.map((name) => <option key={name} value={name}>{typeName(name)}</option>)}</select>
              <select aria-label="Batch" value={batch} onChange={(event) => setBatch(event.target.value)} className={`${inputClass} h-11`}><option value="">All batches</option>{batches.map((name) => <option key={name}>{name}</option>)}</select>
            </div>
          </div>
          <p className="text-sm text-text-muted">These are stories from the past. For current companies and dates, ask your placement office.</p>
        </>
      )}
      {found.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {found.map((pattern) => (
            <li key={pattern.id}>
              <button type="button" onClick={() => setActive(pattern.id)} className="flex h-full w-full flex-col rounded-2xl border border-border-light bg-white p-5 text-left hover:border-brand-300 focus-visible:outline-2 focus-visible:outline-brand">
                <span className="font-heading text-lg font-bold text-text-main">{company(pattern)}</span>
                <span className="mt-0.5 text-sm text-text-muted">{[typeName(pattern.pattern_type), pattern.batch_year && `Batch ${pattern.batch_year}`].filter(Boolean).join(' · ')}</span>
                <span className="mt-3 line-clamp-3 text-sm leading-6 text-text-main">{pattern.preparation_helped}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {patterns.length > 0 && !found.length && <EmptyState title="Nothing found" action={<Button variant="secondary" onClick={() => { setQuery(''); setType(''); setBatch('') }}>Show all</Button>}>Try another company or topic.</EmptyState>}
      {sharing && <ShareInterview onClose={() => setSharing(false)} onSent={() => { setSharing(false); success('Thank you! Faculty reads it first, then juniors can find it.') }} />}
      {open && <Details pattern={open} onClose={() => setActive(null)} />}
    </>
  )
}
