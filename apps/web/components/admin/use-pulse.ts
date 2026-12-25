'use client'

import { useCallback, useEffect, useState } from 'react'
import type { BatchPulse } from '@/app/api/placement-rep/pulse/route'

/** Aggregated readiness of a batch. */
export function usePulse(batchId: string) {
  const [data, setData] = useState<BatchPulse | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setError('')
    const response = await fetch(`/api/placement-rep/pulse?batch_id=${batchId}`, { cache: 'no-store' }).catch(() => null)
    const answer = await response?.json().catch(() => null)
    if (response?.ok) setData(answer)
    else setError(answer?.error ?? 'The server could not be reached.')
  }, [batchId])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])
  return { data, error, reload: load }
}
