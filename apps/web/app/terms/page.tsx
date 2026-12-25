import type { Metadata } from 'next'
import { Card, PageHeader } from '@/components/kit'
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
  return <SitePage><div className="mx-auto max-w-3xl space-y-5 px-4 pb-10 pt-2 sm:space-y-6"><PageHeader title="Terms of use" pose="read" description="The rules for using this app." /><Card><PlainText text={text} /></Card></div></SitePage>
}
