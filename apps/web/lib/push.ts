import * as webpush from 'web-push'
import { appUrl } from '@/lib/env'
import { decryptValue, encryptValue } from '@/lib/integrations/crypto'
import { shared } from '@/lib/shared'
import { supabaseAdmin } from '@/lib/supabase/admin'

const KEY = 'push_keys'

interface Keys { publicKey: string; privateKey: string }
const state = shared('push', { keys: null as Keys | null })

/**
 * The server's own key pair for Web Push. It is made on first use and stored
 * encrypted, so nobody has to set up anything.
 */
export async function pushKeys(): Promise<Keys> {
  if (state.keys) return state.keys
  const read = async () => {
    const { data, error } = await supabaseAdmin.from('org_secrets').select('ciphertext').eq('key', KEY).maybeSingle()
    if (error) throw new Error(error.message)
    const plain = data ? decryptValue(KEY, data.ciphertext) : null
    return { stored: Boolean(data), keys: plain ? JSON.parse(plain) as Keys : null }
  }
  const { stored, keys } = await read()
  if (!keys) {
    const row = { key: KEY, ciphertext: encryptValue(KEY, JSON.stringify(webpush.generateVAPIDKeys())) }
    // Unreadable means APP_ENCRYPTION_KEY changed; otherwise the first writer wins.
    const { error } = await supabaseAdmin.from('org_secrets').upsert(row, { onConflict: 'key', ignoreDuplicates: !stored })
    if (error) throw new Error(error.message)
  }
  state.keys = keys ?? (await read()).keys
  if (!state.keys) throw new Error('The notification keys could not be stored.')
  return state.keys
}

/** Browsers name the address we post to, so only real push services are accepted. */
const PUSH_HOSTS = /^(fcm\.googleapis\.com|(.+\.)?push\.services\.mozilla\.com|(.+\.)?push\.apple\.com|(.+\.)?notify\.windows\.com)$/

export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2000) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.port && !url.username && PUSH_HOSTS.test(url.hostname)
  } catch {
    return false
  }
}

export interface PushMessage { endpoint: string; p256dh: string; auth: string; title: string; body: string; path: string }

/** Sends each message once. Devices that no longer exist are forgotten. */
export async function sendPush(messages: PushMessage[]): Promise<{ sent: number; failed: number }> {
  if (!messages.length) return { sent: 0, failed: 0 }
  const keys = await pushKeys()
  const site = appUrl()
  const vapidDetails = { subject: site.startsWith('https://') ? site : 'mailto:admin@localhost.invalid', ...keys }
  let sent = 0
  const gone = new Set<string>()
  const queue = messages.filter((message) => isPushEndpoint(message.endpoint))
  await Promise.all(Array.from({ length: 20 }, async () => {
    for (let message = queue.pop(); message; message = queue.pop()) {
      try {
        await webpush.sendNotification(
          { endpoint: message.endpoint, keys: { p256dh: message.p256dh, auth: message.auth } },
          JSON.stringify({ title: message.title, body: message.body, path: message.path }),
          { vapidDetails, TTL: 12 * 3600, timeout: 10_000 },
        )
        sent += 1
      } catch (cause) {
        if ([404, 410].includes((cause as { statusCode?: number }).statusCode ?? 0)) gone.add(message.endpoint)
      }
    }
  }))
  if (gone.size) await supabaseAdmin.from('push_subscriptions').delete().in('endpoint', [...gone])
  return { sent, failed: messages.length - sent }
}
