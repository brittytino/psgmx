import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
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
    <main className="mx-auto max-w-2xl px-5 py-12">
      <h1 className="text-3xl">Set up your placement platform</h1>
      <p className="mt-2 text-text-muted">This takes about five minutes and appears only once. Everything can be changed later.</p>
      {problem ? <p role="alert" className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">{problem}</p>
        : <SetupForm emailReady={await isEmailConfigured()} canStore={canStoreSecrets()} />}
    </main>
  )
}
