import type { Metadata } from 'next'
import SitePage, { PlainText } from '@/components/site/SitePage'
import { getSettings } from '@/lib/settings/server'

export const metadata: Metadata = { title: 'Terms of use' }

export default async function TermsPage() {
  const { legal, branding, institution } = await getSettings()
  const text = legal.terms_of_use || `${branding.app_name} is for the students, alumni and staff of ${institution.name}.

# Your account

Your account is yours alone. Do not share sign-in codes, and tell the placement team if someone else has used your account.

# Fair use

Submit your own work. Do not try to reach other people's data, disturb the service, or publish offensive, false or confidential content. The placement team can remove content and accounts.

# What this is not

Scores and AI answers are practice help and can be wrong. They are not official results and promise no placement. Only the placement office announces official drives.`
  return <SitePage><article className="mx-auto max-w-2xl px-5 py-10"><h1 className="mb-6 text-3xl">Terms of use</h1><PlainText text={text} /></article></SitePage>
}
