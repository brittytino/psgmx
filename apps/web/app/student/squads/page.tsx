'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Flame } from 'lucide-react'
import Avatar from '@/components/basic/Avatar'
import { Badge, Button, Card, EmptyState, Loading, Notice, PageHeader, useNotice } from '@/components/kit'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import { formatDateTime } from '@/lib/dates'
import { createClient } from '@/lib/supabase/client'

interface Squad {
  team_name: string | null
  team_code: string
  objective: string
  members: Array<{ id: string; name: string; reg_no: string; is_team_leader: boolean; current_streak: number; verified_quest_count: number }>
  feed: Array<{ member_name: string; quest_title: string; completed_at: string }>
}

export default function SquadPage() {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { labels, features } = useSettings()
  const { notice, failure, clear } = useNotice()
  const [squad, setSquad] = useState<Squad | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  const load = useCallback(async () => {
    // Members cannot read each other's rows; this function returns what a squad may share.
    const { data, error } = await supabase.rpc('get_my_squad')
    if (error) failure('Your squad could not be loaded. Check your connection and try again.')
    setSquad(data as unknown as Squad | null)
    setState(error ? 'failed' : 'ready')
  }, [supabase, failure])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  if (state === 'loading') return <Loading />
  if (!squad?.members.length) {
    return (
      <>
        <PageHeader title="My squad" description="A small group that practises together." />
        <Notice notice={notice} onClose={clear} />
        {state === 'failed'
          ? <Button variant="secondary" onClick={() => { clear(); void load() }}>Try again</Button>
          : <EmptyState title="You are not in a squad yet" pose="wave">Your placement team makes the squads. Yours will appear here.</EmptyState>}
      </>
    )
  }

  const solved = squad.members.reduce((sum, member) => sum + member.verified_quest_count, 0)
  return (
    <>
      <PageHeader title={squad.team_name || `Squad ${squad.team_code}`} pose="wave" description="Help each other and keep going together." />
      <Card title="Your goal">
        <p className="text-lg font-semibold leading-7 text-text-main">{squad.objective}</p>
        {features.codebox && solved > 0 && <p className="mt-2 text-[15px] text-text-muted">Together you have solved {solved} CodeBox {solved === 1 ? 'problem' : 'problems'} so far.</p>}
      </Card>
      <Card title="Members">
        <ul className="divide-y divide-border-light">
          {squad.members.map((member) => (
            <li key={member.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <Avatar name={member.name} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-text-main">{member.name}{member.id === session.id && ' (you)'}</p>
                <p className="truncate text-sm text-text-muted">{features.codebox && member.verified_quest_count > 0 ? `${member.verified_quest_count} solved` : member.reg_no}</p>
              </div>
              {member.is_team_leader && <Badge tone="brand">{labels.team_leader}</Badge>}
              {features.daily_five && member.current_streak > 0 && <Badge tone="warn"><Flame className="h-3.5 w-3.5" aria-hidden="true" />{member.current_streak}<span className="sr-only"> days in a row</span></Badge>}
            </li>
          ))}
        </ul>
      </Card>
      {squad.feed.length > 0 && (
        <Card title="Solved this week">
          <ul className="space-y-3">
            {squad.feed.map((entry, index) => <li key={index}><p className="text-[15px] text-text-main"><span className="font-semibold">{entry.member_name}</span> solved {entry.quest_title}</p><p className="text-sm text-text-muted">{formatDateTime(entry.completed_at)}</p></li>)}
          </ul>
        </Card>
      )}
    </>
  )
}
