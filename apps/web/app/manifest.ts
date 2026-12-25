import type { MetadataRoute } from 'next'
import { getSettings } from '@/lib/settings/server'

export const dynamic = 'force-dynamic'

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { branding, features } = await getSettings()
  const own = branding.logo_url
  return {
    id: '/app',
    name: branding.app_name,
    short_name: branding.short_name || branding.app_name,
    description: branding.tagline,
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    background_color: '#FBF6EE',
    theme_color: '#FBF6EE',
    icons: own
      ? [{ src: own, sizes: 'any' }]
      : [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
    shortcuts: features.daily_five ? [{ name: 'Daily Five', url: '/student/train' }] : [],
  }
}
