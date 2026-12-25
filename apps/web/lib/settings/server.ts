import { supabaseAnonKey, supabaseServerUrl } from '@/lib/env'
import { shared } from '@/lib/shared'
import { DEFAULT_SETTINGS, withDefaults, type OrgSettings } from './schema'

const MAX_AGE_MS = 30_000

const state = shared('settings', {
  cached: null as { settings: OrgSettings; at: number } | null,
  pending: null as Promise<OrgSettings> | null,
  version: 0,
})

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
  if (state.cached && Date.now() - state.cached.at < MAX_AGE_MS) return state.cached.settings
  if (state.pending) return state.pending
  const version = state.version
  // An answer that was requested before a change was saved must not be kept.
  const keep = (settings: OrgSettings, at: number) => {
    if (version === state.version) Object.assign(state, { cached: { settings, at }, pending: null })
    return settings
  }
  state.pending = load().then(
    (settings) => keep(settings, Date.now()),
    (error) => {
      console.warn('[settings] using fallback:', error instanceof Error ? error.message : error)
      return keep(state.cached?.settings ?? DEFAULT_SETTINGS, Date.now() - MAX_AGE_MS + 5_000) // try again in five seconds
    },
  )
  return state.pending
}

/** Call after saving, so everyone sees the change at once. */
export function clearSettingsCache() {
  Object.assign(state, { cached: null, pending: null, version: state.version + 1 })
}
