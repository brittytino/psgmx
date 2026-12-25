import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, BrainCircuit, Building2, ClipboardList, Code2, Flame, GraduationCap, Mic, Smartphone, Users, type LucideIcon } from 'lucide-react'
import { Hills, Mascot } from '@/components/kit'
import { buttonClass } from '@/components/styles'
import SitePage from '@/components/site/SitePage'
import { getSettings } from '@/lib/settings/server'
import type { Feature } from '@/lib/settings/schema'
import { supabaseAdmin } from '@/lib/supabase/admin'

const HIGHLIGHTS: Array<[Feature, string, string, LucideIcon]> = [
  ['daily_five', 'Daily Five', 'Five questions a day, matched to your level, keep the basics fresh.', Flame],
  ['codebox', 'CodeBox', 'Solve coding problems in the browser and have them checked against real tests.', Code2],
  ['mock_exams', 'Mock exams', 'Practise timed papers and see which topics need work.', ClipboardList],
  ['ai_senior', 'AI Senior', 'Ask about preparation and get answers based on what your seniors wrote.', BrainCircuit],
  ['interview_patterns', 'Interview patterns', 'Read what earlier batches were asked, round by round.', Building2],
  ['communication', 'Speaking practice', 'Record spoken answers and work on how you come across.', Mic],
  ['squads', 'Squads', 'Prepare in a small group with a leader and a mentor.', Users],
  ['lineage', 'My mentor', 'Meet the seniors and alumni who held your number before you.', GraduationCap],
]

export default async function HomePage() {
  const { data: ready } = await supabaseAdmin.rpc('superadmin_exists')
  if (ready === false) redirect('/setup')
  const { landing, branding, institution, features } = await getSettings()
  if (!landing.enabled) redirect('/login')
  const highlights = HIGHLIGHTS.filter(([feature]) => features[feature]).slice(0, 6)

  return (
    <SitePage>
      <section className="relative isolate overflow-hidden">
        <Hills className="absolute inset-x-0 bottom-0 -z-10 h-56 w-full sm:h-96" />
        <div className="mx-auto grid max-w-6xl items-end gap-6 px-5 pt-8 lg:grid-cols-[1.15fr_1fr] lg:pt-16">
          <div className="pb-4 lg:pb-32">
            <p className="font-semibold text-brand-800">{landing.badge || institution.name}</p>
            <h1 className="mt-3 text-5xl leading-[1.02] sm:text-7xl">{landing.headline || branding.tagline}</h1>
            {landing.subheadline && <p className="mt-5 max-w-lg text-lg leading-8 text-text-muted">{landing.subheadline}</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className={`${buttonClass()} !h-14 !px-7 !text-base`}>{landing.cta_label || 'Sign in'} <ArrowRight className="h-5 w-5" /></Link>
              <Link href="/install" className={`${buttonClass('secondary')} !h-14 !px-7 !text-base`}><Smartphone className="h-5 w-5" /> Get the app</Link>
            </div>
          </div>
          <Mascot pose="work" size={440} className="mx-auto h-auto max-w-[78vw] pb-8" />
        </div>
      </section>
      {highlights.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-3xl sm:text-4xl">What you can do here</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {highlights.map(([feature, title, text, Icon]) => (
              <div key={feature} className="rounded-3xl border border-border-light bg-white p-6">
                <Icon className="h-7 w-7 text-brand" aria-hidden="true" />
                <h3 className="mt-4 text-xl">{title}</h3>
                <p className="mt-1.5 text-[15px] leading-6 text-text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </SitePage>
  )
}
