'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { PlacementProfile } from '@/components/student/MarksDialog'
import { useSession } from '@/components/portal/session-context'
import type { Application, Company } from '@/lib/placements'
import { createClient } from '@/lib/supabase/client'

export interface PlacementData {
  companies: Company[]
  applications: Map<string, Application>
  /** Only companies that are open have an entry; an empty list means "you can apply". */
  problems: Map<string, string[]>
  profile: PlacementProfile | null
}

/** Companies of the student's batch with their own applications. */
export function usePlacements(): { data: PlacementData | null; error: boolean; reload: () => Promise<void> } {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const [data, setData] = useState<PlacementData | null>(null)
  const [error, setError] = useState(false)

  const reload = useCallback(async () => {
    const [companies, applications, checks, profile] = await Promise.all([
      supabase.from('companies').select('*').eq('batch_id', session.batchId ?? '00000000-0000-0000-0000-000000000000').neq('status', 'draft'),
      supabase.from('drive_applications').select('company_id, status, round, applied_at, offer_pay').eq('user_id', session.id),
      supabase.rpc('my_drive_checks'),
      supabase.from('placement_profiles').select('grade, tenth, twelfth, degree, backlogs, phone, resume_url, verified_at').eq('user_id', session.id).maybeSingle(),
    ])
    setError(Boolean(companies.error || applications.error || checks.error || profile.error))
    setData({
      companies: (companies.data ?? []) as unknown as Company[],
      applications: new Map((applications.data ?? []).map((row) => [row.company_id, row as Application])),
      problems: new Map((checks.data ?? []).map((row) => [row.company_id, row.problems])),
      profile: profile.data,
    })
  }, [supabase, session.id, session.batchId])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void reload() }, [reload])
  return { data, error, reload }
}
