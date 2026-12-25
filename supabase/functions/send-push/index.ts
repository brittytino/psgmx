// Sends a phone notification (Firebase Cloud Messaging) for a row that already
// exists in `notifications`. The mobile app calls it right after publishing a
// priority announcement.
//
// The caller only names the row. Text and recipients come from the database, and
// only the person who created the notification, or the server, may send it. Each
// notification is sent once.
//
// Secret: FCM_SERVICE_ACCOUNT_JSON, the key file of a Firebase service account
// that may use the Firebase Cloud Messaging API. Without it the function answers
// 501 and people still see the notification inside the app.

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

interface Notification {
  id: string
  title: string
  message: string
  notification_type: string
  target_audience: string
  target_user_id: string | null
  batch_id: string | null
  created_by: string | null
  is_active: boolean
  valid_until: string | null
}

interface ServiceAccount {
  client_email: string
  private_key: string
  project_id: string
}

const PAGE = 500
const PARALLEL = 20

const json = (body: unknown, status = 200) => Response.json(body, { status })

function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  let difference = x.length ^ y.length
  for (let i = 0; i < x.length; i++) difference |= x[i] ^ (y[i] ?? 0)
  return difference === 0
}

function base64Url(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function fcmAccessToken(account: ServiceAccount): Promise<string> {
  const der = atob(account.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''))
  const key = await crypto.subtle.importKey(
    'pkcs8',
    Uint8Array.from(der, (c) => c.charCodeAt(0)),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const now = Math.floor(Date.now() / 1000)
  const unsigned = `${base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64Url(JSON.stringify({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }))}`
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${base64Url(new Uint8Array(signature))}`,
    }),
  })
  if (!response.ok) throw new Error(`Google sign-in answered ${response.status}`)
  return (await response.json()).access_token
}

// The same audience rules as the notifications_read policy, so that nobody gets
// a push for something they cannot open.
async function deviceTokens(db: SupabaseClient, notification: Notification): Promise<string[] | null> {
  const tokens: string[] = []
  for (let from = 0; ; from += PAGE) {
    let query = db.from('device_tokens').select('token, users!inner(id)').order('id').range(from, from + PAGE - 1)

    if (notification.target_user_id) {
      query = query.eq('user_id', notification.target_user_id)
    } else {
      switch (notification.target_audience) {
        case 'all': break
        case 'students': query = query.eq('users.role_label', 'Student'); break
        case 'team_leaders': query = query.eq('users.roles->>isTeamLeader', 'true'); break
        case 'coordinators': query = query.eq('users.roles->>isCoordinator', 'true'); break
        case 'placement_reps': query = query.eq('users.roles->>isPlacementRep', 'true'); break
        default: return []
      }
      if (notification.batch_id) query = query.eq('users.batch_id', notification.batch_id)
    }
    if (notification.notification_type === 'announcement') query = query.eq('users.announcements_enabled', true)

    const { data, error } = await query
    if (error) {
      console.error(JSON.stringify({ event: 'device_tokens_failed', message: error.message }))
      return null
    }
    tokens.push(...data.map((row) => row.token as string))
    if (data.length < PAGE) return tokens
  }
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const db = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey, { auth: { persistSession: false } })

  const bearer = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
  if (!bearer) return json({ error: 'Unauthorized' }, 401)
  const fromServer = sameSecret(bearer, serviceKey)
  let caller: string | null = null
  if (!fromServer) {
    const { data: { user } } = await db.auth.getUser(bearer)
    if (!user) return json({ error: 'Unauthorized' }, 401)
    // One person can have several sign-in addresses, all linked to one profile.
    const { data: identity } = await db.from('user_auth_identities').select('user_id').eq('auth_user_id', user.id).maybeSingle()
    caller = identity?.user_id ?? user.id
  }

  const body = await request.json().catch(() => null)
  const id = body?.notification_id
  if (typeof id !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return json({ error: 'notification_id must be a notification id' }, 400)
  }

  const { data: notification, error } = await db
    .from('notifications')
    .select('id, title, message, notification_type, target_audience, target_user_id, batch_id, created_by, is_active, valid_until')
    .eq('id', id)
    .maybeSingle<Notification>()
  if (error) return json({ error: 'The notification could not be loaded' }, 500)
  if (!notification || (!fromServer && notification.created_by !== caller)) {
    return json({ error: 'Notification not found' }, 404)
  }
  if (!notification.is_active || (notification.valid_until && new Date(notification.valid_until) < new Date())) {
    return json({ error: 'This notification is no longer active' }, 409)
  }

  const accountJson = Deno.env.get('FCM_SERVICE_ACCOUNT_JSON')
  if (!accountJson) return json({ error: 'Push notifications are not configured' }, 501)

  const { count } = await db
    .from('audit_logs')
    .select('id', { count: 'exact', head: true })
    .eq('action', 'PUSH_SENT')
    .eq('entity_id', notification.id)
  if (count) return json({ success: true, sent: 0, reason: 'Already sent' })

  const tokens = await deviceTokens(db, notification)
  if (!tokens) return json({ error: 'The recipients could not be loaded' }, 500)
  if (tokens.length === 0) return json({ success: true, sent: 0, reason: 'No registered devices' })

  let account: ServiceAccount
  let accessToken: string
  try {
    account = JSON.parse(accountJson)
    accessToken = await fcmAccessToken(account)
  } catch (cause) {
    console.error(JSON.stringify({ event: 'fcm_sign_in_failed', message: cause instanceof Error ? cause.message : 'unknown' }))
    return json({ error: 'Could not sign in to Firebase' }, 502)
  }

  await db.from('audit_logs').insert({
    actor_id: caller,
    action: 'PUSH_SENT',
    entity_type: 'notifications',
    entity_id: notification.id,
    batch_id: notification.batch_id,
    metadata: { devices: tokens.length },
  })

  let sent = 0
  const expired: string[] = []
  const send = async (token: string) => {
    try {
      const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: {
            token,
            notification: { title: notification.title, body: notification.message },
            data: { notification_id: notification.id, notification_type: notification.notification_type },
          },
        }),
      })
      await response.body?.cancel()
      if (response.ok) sent++
      else if (response.status === 404) expired.push(token) // the app was uninstalled
    } catch {
      // Counted as failed below.
    }
  }
  for (let i = 0; i < tokens.length; i += PARALLEL) {
    await Promise.all(tokens.slice(i, i + PARALLEL).map(send))
  }
  for (let i = 0; i < expired.length; i += PARALLEL) {
    await db.from('device_tokens').delete().in('token', expired.slice(i, i + PARALLEL))
  }

  return json({ success: true, sent, failed: tokens.length - sent, total: tokens.length })
})
