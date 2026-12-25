'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import type { Batch } from '@/components/admin/active-batch'
import { Badge, Button, Card, EmptyState, Loading, Notice, Tabs, useNotice } from '@/components/kit'
import { useSettings } from '@/components/providers/settings-provider'
import { createClient } from '@/lib/supabase/client'

interface Entry { user_id: string; name: string; reg_no: string; grade: number | null; tenth: number | null; twelfth: number | null; degree: number | null; backlogs: number | null; verified_at: string | null }

/** Compare what students entered with their mark sheets. */
export function MarksCheck({ batch }: { batch: Batch }) {
  const supabase = useMemo(() => createClient(), [])
  const { placements } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [tab, setTab] = useState<'waiting' | 'checked'>('waiting')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('placement_profiles')
      .select('user_id, grade, tenth, twelfth, degree, backlogs, verified_at, users!placement_profiles_user_id_fkey!inner(name, reg_no, batch_id)').eq('users.batch_id', batch.id).limit(2000)
    if (error) failure('The marks could not be loaded. Check your connection and refresh.')
    setEntries((data ?? []).map(({ users, ...row }) => ({ ...row, name: users.name, reg_no: users.reg_no })).sort((a, b) => a.reg_no.localeCompare(b.reg_no)))
  }, [supabase, batch.id, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function mark(ids: string[], checked: boolean) {
    setBusy(ids.length === 1 ? ids[0] : 'all')
    const { data: count, error } = await supabase.rpc('check_marks', { p_user_ids: ids, p_checked: checked })
    if (error) failure('That did not work. Check your connection and try again.')
    else success(`${count} ${count === 1 ? 'student' : 'students'} ${checked ? 'checked' : 'put back'}.`)
    await load()
    setBusy('')
  }

  if (!entries) return <Loading />
  const lists = { waiting: entries.filter((entry) => !entry.verified_at), checked: entries.filter((entry) => entry.verified_at) }
  return (
    <>
      <Notice notice={notice} onClose={clear} />
      <Card title="Marks" description={placements.checked_marks_only ? 'Students can apply once you have checked their marks.' : 'Students can apply before you check. You can change that under Settings, Companies and offers.'} actions={tab === 'waiting' && lists.waiting.length > 1 && <Button variant="secondary" busy={busy === 'all'} onClick={() => void mark(lists.waiting.map((entry) => entry.user_id), true)}>All {lists.waiting.length} are right</Button>}>
        <Tabs value={tab} onChange={setTab} tabs={[{ id: 'waiting', label: 'To check', count: lists.waiting.length }, { id: 'checked', label: 'Checked', count: lists.checked.length }]} />
        {!lists[tab].length ? <div className="mt-4"><EmptyState title={tab === 'waiting' ? 'Nothing to check' : 'Nothing checked yet'} pose="checklist">{tab === 'waiting' && 'New and changed marks appear here.'}</EmptyState></div> : (
          <ul className="mt-2 divide-y divide-border-light">
            {lists[tab].map((entry) => (
              <li key={entry.user_id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-bold text-text-main">{entry.name} <span className="font-normal text-text-muted">{entry.reg_no}</span></p>
                  <div className="mt-2 flex flex-wrap gap-1.5">{([[placements.grade_label, entry.grade], ['Backlogs', entry.backlogs], ['10th', entry.tenth], ['12th', entry.twelfth], ['Bachelor’s', entry.degree]] as const).map(([label, value]) => value !== null && <Badge key={label}>{label} {Number(value)}</Badge>)}</div>
                </div>
                <Button variant="secondary" busy={busy === entry.user_id} onClick={() => void mark([entry.user_id], tab === 'waiting')}>{tab === 'waiting' ? <><Check className="h-4 w-4" aria-hidden="true" />Right</> : 'Check again'}</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}
