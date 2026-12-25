'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { WithBatch, type Batch } from '@/components/admin/active-batch'
import { QuestDialog, type Quest } from '@/components/admin/QuestDialog'
import { Button, Card, EmptyState, Modal, Notice, PageHeader, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { formatDateTime } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

const STATUS: Record<string, string> = { draft: 'Draft', published: 'Published', paused: 'Paused', archived: 'Archived' }

export default function QuestStudioPage() {
  return <WithBatch>{(batch) => <Quests batch={batch} />}</WithBatch>
}

function Quests({ batch }: { batch: Batch }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [builtIn, setBuiltIn] = useState(false)
  const [quests, setQuests] = useState<Quest[] | null>(null)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Quest | 'new' | null>(null)
  const [removing, setRemoving] = useState<Quest | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('quests').select('*').eq('is_system_seed', builtIn)
      .or(`target_batch_id.eq.${batch.id},target_batch_id.is.null`).order(builtIn ? 'title' : 'created_at', { ascending: builtIn })
    if (error) failure(error)
    setQuests(data ?? [])
  }, [supabase, batch.id, builtIn, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function setStatus(quest: Quest, status: 'published' | 'paused') {
    const { error } = await supabase.from('quests').update({ status }).eq('id', quest.id)
    if (error) return failure(error)
    await load()
  }

  const term = query.trim().toLowerCase()
  const shown = (quests ?? []).filter((quest) => `${quest.title} ${quest.topic_tags.join(' ')}`.toLowerCase().includes(term))
  return (
    <>
      <PageHeader title="Quest studio" description="Coding problems for CodeBox. Solutions are checked against tests that students cannot see.">
        <Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New problem</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      <Card className="!p-0">
        <div className="flex flex-col gap-3 border-b border-border-light p-4 sm:flex-row sm:items-center">
          <div className="flex rounded-xl bg-black/[.04] p-1">
            {([[false, 'Our problems'], [true, 'Built-in']] as const).map(([value, label]) => (
              <button key={label} type="button" aria-pressed={builtIn === value} onClick={() => { if (value !== builtIn) { setQuests(null); setBuiltIn(value) } }} className={`flex-1 rounded-lg px-3 py-1.5 text-[13px] font-bold ${builtIn === value ? 'bg-white shadow-sm' : 'text-text-muted'}`}>{label}</button>
            ))}
          </div>
          <div className="relative flex-1 sm:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title or topic" aria-label="Search problems" className={`${inputClass} pl-9`} /></div>
        </div>
        {!quests ? <div className="h-48 animate-pulse bg-black/[.02]" /> : !shown.length ? <div className="p-4"><EmptyState>{term ? 'Nothing found.' : 'No problems yet.'}</EmptyState></div> : (
          <ul className="divide-y divide-border-light">
            {shown.map((quest) => {
              const mine = quest.target_batch_id !== null || session.allBatches
              return (
                <li key={quest.id} className="flex flex-wrap items-center gap-2 px-5 py-3.5">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="truncate text-sm font-bold">{quest.title}</p>
                    <p className="mt-0.5 text-[13px] text-text-muted">{STATUS[quest.status]} · level {quest.difficulty} of 5{quest.target_batch_id === null && ' · all batches'}{quest.due_at && ` · due ${formatDateTime(quest.due_at)}`}</p>
                  </div>
                  {mine && (
                    <div className="flex">
                      <Button variant="secondary" onClick={() => void setStatus(quest, quest.status === 'published' ? 'paused' : 'published')}>{quest.status === 'published' ? 'Pause' : 'Publish'}</Button>
                      <button type="button" onClick={() => setEditing(quest)} aria-label={`Edit ${quest.title}`} className="ml-1 flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-black/5"><Pencil className="h-4 w-4" /></button>
                      {!quest.is_system_seed && <button type="button" onClick={() => setRemoving(quest)} aria-label={`Delete ${quest.title}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      {editing && <QuestDialog batch={batch} quest={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={async (title) => { setEditing(null); success(`“${title}” was saved.`); await load() }} />}
      {removing && (
        <Modal title={`Delete “${removing.title}”?`} onClose={() => setRemoving(null)}>
          <p className="text-sm text-text-muted">All submissions for it are deleted too. Pause it instead to keep them.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button variant="danger" onClick={async () => {
              const { error } = await supabase.from('quests').delete().eq('id', removing.id)
              setRemoving(null)
              if (error) failure(error)
              else await load()
            }}>Delete</Button>
          </div>
        </Modal>
      )}
    </>
  )
}
