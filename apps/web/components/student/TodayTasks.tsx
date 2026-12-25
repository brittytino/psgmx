'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Check, ExternalLink } from 'lucide-react'
import { Button } from '@/components/admin/ui'
import { useSession } from '@/components/portal/session-context'
import { useUI } from '@/components/providers/ui-provider'
import { localDay } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Task { id: string; topic_type: string; title: string; subject: string | null; reference_link: string | null }

/** Today's tasks of the student's batch. They are ticked off together, once a day. */
export function TodayTasks() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { showToast } = useUI()
  const [today] = useState(() => localDay())
  const [tasks, setTasks] = useState<Task[]>([])
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!session.batchId) return
    void Promise.all([
      supabase.from('daily_tasks').select('id, topic_type, title, subject, reference_link').eq('batch_id', session.batchId).eq('date', today).order('topic_type', { ascending: false }),
      supabase.from('task_completions').select('completed').eq('user_id', session.id).eq('task_date', today).maybeSingle(),
    ]).then(([list, completion]) => {
      setTasks(list.data ?? [])
      setDone(completion.data?.completed ?? false)
    })
  }, [supabase, session.id, session.batchId, today])

  async function toggle() {
    setBusy(true)
    const { error } = await supabase.from('task_completions').upsert(
      { user_id: session.id, task_date: today, completed: !done, completed_at: done ? null : new Date().toISOString() },
      { onConflict: 'user_id,task_date' },
    )
    setBusy(false)
    if (error) showToast('This could not be saved. Please try again.', 'error')
    else setDone(!done)
  }

  if (!tasks.length) return null
  return (
    <section className="rounded-2xl border border-border-light bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">Today’s tasks</h2>
        <Button variant={done ? 'secondary' : 'primary'} busy={busy} onClick={() => void toggle()}><Check className="h-4 w-4" /> {done ? 'Done today' : 'Mark as done'}</Button>
      </div>
      <ul className="mt-4 divide-y divide-border-light">
        {tasks.map((task) => (
          <li key={task.id} className="flex items-center justify-between gap-4 py-3 last:pb-0">
            <div className="min-w-0"><p className="text-[13px] font-semibold text-text-muted">{task.topic_type === 'leetcode' ? 'Coding' : task.subject || 'Core subject'}</p><p className={`font-bold ${done ? 'text-text-muted line-through' : ''}`}>{task.title}</p></div>
            {task.reference_link && <a href={task.reference_link} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-brand hover:underline">Open <ExternalLink className="h-3.5 w-3.5" /></a>}
          </li>
        ))}
      </ul>
    </section>
  )
}
