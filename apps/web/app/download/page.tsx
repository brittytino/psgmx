import type { Metadata } from 'next'
import { Download } from 'lucide-react'
import SitePage from '@/components/site/SitePage'
import { getSettings } from '@/lib/settings/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: 'Mobile app' }

export default async function DownloadPage() {
  const { branding, landing } = await getSettings()
  const { data: config } = await supabaseAdmin.from('app_config').select('latest_version, android_download_url, ios_download_url').limit(1).maybeSingle()
  const android = config?.android_download_url || landing.android_url
  const ios = config?.ios_download_url || landing.ios_url
  const link = 'inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-on-brand hover:bg-brand-strong'
  return (
    <SitePage>
      <div className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="text-3xl">{branding.app_name} on your phone</h1>
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <section className="rounded-2xl border border-border-light bg-white p-6">
            <h2 className="text-lg">Android</h2>
            {android
              ? <><p className="my-4 text-sm leading-6 text-text-muted">Download the app and open the file. Android may ask you to allow installs from your browser.{config?.android_download_url && ` Version ${config.latest_version}.`}</p><a href={android} className={link}><Download className="h-4 w-4" /> Download</a></>
              : <p className="mt-4 text-sm leading-6 text-text-muted">There is no app to download yet. Open this site in Chrome, then choose “Add to Home screen” in the menu.</p>}
          </section>
          <section className="rounded-2xl border border-border-light bg-white p-6">
            <h2 className="text-lg">iPhone and iPad</h2>
            {ios
              ? <><p className="my-4 text-sm leading-6 text-text-muted">Get the app on your iPhone or iPad.</p><a href={ios} className={link}><Download className="h-4 w-4" /> Get the app</a></>
              : <p className="mt-4 text-sm leading-6 text-text-muted">Open this site in Safari, tap the Share button, then “Add to Home Screen”.</p>}
          </section>
        </div>
      </div>
    </SitePage>
  )
}
