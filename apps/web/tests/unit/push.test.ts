import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: {} }))
const { isPushEndpoint } = await import('@/lib/push')

describe('push addresses', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://web.push.apple.com/abc',
    'https://db5p.notify.windows.com/w/?token=abc',
  ])('accepts %s', (url) => expect(isPushEndpoint(url)).toBe(true))

  it.each([
    'http://fcm.googleapis.com/abc',
    'https://fcm.googleapis.com:8443/abc',
    'https://fcm.googleapis.com.evil.example/abc',
    'https://evilpush.apple.com.example/abc',
    'https://user@fcm.googleapis.com/abc',
    'https://db:5432/',
    'https://169.254.169.254/latest',
    '',
    null,
  ])('refuses %s', (url) => expect(isPushEndpoint(url)).toBe(false))
})
