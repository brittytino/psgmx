'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

interface InstallPrompt extends Event { prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }> }

let installPrompt: InstallPrompt | null = null
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((listener) => listener())

/** Registers the service worker and keeps the browser's install offer for our own button. */
export function startApp() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installPrompt = event as InstallPrompt
    changed()
  })
  window.addEventListener('appinstalled', () => { installPrompt = null; changed() })
}

export type Platform = 'installed' | 'ready' | 'ios' | 'android' | 'desktop'

function platform(): Platform {
  if (window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone) return 'installed'
  if (installPrompt) return 'ready'
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios'
  return /Android/.test(navigator.userAgent) ? 'android' : 'desktop'
}

/** How this device can put the app on its home screen. Null until the page runs. */
export function useInstall(): { platform: Platform | null; install: () => Promise<void> } {
  const current = useSyncExternalStore<Platform | null>(
    (notify) => { listeners.add(notify); return () => listeners.delete(notify) },
    platform,
    () => null,
  )
  return {
    platform: current,
    install: async () => {
      const offer = installPrompt
      installPrompt = null
      await offer?.prompt()
      changed()
    },
  }
}

export type PushState = 'checking' | 'unsupported' | 'blocked' | 'off' | 'on'

const keyBytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0))

async function api(method: string, body?: unknown) {
  const response = await fetch('/api/push', { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).catch(() => null)
  const answer = await response?.json().catch(() => null)
  if (!response?.ok) throw new Error(answer?.error ?? 'The server could not be reached.')
  return answer
}

/** Notifications on this device. */
export function usePush() {
  const [state, setState] = useState<PushState>('checking')

  useEffect(() => {
    void (async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return setState('unsupported')
      if (Notification.permission === 'denied') return setState('blocked')
      const registration = await navigator.serviceWorker.getRegistration()
      setState(await registration?.pushManager.getSubscription() ? 'on' : 'off')
    })().catch(() => setState('unsupported'))
  }, [])

  const enable = useCallback(async () => {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') {
      if (permission === 'denied') setState('blocked')
      return
    }
    const { key } = await api('GET')
    const registration = await navigator.serviceWorker.ready
    // A subscription made with another server key cannot be used any more.
    await (await registration.pushManager.getSubscription())?.unsubscribe()
    const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) })
    await api('POST', subscription.toJSON())
    setState('on')
  }, [])

  const disable = useCallback(async () => {
    await forgetDevice()
    setState('off')
  }, [])

  return { state, enable, disable }
}

/** Also called at sign-out, so the next person on this phone gets no one else's messages. */
export async function forgetDevice() {
  const registration = await navigator.serviceWorker?.getRegistration().catch(() => undefined)
  const subscription = await registration?.pushManager?.getSubscription().catch(() => null)
  if (!subscription) return
  await api('DELETE', { endpoint: subscription.endpoint }).catch(() => undefined)
  await subscription.unsubscribe().catch(() => undefined)
}
