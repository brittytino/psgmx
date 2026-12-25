'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import Avatar from '@/components/basic/Avatar'
import { Badge, Button, Card, EmptyState, Field, Loading, Modal, Notice, PageHeader, SearchInput, Tabs, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { isStaff } from '@/lib/access'
import { formatDate } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/../../supabase/types/database.types'

type Post = Database['public']['Tables']['collaboration_posts']['Row']
interface Author { id: string; name: string; current_role_title: string | null; current_company: string | null }

const TYPES = { project: 'Project', mentorship: 'Mentoring', learning_event: 'Event', career_information: 'Career advice', unofficial_opportunity: 'Opportunity' }
type PostType = keyof typeof TYPES
const AUDIENCE: Record<string, string> = { department: 'Everyone', batch: 'Only my batch', lineage_only: 'Only my seniors and juniors' }
const EMPTY = { type: 'project' as PostType, title: '', description: '', visibility: 'department' as Post['visibility'] }

// Old posts can still have the type "job".
const typeOf = (post: Post) => (post.post_type in TYPES ? post.post_type : 'unofficial_opportunity') as PostType

/** The community board, for alumni and students. */
export default function CommunityBoardPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { legal } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [authors, setAuthors] = useState<Map<string, Author>>(new Map())
  const [view, setView] = useState<'all' | PostType>('all')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<typeof EMPTY | null>(null)
  const [closing, setClosing] = useState<Post | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('collaboration_posts').select('*').eq('is_active', true).order('created_at', { ascending: false }).limit(100)
    if (error) failure('The posts could not be loaded. Refresh to try again.')
    const ids = [...new Set((data ?? []).map((post) => post.posted_by).filter(Boolean))]
    const { data: people } = ids.length ? await supabase.rpc('get_people', { p_ids: ids }) : { data: [] }
    setAuthors(new Map((people ?? []).map((person) => [person.id, person])))
    setPosts(data ?? [])
  }, [supabase, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function publish(event: React.FormEvent) {
    event.preventDefault()
    if (!draft) return
    setBusy(true)
    const { error } = await supabase.from('collaboration_posts').insert({
      posted_by: session.id, post_type: draft.type, title: draft.title.trim(), description: draft.description.trim(), visibility: draft.visibility, is_active: true,
    })
    setBusy(false)
    if (error) return setProblem('Your post could not be published. Try again.')
    setDraft(null)
    success('Your post is on the board.')
    await load()
  }

  async function remove(post: Post) {
    setBusy(true)
    const { error } = post.posted_by === session.id
      ? await supabase.from('collaboration_posts').update({ is_active: false }).eq('id', post.id).eq('posted_by', session.id)
      : await supabase.rpc('moderate_collaboration_post', { p_post_id: post.id, p_hide: true })
    setBusy(false)
    setClosing(null)
    if (error) return failure('The post could not be removed. Try again.')
    setPosts((current) => current?.filter((entry) => entry.id !== post.id) ?? null)
    success('The post is no longer on the board.')
  }

  if (!posts) return <Loading />

  const canModerate = isStaff(session) || session.isSuperadmin
  const term = query.trim().toLowerCase()
  const shown = posts.filter((post) => (view === 'all' || typeOf(post) === view) && `${post.title} ${post.description} ${authors.get(post.posted_by)?.name ?? ''}`.toLowerCase().includes(term))
  const write = () => { clear(); setProblem(''); setDraft(EMPTY) }

  return (
    <>
      <PageHeader title="Community" pose="work" description="Find people for a project, a study group or an event. Share career advice.">
        <Button onClick={write}><Plus className="h-4 w-4" /> Write a post</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      {legal.community_disclaimer && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">{legal.community_disclaimer}</p>}
      {!posts.length ? <EmptyState title="No posts yet" pose="wave" action={<Button onClick={write}>Write the first post</Button>}>Projects, events and advice from students and alumni appear here.</EmptyState> : (
        <>
          <Tabs<'all' | PostType> value={view} onChange={setView} tabs={[{ id: 'all', label: 'All', count: posts.length }, ...(Object.keys(TYPES) as PostType[]).map((id) => ({ id, label: TYPES[id] }))]} />
          <SearchInput label="Search posts or people" value={query} onChange={(event) => setQuery(event.target.value)} />
          {!shown.length && <EmptyState>{term ? 'Nothing matches this search.' : 'No posts of this kind yet.'}</EmptyState>}
          <div className="grid gap-4 md:grid-cols-2">
            {shown.map((post) => {
              const author = authors.get(post.posted_by)
              const mine = post.posted_by === session.id
              const job = [author?.current_role_title, author?.current_company].filter(Boolean).join(' at ')
              return (
                <Card key={post.id} className="flex flex-col">
                  <div className="flex flex-wrap gap-2"><Badge tone="brand">{TYPES[typeOf(post)]}</Badge>{post.visibility !== 'department' && <Badge>{post.visibility === 'batch' ? 'One batch only' : 'Seniors and juniors only'}</Badge>}</div>
                  <h2 className="mt-3 break-words text-lg">{post.title}</h2>
                  <p className="mb-4 mt-2 whitespace-pre-wrap break-words text-sm leading-6">{post.description}</p>
                  {post.disclaimer && post.disclaimer !== legal.community_disclaimer && <p className="mb-4 text-xs leading-5 text-text-muted">{post.disclaimer}</p>}
                  <div className="mt-auto flex items-center gap-3 border-t border-border-light pt-4">
                    <Avatar name={author?.name ?? '?'} size={36} />
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{mine ? 'You' : author?.name ?? 'A member'}</p><p className="truncate text-sm text-text-muted">{[job, formatDate(post.created_at)].filter(Boolean).join(', ')}</p></div>
                    {(mine || canModerate) && <Button variant="secondary" className="!px-4" onClick={() => setClosing(post)}>{mine ? 'Close' : 'Hide'}</Button>}
                  </div>
                </Card>
              )
            })}
          </div>
        </>
      )}

      {draft && (
        <Modal title="Write a post" onClose={() => setDraft(null)}>
          <form onSubmit={publish} className="space-y-4">
            <Field label="Kind of post"><select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as PostType })} className={inputClass}>{Object.entries(TYPES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Field>
            <Field label="Title"><input required minLength={5} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} className={inputClass} /></Field>
            <Field label="What is it about?" hint="Say what you need, how much time it takes, and how to reach you."><textarea required minLength={20} rows={5} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} className={inputClass} /></Field>
            <Field label="Who can see it?"><select value={draft.visibility} onChange={(event) => setDraft({ ...draft, visibility: event.target.value as Post['visibility'] })} className={inputClass}>{Object.entries(AUDIENCE).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Field>
            {problem && <p role="alert" className="text-sm font-semibold text-red-700">{problem}</p>}
            <Button type="submit" busy={busy} className="w-full">Publish post</Button>
          </form>
        </Modal>
      )}
      {closing && (
        <Modal title={closing.posted_by === session.id ? 'Close this post?' : 'Hide this post?'} onClose={() => setClosing(null)}>
          <p className="text-sm leading-6">“{closing.title}” will leave the board for everyone.</p>
          <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setClosing(null)}>Keep it</Button><Button variant="danger" busy={busy} onClick={() => void remove(closing)}>{closing.posted_by === session.id ? 'Close post' : 'Hide post'}</Button></div>
        </Modal>
      )}
    </>
  )
}
