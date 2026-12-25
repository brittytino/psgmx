'use client'

import React, { createContext, useContext } from 'react'
import { DEFAULT_SETTINGS, type OrgSettings } from '@/lib/settings/schema'

const SettingsContext = createContext<OrgSettings>(DEFAULT_SETTINGS)

export function SettingsProvider({ settings, children }: { settings: OrgSettings; children: React.ReactNode }) {
  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>
}

/** The installation's name, labels, feature switches and so on. */
export const useSettings = () => useContext(SettingsContext)
