import type { MetadataRoute } from 'next'
import { getSettings } from '@/lib/settings/server'

export const dynamic = 'force-dynamic'

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { branding } = await getSettings()
  const icon = branding.logo_url || '/logo.png'
  return {
    name: branding.app_name,
    short_name: branding.short_name || branding.app_name,
    description: branding.tagline,
    start_url: '/login',
    display: 'standalone',
    background_color: '#FBF6EE',
    theme_color: branding.primary_color,
    icons: [{ src: icon, sizes: '512x512', type: 'image/png' }, { src: icon, sizes: '192x192', type: 'image/png' }],
  }
}
