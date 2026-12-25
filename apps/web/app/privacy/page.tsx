import type { Metadata } from 'next'
import SitePage, { PlainText } from '@/components/site/SitePage'
import { getSettings } from '@/lib/settings/server'

export const metadata: Metadata = { title: 'Privacy' }

export default async function PrivacyPage() {
  const { legal, branding, institution } = await getSettings()
  const text = legal.privacy_policy || `${branding.app_name} is run by ${[institution.department, institution.name].filter(Boolean).join(', ')} to help students prepare for placements.

# What is stored

Your name, register number, batch, role and email addresses, which come from the roster. What you do here: answers, code, exam results, attendance, recordings you make, and texts you write. Your profile, if you fill it in. A log of administrative changes.

# Who can see it

You see your own data. Placement representatives, coordinators and faculty see the data they need to run the programme. Texts you publish are visible to other members with your name.

# Signing in

There are no passwords. You get a one-time code by email. A cookie keeps you signed in; there are no advertising or tracking cookies.

# Other services

The server is run by or for the college. Depending on what the college has set up, sign-in codes pass through an email provider, questions to AI Senior and submitted code through an AI provider, and recordings through a transcription service. Statistics for a LeetCode username you enter are read from leetcode.com.

# Correction and deletion

Ask the placement team${branding.support_email ? ` at ${branding.support_email}` : ''} to correct your data or to delete your account with everything in it.`
  return <SitePage><article className="mx-auto max-w-2xl px-5 py-10"><h1 className="mb-6 text-3xl">Privacy</h1><PlainText text={text} /></article></SitePage>
}
