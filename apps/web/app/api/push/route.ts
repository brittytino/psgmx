import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { isPushEndpoint, pushKeys } from '@/lib/push'
import { supabaseAdmin } from '@/lib/supabase/admin'

const unauthorized = () => NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })

/** The public key a browser needs to subscribe. */
export async function GET() {
  if (!await getSessionUser()) return unauthorized()
  try {
    return NextResponse.json({ key: (await pushKeys()).publicKey })
  } catch (cause) {
    console.error('[push]', (cause as Error).message)
    return NextResponse.json({ error: 'Notifications are not available on this server.' }, { status: 503 })
  }
}

/** Remembers this device for the signed-in person. */
export async function POST(request: NextRequest) {
  const user = await getSessionUser()
  if (!user) return unauthorized()
  const body = await request.json().catch(() => null)
  const { p256dh, auth } = body?.keys ?? {}
  const text = (value: unknown) => typeof value === 'string' && /^[\w-]{10,200}={0,2}$/.test(value)
  if (!isPushEndpoint(body?.endpoint) || !text(p256dh) || !text(auth)) {
    return NextResponse.json({ error: 'This browser’s notification service is not supported.' }, { status: 400 })
  }
  const { error } = await supabaseAdmin.from('push_subscriptions').upsert({ endpoint: body.endpoint, user_id: user.id, p256dh, auth })
  if (error) return NextResponse.json({ error: 'Notifications could not be switched on.' }, { status: 500 })
  return NextResponse.json({ success: true })
}

export async function DELETE(request: NextRequest) {
  const user = await getSessionUser()
  if (!user) return unauthorized()
  const body = await request.json().catch(() => null)
  if (typeof body?.endpoint !== 'string') return NextResponse.json({ error: 'Name the device.' }, { status: 400 })
  await supabaseAdmin.from('push_subscriptions').delete().eq('endpoint', body.endpoint).eq('user_id', user.id)
  return NextResponse.json({ success: true })
}
