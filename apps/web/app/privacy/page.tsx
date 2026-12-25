import type { Metadata } from 'next'
import { Card, PageHeader } from '@/components/kit'
import SitePage, { PlainText } from '@/components/site/SitePage'
import { getSettings } from '@/lib/settings/server'

export const metadata: Metadata = { title: 'Privacy' }

export default async function PrivacyPage() {
  const { legal, branding, institution } = await getSettings()
  const text = legal.privacy_policy || `${branding.app_name} is run by ${[institution.department, institution.name].filter(Boolean).join(', ')} to help students prepare for placements.

# What is stored

Your name, register number, batch, role and email addresses, which come from the list your placement team keeps. What you do here: answers, code, exam results, attendance, recordings you make, and texts you write. Your profile, if you fill it in: your marks, phone number and resume too. Which companies you apply to, and how it goes. Mock interviews with classmates and the feedback you give. A log of administrative changes.

# Who can see it

You see your own data. Placement representatives, coordinators and faculty see the data they need to do their work. Your marks, resume and applications are for the placement team and faculty only, who may pass them to a company you apply to. Only the two of you see a mock interview. What you publish is visible to other members with your name.

# Signing in

There are no passwords. You get a one-time code by email. A cookie keeps you signed in; there are no advertising or tracking cookies.

# Other services

The server is run by or for the college. Depending on what the college has set up, sign-in codes pass through an email provider, questions to AI Senior and submitted code through an AI provider, and recordings through a transcription service. If you switch notifications on, they reach your device through the push service of your browser's maker, encrypted. Statistics for a LeetCode username you enter are read from leetcode.com.

# Correction and deletion

Ask the placement team${branding.support_email ? ` at ${branding.support_email}` : ''} to correct your data or to delete your account with everything in it.`
  return <SitePage><div className="mx-auto max-w-3xl space-y-5 px-4 pb-10 pt-2 sm:space-y-6"><PageHeader title="Privacy" pose="read" description="What is stored about you, and who can see it." /><Card><PlainText text={text} /></Card></div></SitePage>
}
