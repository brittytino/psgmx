import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { PageHeader } from '@/components/kit'
import SetupForm from './SetupForm'
import { canStoreSecrets } from '@/lib/integrations/crypto'
import { isEmailConfigured } from '@/lib/email'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: 'Set up', robots: { index: false } }

export default async function SetupPage() {
  const { data: done, error } = await supabaseAdmin.rpc('superadmin_exists')
  if (done) redirect('/login')
  const problem = error ? 'The database cannot be reached, or its migrations have not run yet. Check the server logs.'
    : !process.env.SETUP_TOKEN?.trim() ? 'Set SETUP_TOKEN on the server to a long random text and restart it. It proves that you run this server.' : ''
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:space-y-6 sm:py-10">
      <PageHeader title="Set up your placement platform" description="This takes about five minutes, and you do it only once. You can change everything later." />
      {problem ? <p role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">{problem}</p>
        : <SetupForm emailReady={await isEmailConfigured()} canStore={canStoreSecrets()} />}
    </main>
  )
}
