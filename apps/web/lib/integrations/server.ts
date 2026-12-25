import { supabaseAdmin } from '@/lib/supabase/admin'
import { shared } from '@/lib/shared'
import { canStoreSecrets, decryptValue, encryptValue } from './crypto'
import { INTEGRATION_FIELDS } from './fields'

const MAX_AGE_MS = 30_000

export type IntegrationValues = Record<string, string>

const state = shared('integrations', { cached: null as { values: IntegrationValues; unreadable: string[]; at: number } | null })

async function savedValues() {
  if (state.cached && Date.now() - state.cached.at < MAX_AGE_MS) return state.cached
  const values: IntegrationValues = {}
  const unreadable: string[] = []
  if (canStoreSecrets()) {
    const { data, error } = await supabaseAdmin.from('org_secrets').select('key, ciphertext')
    if (error) {
      console.warn('[integrations] using the environment only:', error.message)
      return state.cached ?? { values, unreadable, at: 0 }
    }
    for (const row of data) {
      const value = decryptValue(row.key, row.ciphertext)
      if (value === null) unreadable.push(row.key)
      else values[row.key] = value
    }
  }
  state.cached = { values, unreadable, at: Date.now() }
  return state.cached
}

// Names used before these settings had an admin page.
const OLD_ENV_NAMES: Record<string, string> = {
  ai_api_key: 'OPENROUTER_API_KEY',
  stt_api_key: 'HUGGINGFACE_API_KEY',
}

function fromEnv(key: string): string {
  const old = OLD_ENV_NAMES[key]
  return process.env[key.toUpperCase()]?.trim() || (old ? process.env[old]?.trim() : '') || ''
}

/** Saved values over environment variables; unset fields are empty strings. */
export async function getIntegrations(): Promise<IntegrationValues> {
  const { values } = await savedValues()
  return Object.fromEntries(INTEGRATION_FIELDS.map(({ key }) => [key, values[key] || fromEnv(key)]))
}

export interface FieldStatus {
  source: 'saved' | 'environment' | 'unset' | 'unreadable'
  /** Present for fields that are not secret. */
  value?: string
}

/** What the admin page may see: where each value comes from, but no secrets. */
export async function describeIntegrations(): Promise<Record<string, FieldStatus>> {
  const { values, unreadable } = await savedValues()
  return Object.fromEntries(INTEGRATION_FIELDS.map((field): [string, FieldStatus] => {
    const saved = values[field.key]
    const env = fromEnv(field.key)
    const source = saved ? 'saved' : unreadable.includes(field.key) ? 'unreadable' : env ? 'environment' : 'unset'
    return [field.key, field.secret ? { source } : { source, value: saved || env }]
  }))
}

/** An empty string removes the saved value, so the environment applies again. */
export async function saveIntegrations(changes: IntegrationValues, actorId: string | null) {
  const known = new Set(INTEGRATION_FIELDS.map((field) => field.key))
  const entries = Object.entries(changes).filter(([key]) => known.has(key))
  const remove = entries.filter(([, value]) => value === '').map(([key]) => key)
  const store = entries.filter(([, value]) => value !== '').map(([key, value]) => ({
    key,
    ciphertext: encryptValue(key, value),
    updated_at: new Date().toISOString(),
    updated_by: actorId,
  }))
  if (store.length) {
    const { error } = await supabaseAdmin.from('org_secrets').upsert(store)
    if (error) throw new Error(error.message)
  }
  if (remove.length) {
    const { error } = await supabaseAdmin.from('org_secrets').delete().in('key', remove)
    if (error) throw new Error(error.message)
  }
  state.cached = null
  await supabaseAdmin.from('audit_logs').insert({
    actor_id: actorId,
    action: 'INTEGRATIONS_UPDATED',
    entity_type: 'org_secrets',
    metadata: { fields: entries.map(([key]) => key) },
  })
}
