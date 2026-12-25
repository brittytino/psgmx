'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRightLeft, Search, ShieldCheck, UserMinus, UserPlus } from 'lucide-react'
import Avatar from '@/components/basic/Avatar'
import { Button, Card, EmptyState, Modal, Notice, PageHeader, Toggle, useNotice } from '@/components/kit'
import { inputClass } from '@/components/styles'
import { useSession } from '@/components/portal/session-context'
import { useSettings } from '@/components/providers/settings-provider'
import type { RoleFlags } from '@/lib/access'
import { PERMISSIONS } from '@/lib/permissions'
import { normalizeSearchTerm } from '@/lib/search-input'
import type { RoleSettings } from '@/lib/settings/schema'
import { createClient } from '@/lib/supabase/client'

type AdminRole = 'superadmin' | 'admin'

interface Person {
  id: string
  name: string
  email: string
  reg_no: string
  role_label: string
  roles: RoleFlags
  avatar_url: string | null
  batches: { batch_code: string } | null
}

/** On the roster with a role, but not signed in yet. */
interface Invited { email: string; name: string | null; reg_no: string | null; roles: RoleFlags | null }

export default function RolesPage() {
  const supabase = useMemo(() => createClient(), [])
  const { labels } = useSettings()
  const session = useSession()
  const { notice, success, failure, clear } = useNotice()
  const [people, setPeople] = useState<Person[] | null>(null)
  const [invited, setInvited] = useState<Invited[]>([])
  const [adding, setAdding] = useState<AdminRole | null>(null)
  const [confirming, setConfirming] = useState<{ person: Person; role: AdminRole } | null>(null)
  const [transferring, setTransferring] = useState<Person | null>(null)

  const load = useCallback(async () => {
    const [{ data, error }, { data: waiting }] = await Promise.all([
      supabase.from('users').select('id, name, email, reg_no, role_label, roles, avatar_url, batches(batch_code)')
        .or('roles->>isPlacementRep.eq.true,roles->>isCoordinator.eq.true').order('name'),
      supabase.from('whitelist').select('email, name, reg_no, roles').or('roles->>isPlacementRep.eq.true,roles->>isCoordinator.eq.true'),
    ])
    if (error) failure(error)
    const active = (data ?? []) as unknown as Person[]
    const known = new Set(active.flatMap((person) => [person.reg_no, person.email]))
    setPeople(active)
    setInvited(((waiting ?? []) as Invited[]).filter((entry) => !known.has(entry.reg_no ?? '') && !known.has(entry.email)))
  }, [supabase, failure])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
  useEffect(() => { void load() }, [load])

  async function revoke({ person, role }: { person: Person; role: AdminRole }) {
    setConfirming(null)
    const { error } = await supabase.rpc('set_admin_role', { p_user_id: person.id, p_role: role, p_enabled: false })
    if (error) return failure(error)
    success(`${person.name} is no longer ${role === 'superadmin' ? labels.superadmin : labels.admin}.`)
    await load()
  }

  async function withdraw(entry: Invited) {
    const { error } = await supabase.from('whitelist').update({ roles: null }).eq('email', entry.email)
    if (error) return failure(error)
    await load()
  }

  const holders = (role: AdminRole) => (people ?? []).filter((person) => (role === 'superadmin' ? person.roles.isPlacementRep : person.roles.isCoordinator))
  const waitingFor = (role: AdminRole) => invited.filter((entry) => (role === 'superadmin' ? entry.roles?.isPlacementRep : entry.roles?.isCoordinator))

  const section = (role: AdminRole, title: string, description: string) => (
    <Card title={title} description={description} actions={<Button variant="secondary" onClick={() => setAdding(role)}><UserPlus className="h-4 w-4" /> Appoint</Button>}>
      {!people ? <div className="h-20 animate-pulse rounded-xl bg-black/[.03]" /> : !holders(role).length && !waitingFor(role).length ? <EmptyState>Nobody has this role yet.</EmptyState> : (
        <ul className="divide-y divide-border-light">
          {holders(role).map((person) => (
            <li key={person.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <Avatar name={person.name} avatarUrl={person.avatar_url} size={40} className="rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{person.name}{person.id === session.id && ' (you)'}</p>
                <p className="truncate text-xs text-text-muted">{[person.batches?.batch_code, person.email].filter(Boolean).join(' · ')}</p>
              </div>
              {role === 'superadmin' && person.id !== session.id ? null : role === 'superadmin' && (
                <span className="hidden text-xs font-semibold text-text-muted sm:block">Use “Hand over” to step down</span>
              )}
              {!(role === 'superadmin' && person.id === session.id) && (
                <button type="button" onClick={() => setConfirming({ person, role })} aria-label={`Remove role from ${person.name}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600"><UserMinus className="h-4 w-4" /></button>
              )}
            </li>
          ))}
          {waitingFor(role).map((entry) => (
            <li key={entry.email} className="flex items-center gap-3 py-3 last:pb-0">
              <Avatar name={entry.name} size={40} className="rounded-xl opacity-60" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{entry.name || entry.email}</p>
                <p className="truncate text-xs text-amber-700">Gets this role at first sign-in</p>
              </div>
              <button type="button" onClick={() => void withdraw(entry)} aria-label={`Withdraw the role from ${entry.name || entry.email}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600"><UserMinus className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )

  return (
    <>
      <PageHeader title="Admins" description="Who runs this installation. These roles come on top of a person's normal account.">
        <Button variant="secondary" onClick={() => setAdding('superadmin')}><ArrowRightLeft className="h-4 w-4" /> Hand over</Button>
      </PageHeader>
      <Notice notice={notice} onClose={clear} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {section('superadmin', labels.superadmin, 'Superadmin. Can change everything: settings, admins, batches, integrations and every batch’s data.')}
        {section('admin', labels.admin, 'Admin. Runs the daily work with the permissions below.')}
      </div>
      <CoordinatorRules />

      {adding && (
        <AppointDialog role={adding} onClose={() => setAdding(null)}
          onTransfer={(person) => { setAdding(null); setTransferring(person) }}
          onAppointed={async (name) => { success(`${name} was appointed.`); setAdding(null); await load() }} />
      )}
      {confirming && (
        <Modal title={`Remove ${confirming.person.name}?`} onClose={() => setConfirming(null)}>
          <p className="text-sm text-text-muted">They keep their normal account but lose access to the admin console.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirming(null)}>Cancel</Button>
            <Button variant="danger" onClick={() => void revoke(confirming)}>Remove role</Button>
          </div>
        </Modal>
      )}
      {transferring && <TransferDialog person={transferring} onClose={() => setTransferring(null)} />}
    </>
  )
}

interface Candidate { key: string; userId: string | null; name: string; detail: string; person: Person | null; roles: RoleFlags }

function AppointDialog({ role, onClose, onAppointed, onTransfer }: { role: AdminRole; onClose: () => void; onAppointed: (name: string) => Promise<void>; onTransfer: (person: Person) => void }) {
  const supabase = useMemo(() => createClient(), [])
  const session = useSession()
  const { labels, identity } = useSettings()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Candidate[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const term = normalizeSearchTerm(query)
    const timer = setTimeout(async () => {
      if (term.length < 2) return setResults([])
      const match = `name.ilike.%${term}%,reg_no.ilike.%${term}%,email.ilike.%${term}%`
      const [{ data: users }, { data: roster }] = await Promise.all([
        supabase.from('users').select('id, name, email, reg_no, role_label, roles, avatar_url, batches(batch_code)').or(match).limit(8),
        supabase.from('whitelist').select('email, name, reg_no, roles').or(match).limit(8),
      ])
      const active = (users ?? []) as unknown as Person[]
      const known = new Set(active.flatMap((person) => [person.reg_no, person.email]))
      setResults([
        ...active.filter((person) => person.id !== session.id).map((person): Candidate => ({ key: person.id, userId: person.id, name: person.name, detail: [person.reg_no, person.batches?.batch_code].filter(Boolean).join(' · '), person, roles: person.roles })),
        ...((roster ?? []) as Invited[]).filter((entry) => !known.has(entry.reg_no ?? '') && !known.has(entry.email))
          .map((entry): Candidate => ({ key: entry.email, userId: null, name: entry.name || entry.email, detail: `${entry.reg_no ?? entry.email} · not signed in yet`, person: null, roles: entry.roles ?? {} })),
      ])
    }, 200)
    return () => clearTimeout(timer)
  }, [query, supabase, session.id])

  const flag = role === 'superadmin' ? 'isPlacementRep' : 'isCoordinator'
  async function appoint(candidate: Candidate) {
    setBusy(true)
    const { error: problem } = candidate.userId
      ? await supabase.rpc('set_admin_role', { p_user_id: candidate.userId, p_role: role, p_enabled: true })
      : await supabase.from('whitelist').update({ roles: { ...candidate.roles, [flag]: true } }).eq('email', candidate.key)
    setBusy(false)
    if (problem) return setError(problem.message)
    await onAppointed(candidate.name)
  }

  return (
    <Modal title={`Appoint ${role === 'superadmin' ? labels.superadmin : labels.admin}`} onClose={onClose}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
        <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Name, ${identity.register_number_label.toLowerCase()} or email`} aria-label="Find a person" className={`${inputClass} pl-9`} />
      </div>
      <ul className="mt-3 divide-y divide-border-light">
        {results.map((candidate) => (
          <li key={candidate.key} className="flex flex-wrap items-center gap-3 py-3">
            <Avatar name={candidate.name} size={36} className="rounded-xl" />
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{candidate.name}</p><p className="truncate text-xs text-text-muted">{candidate.detail}</p></div>
            {candidate.roles[flag] ? <span className="text-xs font-bold text-emerald-700">Already appointed</span> : (
              <span className="flex gap-2">
                {role === 'superadmin' && candidate.person && <Button variant="secondary" disabled={busy} onClick={() => onTransfer(candidate.person!)}>Hand over</Button>}
                <Button disabled={busy} onClick={() => void appoint(candidate)}>Appoint</Button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {query.trim().length >= 2 && !results.length && <p className="py-6 text-center text-sm text-text-muted">Nobody found. Add them under Members first.</p>}
      {role === 'superadmin' && <p className="mt-3 text-xs text-text-muted">“Appoint” adds a second superadmin. “Hand over” makes them superadmin instead of you.</p>}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
    </Modal>
  )
}

function TransferDialog({ person, onClose }: { person: Person; onClose: () => void }) {
  const supabase = useMemo(() => createClient(), [])
  const { labels } = useSettings()
  const [stay, setStay] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Modal title={`Hand over to ${person.name}?`} onClose={onClose}>
      <p className="text-sm text-text-muted">{person.name} becomes {labels.superadmin} at once and you lose that role. Only they can give it back.</p>
      <div className="mt-4"><Toggle label={`Stay on as ${labels.admin}`} checked={stay} onChange={setStay} /></div>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" busy={busy} onClick={async () => {
          setBusy(true)
          const { error: problem } = await supabase.rpc('transfer_superadmin', { p_to_user_id: person.id, p_stay_as_admin: stay })
          if (problem) {
            setError(problem.message)
            setBusy(false)
          } else window.location.assign('/app')
        }}>Hand over</Button>
      </div>
    </Modal>
  )
}

function CoordinatorRules() {
  const supabase = useMemo(() => createClient(), [])
  const { labels } = useSettings()
  const { notice, success, failure, clear } = useNotice()
  const [stored, setStored] = useState<RoleSettings | null>(null)
  const [rules, setRules] = useState<RoleSettings | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void supabase.rpc('get_org_settings').then(({ data }) => {
      const roles = (data as { roles?: RoleSettings } | null)?.roles
      if (roles) { setStored(roles); setRules(roles) }
    })
  }, [supabase])

  if (!rules || !stored) return <div className="h-64 animate-pulse rounded-2xl border border-border-light bg-white" />
  const dirty = JSON.stringify(rules) !== JSON.stringify(stored)

  async function save() {
    setBusy(true)
    const response = await fetch('/api/admin/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ section: 'roles', values: rules }) }).catch(() => null)
    const answer = await response?.json().catch(() => null)
    setBusy(false)
    if (!response?.ok) return failure(answer?.error ?? 'The server could not be reached.')
    setStored(answer.values)
    setRules(answer.values)
    success('Saved. It applies to every admin at once.')
  }

  const toggle = (key: string, on: boolean) => setRules({
    ...rules,
    coordinator_permissions: on ? [...rules.coordinator_permissions, key] : rules.coordinator_permissions.filter((entry) => entry !== key),
  })

  return (
    <Card title={`What each ${labels.admin} may do`} description="Settings, admins, batches and integrations always stay with the superadmin.">
      <div className="grid gap-3 sm:grid-cols-2">
        {PERMISSIONS.map((permission) => (
          <Toggle key={permission.key} label={permission.label} hint={permission.hint} checked={rules.coordinator_permissions.includes(permission.key)} onChange={(on) => toggle(permission.key, on)} />
        ))}
      </div>
      <div className="mt-5 grid gap-3 border-t border-border-light pt-5 sm:grid-cols-2">
        <Toggle label="Work across all batches" hint="When off, each admin only sees their own batch." checked={rules.coordinator_scope === 'all'} onChange={(on) => setRules({ ...rules, coordinator_scope: on ? 'all' : 'batch' })} />
        <Toggle label={`${labels.hod} may appoint admins`} hint="Useful when no superadmin is left, for example after graduation." checked={rules.hod_can_appoint_superadmin} onChange={(on) => setRules({ ...rules, hod_can_appoint_superadmin: on })} />
      </div>
      <div className="mt-5 space-y-3">
        <Notice notice={notice} onClose={clear} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={!dirty || busy} onClick={() => setRules(stored)}>Undo changes</Button>
          <Button busy={busy} disabled={!dirty} onClick={() => void save()}><ShieldCheck className="h-4 w-4" /> Save</Button>
        </div>
      </div>
    </Card>
  )
}
