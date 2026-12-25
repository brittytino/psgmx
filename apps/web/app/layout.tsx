import type { Metadata, Viewport } from 'next'
import { GeistSans } from 'geist/font/sans'
import AppStart from '@/components/app/AppStart'
import { SettingsProvider } from '@/components/providers/settings-provider'
import { UIProvider } from '@/components/providers/ui-provider'
import { appUrl, publicEnv } from '@/lib/env'
import { getSettings } from '@/lib/settings/server'
import { brandStyle } from '@/lib/settings/theme'
import './globals.css'

// Names, colours and backend addresses are read on every request, so one build
// serves any college and a changed setting shows up without a rebuild.
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const { branding, institution } = await getSettings()
  const description = branding.tagline
  return {
    metadataBase: new URL(appUrl()),
    title: { default: branding.app_name, template: `%s · ${branding.app_name}` },
    description,
    applicationName: branding.app_name,
    appleWebApp: { capable: true, title: branding.short_name || branding.app_name },
    icons: {
      icon: branding.favicon_url || branding.logo_url || '/logo.png',
      apple: branding.favicon_url || branding.logo_url || '/apple-touch-icon.png',
    },
    openGraph: { title: branding.app_name, description, siteName: institution.name, type: 'website' },
  }
}

export function generateViewport(): Viewport {
  return { themeColor: '#FBF6EE', width: 'device-width', initialScale: 1, viewportFit: 'cover' }
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const settings = await getSettings()
  // "<" is escaped so that no value can close the script element.
  const env = JSON.stringify(publicEnv()).replace(/</g, '\\u003c')
  return (
    <html lang="en" className={`font-sans ${GeistSans.variable}`} style={brandStyle(settings.branding.primary_color)}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `window.__APP_ENV__=${env}` }} />
      </head>
      <body className="bg-page-bg font-sans text-text-main antialiased">
        <SettingsProvider settings={settings}>
          <UIProvider>{children}</UIProvider>
          <AppStart />
        </SettingsProvider>
      </body>
    </html>
  )
}
