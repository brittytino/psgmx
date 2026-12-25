'use client'

import { useMemo, useState } from 'react'
import { Check, ExternalLink } from 'lucide-react'
import { Badge, Button, Card } from '@/components/kit'
import { useSession } from '@/components/portal/session-context'
import { useUI } from '@/components/providers/ui-provider'
import { localDay } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

export interface Task { id: string; topic_type: string; title: string; subject: string | null; reference_link: string | null }

/** Today's tasks of the student's batch. They are ticked off together, once a day. */
export function TodayTasks({ tasks, done, onChange }: { tasks: Task[]; done: boolean; onChange: (done: boolean) => void }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { showToast } = useUI()
  const [busy, setBusy] = useState(false)

  async function toggle() {
    setBusy(true)
    const { error } = await supabase.from('task_completions').upsert(
      { user_id: session.id, task_date: localDay(), completed: !done, completed_at: done ? null : new Date().toISOString() },
      { onConflict: 'user_id,task_date' },
    )
    setBusy(false)
    if (error) showToast('This could not be saved. Please try again.', 'error')
    else onChange(!done)
  }

  return (
    <Card title="Today’s tasks" actions={done ? <Badge tone="good"><Check className="h-3.5 w-3.5" aria-hidden="true" />Done</Badge> : undefined}>
      <ul className="divide-y divide-border-light">
        {tasks.map((task) => (
          <li key={task.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
            <div className="min-w-0"><p className="break-words font-semibold text-text-main">{task.title}</p><p className="text-sm text-text-muted">{task.topic_type === 'leetcode' ? 'Coding' : task.subject || 'Core subject'}</p></div>
            {task.reference_link && <a href={task.reference_link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 px-2 text-sm font-bold text-brand-800 hover:underline">Open <ExternalLink className="h-4 w-4" aria-hidden="true" /></a>}
          </li>
        ))}
      </ul>
      <Button variant={done ? 'secondary' : 'primary'} busy={busy} onClick={() => void toggle()} className="mt-3 w-full sm:w-auto">{done ? 'Not done after all' : 'I finished these'}</Button>
    </Card>
  )
}
