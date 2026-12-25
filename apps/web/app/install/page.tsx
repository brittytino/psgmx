import type { Metadata } from 'next'
import InstallCard from '@/components/app/InstallCard'
import { Mascot } from '@/components/kit'
import SitePage from '@/components/site/SitePage'
import { getSettings } from '@/lib/settings/server'

export const metadata: Metadata = { title: 'Get the app' }

export default async function InstallPage() {
  const { branding } = await getSettings()
  return (
    <SitePage>
      <div className="mx-auto grid max-w-4xl items-center gap-8 px-5 py-8 sm:grid-cols-[1fr_auto] sm:py-16">
        <div>
          <h1 className="text-4xl sm:text-5xl">{branding.app_name} on your home screen</h1>
          <p className="mb-8 mt-4 max-w-lg text-lg leading-8 text-text-muted">One app for your phone and laptop. It needs no app store, takes almost no space and is always up to date.</p>
          <InstallCard />
        </div>
        <Mascot pose="wave" size={260} className="mx-auto" />
      </div>
    </SitePage>
  )
}
