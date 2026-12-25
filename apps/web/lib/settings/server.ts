import { supabaseAnonKey, supabaseServerUrl } from '@/lib/env'
import { DEFAULT_SETTINGS, withDefaults, type OrgSettings } from './schema'

const MAX_AGE_MS = 30_000

let cached: { settings: OrgSettings; at: number } | null = null
let pending: Promise<OrgSettings> | null = null

async function load(): Promise<OrgSettings> {
  const url = supabaseServerUrl()
  const key = supabaseAnonKey()
  if (!url || !key) return DEFAULT_SETTINGS
  const response = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/rpc/get_public_settings`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: '{}',
    cache: 'no-store',
    signal: AbortSignal.timeout(4000),
  })
  if (!response.ok) throw new Error(`get_public_settings answered ${response.status}`)
  return withDefaults(await response.json())
}

/**
 * The public settings, at most 30 seconds old. If the database cannot be
 * reached, the last known settings (or the defaults) keep the pages working.
 */
export async function getSettings(): Promise<OrgSettings> {
  if (cached && Date.now() - cached.at < MAX_AGE_MS) return cached.settings
  pending ??= load()
    .then((settings) => {
      cached = { settings, at: Date.now() }
      return settings
    })
    .catch((error) => {
      console.warn('[settings] using fallback:', error instanceof Error ? error.message : error)
      const settings = cached?.settings ?? DEFAULT_SETTINGS
      cached = { settings, at: Date.now() - MAX_AGE_MS + 5_000 } // try again in five seconds
      return settings
    })
    .finally(() => {
      pending = null
    })
  return pending
}

/** Call after saving, so the person who saved sees the change at once. */
export function clearSettingsCache() {
  cached = null
}
