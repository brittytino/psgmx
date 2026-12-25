import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import SitePage from '@/components/site/SitePage'
import { getSettings } from '@/lib/settings/server'
import type { Feature } from '@/lib/settings/schema'
import { supabaseAdmin } from '@/lib/supabase/admin'

const HIGHLIGHTS: Array<[Feature, string, string]> = [
  ['daily_five', 'Daily Five', 'Five questions a day, matched to your level, keep the basics fresh.'],
  ['codebox', 'CodeBox', 'Solve coding problems in the browser and have them checked against real tests.'],
  ['mock_exams', 'Mock exams', 'Practise timed papers and see which topics need work.'],
  ['ai_senior', 'AI Senior', 'Ask about preparation and get answers based on what your seniors wrote.'],
  ['interview_patterns', 'Interview patterns', 'Read what earlier batches were asked, round by round.'],
  ['communication', 'Communication practice', 'Record spoken answers and work on how you come across.'],
  ['squads', 'Squads', 'Prepare in a small group with a leader and a mentor.'],
  ['lineage', 'Lineage mentors', 'Meet the seniors and alumni who held your number before you.'],
]

export default async function HomePage() {
  const { data: ready } = await supabaseAdmin.rpc('superadmin_exists')
  if (ready === false) redirect('/setup')
  const { landing, branding, institution, features } = await getSettings()
  if (!landing.enabled) redirect('/login')
  const highlights = HIGHLIGHTS.filter(([feature]) => features[feature]).slice(0, 6)

  return (
    <SitePage>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-2 lg:py-16">
        <div>
          <p className="text-sm font-bold text-brand">{landing.badge || institution.name}</p>
          <h1 className="mt-3 text-4xl leading-[1.08] sm:text-6xl">{landing.headline || branding.tagline}</h1>
          {landing.subheadline && <p className="mt-5 max-w-xl text-lg leading-8 text-text-muted">{landing.subheadline}</p>}
          <Link href="/login" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3.5 font-bold text-on-brand hover:bg-brand-strong">{landing.cta_label || 'Sign in'} <ArrowRight className="h-4 w-4" /></Link>
        </div>
        { }
        <img src="/hero.webp" alt="" width={1200} height={800} className="w-full rounded-3xl" />
      </section>
      {highlights.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pb-20 pt-6">
          <h2 className="text-2xl">What you can do here</h2>
          <div className="mt-6 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {highlights.map(([feature, title, text]) => <div key={feature} className="border-t-2 border-brand pt-4"><h3 className="text-base">{title}</h3><p className="mt-1.5 text-sm leading-6 text-text-muted">{text}</p></div>)}
          </div>
        </section>
      )}
    </SitePage>
  )
}
