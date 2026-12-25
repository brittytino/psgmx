'use client'

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Layers, UsersRound } from 'lucide-react'
import { useSession } from '@/components/portal/session-context'
import { createClient } from '@/lib/supabase/client'

export interface Batch {
  id: string
  batch_code: string
  status: string
  start_year: number
  end_year: number
}

interface ActiveBatch {
  /** Null while loading, or when there is no batch yet. */
  batch: Batch | null
  batches: Batch[]
  loading: boolean
  /** Whether this person may see every batch. */
  everything: boolean
  select: (id: string) => void
  reload: () => Promise<void>
}

const STORAGE_KEY = 'admin_batch'
const BatchContext = createContext<ActiveBatch | null>(null)

/** Admins look after one batch at a time; the choice applies to every admin page. `all` is for faculty, who see every batch. */
export function BatchProvider({ children, all = false }: { children: React.ReactNode; all?: boolean }) {
  const session = useSession()
  const everything = all || session.allBatches
  const supabase = useMemo(() => createClient(), [])
  const [batches, setBatches] = useState<Batch[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    const { data } = await supabase
      .from('batches')
      .select('id, batch_code, status, start_year, end_year')
      .order('start_year', { ascending: false })
    const mine = (data ?? []).filter((batch) => everything || batch.id === session.batchId)
    setBatches(mine)
    setSelected((current) => {
      const wanted = [current, localStorage.getItem(STORAGE_KEY), session.batchId]
        .find((id) => id && mine.some((batch) => batch.id === id))
      return wanted ?? (mine.find((batch) => batch.status === 'active_senior') ?? mine.find((batch) => batch.status !== 'graduated') ?? mine[0])?.id ?? null
    })
    setLoading(false)
  }, [supabase, everything, session.batchId])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void reload() }, [reload])

  const value = useMemo<ActiveBatch>(() => ({
    batch: batches.find((batch) => batch.id === selected) ?? null,
    batches,
    loading,
    everything,
    select: (id) => {
      localStorage.setItem(STORAGE_KEY, id)
      setSelected(id)
    },
    reload,
  }), [batches, selected, loading, everything, reload])

  return <BatchContext.Provider value={value}>{children}</BatchContext.Provider>
}

export function useActiveBatch(): ActiveBatch {
  const context = useContext(BatchContext)
  if (!context) throw new Error('useActiveBatch must be used inside the admin console')
  return context
}

export function BatchSelect() {
  const { batch, batches, select } = useActiveBatch()
  if (!batches.length) return null
  return (
    <label className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-border-light bg-white pl-3 pr-2 text-[13px] font-bold">
      <Layers className="h-4 w-4 text-brand" aria-hidden="true" />
      <span className="sr-only">Batch</span>
      <select value={batch?.id ?? ''} onChange={(event) => select(event.target.value)} className="h-full max-w-32 cursor-pointer bg-transparent pr-1 outline-none">
        {batches.map((entry) => (
          <option key={entry.id} value={entry.id}>{entry.batch_code}{entry.status === 'graduated' ? ' (graduated)' : ''}</option>
        ))}
      </select>
    </label>
  )
}

/** For pages that show one batch. Remounts its content when another batch is chosen. */
export function WithBatch({ children }: { children: (batch: Batch) => React.ReactNode }) {
  const { batch, loading, everything: seesAll } = useActiveBatch()
  const { isSuperadmin } = useSession()
  if (loading) {
    return <div className="space-y-4" aria-busy="true">{[0, 1, 2].map((row) => <div key={row} className="h-28 animate-pulse rounded-2xl border border-border-light bg-white" />)}</div>
  }
  if (!batch) {
    return (
      <div className="rounded-3xl border border-dashed border-border-light bg-white p-10 text-center">
        <UsersRound className="mx-auto h-10 w-10 text-brand" />
        <h1 className="mt-4 text-lg">{isSuperadmin ? 'Create your first batch' : seesAll ? 'There is no batch yet' : 'You are not assigned to a batch yet'}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-text-muted">
          {isSuperadmin ? 'Members, sessions, tasks and squads belong to a batch.' : seesAll ? 'The placement representative creates the first one.' : 'Ask your placement representative to add you to a batch.'}
        </p>
        {isSuperadmin && <Link href="/admin/batches" className="mt-5 inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-bold text-on-brand">Go to batches</Link>}
      </div>
    )
  }
  return <React.Fragment key={batch.id}>{children(batch)}</React.Fragment>
}
