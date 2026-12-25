'use client'

import { createContext, useContext } from 'react'
import type { PortalSession } from '@/lib/session'

const SessionContext = createContext<PortalSession | null>(null)

export const SessionProvider = SessionContext.Provider

/** The signed-in person, inside any portal. */
export function useSession(): PortalSession {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession must be used inside a portal layout')
  return session
}
