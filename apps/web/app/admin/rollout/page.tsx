'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useActiveBatch } from '@/components/admin/active-batch'
import { Button, Card, Field, inputClass, Notice, PageHeader, Toggle, useNotice } from '@/components/admin/ui'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/../../supabase/types/database.types'

type Config = Database['public']['Tables']['app_config']['Row']

const STAGES = [
  ['internal', 'Admins and staff only'], ['pilot', 'Admins, staff and test users'], ['batch', 'Selected batches'], ['full', 'Everyone'],
] as const

export default function MobileRolloutPage() {
  const supabase = useMemo(() => createClient(), [])
  const { batches } = useActiveBatch()
  const { notice, success, failure, clear } = useNotice()
  const [stored, setStored] = useState<Config | null>(null)
  const [config, setConfig] = useState<Config | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void supabase.from('app_config').select('*').limit(1).single().then(({ data, error }) => {
      if (error) failure(error)
      setStored(data)
      setConfig(data)
    })
  }, [supabase, failure])

  const set = (changes: Partial<Config>) => setConfig((current) => current && { ...current, ...changes })
  const dirty = JSON.stringify(config) !== JSON.stringify(stored)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!config) return
    setBusy(true)
    const { id, min_required_version, latest_version, force_update, update_message, android_download_url, ios_download_url, emergency_block, emergency_message, rollout_stage, enabled_batch_ids } = config
    const { data, error } = await supabase.from('app_config').update({
      min_required_version, latest_version, force_update, update_message, emergency_block, emergency_message, rollout_stage, enabled_batch_ids,
      android_download_url: android_download_url || null, ios_download_url: ios_download_url || null,
    }).eq('id', id).select('*').single()
    setBusy(false)
    if (error) return failure(error)
    setStored(data)
    setConfig(data)
    success('Saved. Phones pick it up the next time the app opens.')
  }

  return (
    <>
      <PageHeader title="Mobile rollout" description="Who may use the mobile app, and which version they need. The website is not affected." />
      <Notice notice={notice} onClose={clear} />
      {!config ? <div className="h-96 animate-pulse rounded-2xl border border-border-light bg-white" /> : (
        <form onSubmit={save} className="space-y-6">
          <Card title="Who may use the app">
            <Field label="Access" className="max-w-sm"><select value={config.rollout_stage} onChange={(e) => set({ rollout_stage: e.target.value })} className={inputClass}>{STAGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
            {config.rollout_stage === 'batch' && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {batches.filter((batch) => batch.status !== 'graduated').map((batch) => (
                  <Toggle key={batch.id} label={batch.batch_code} checked={config.enabled_batch_ids.includes(batch.id)} onChange={(on) => set({ enabled_batch_ids: on ? [...config.enabled_batch_ids, batch.id] : config.enabled_batch_ids.filter((id) => id !== batch.id) })} />
                ))}
              </div>
            )}
          </Card>
          <Card title="Versions" description="Raise the oldest allowed version only when an old one really stops working.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Newest version"><input required pattern="\d+\.\d+\.\d+" title="Three numbers, like 1.2.0" value={config.latest_version} onChange={(e) => set({ latest_version: e.target.value })} className={inputClass} /></Field>
              <Field label="Oldest allowed version"><input required pattern="\d+\.\d+\.\d+" title="Three numbers, like 1.2.0" value={config.min_required_version} onChange={(e) => set({ min_required_version: e.target.value })} className={inputClass} /></Field>
              <Field label="Android download"><input type="url" placeholder="https://" value={config.android_download_url ?? ''} onChange={(e) => set({ android_download_url: e.target.value })} className={inputClass} /></Field>
              <Field label="iPhone download"><input type="url" placeholder="https://" value={config.ios_download_url ?? ''} onChange={(e) => set({ ios_download_url: e.target.value })} className={inputClass} /></Field>
              <Field label="Message about the update" className="sm:col-span-2"><input value={config.update_message ?? ''} onChange={(e) => set({ update_message: e.target.value })} className={inputClass} /></Field>
            </div>
            <div className="mt-4"><Toggle label="Everyone must update to the newest version" checked={config.force_update} onChange={(force_update) => set({ force_update })} /></div>
          </Card>
          <Card title="Emergency stop">
            <Toggle label="Block the app for everyone" hint="Shows the message below instead of the app." checked={config.emergency_block} onChange={(emergency_block) => set({ emergency_block })} />
            <Field label="Message" className="mt-4"><input value={config.emergency_message ?? ''} onChange={(e) => set({ emergency_message: e.target.value })} className={inputClass} /></Field>
          </Card>
          <div className="flex justify-end gap-2"><Button variant="secondary" disabled={!dirty || busy} onClick={() => setConfig(stored)}>Undo changes</Button><Button type="submit" busy={busy} disabled={!dirty}>Save</Button></div>
        </form>
      )}
    </>
  )
}
