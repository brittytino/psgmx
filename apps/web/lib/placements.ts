import { localDay } from '@/lib/dates'
import type { Database } from '@/../../supabase/types/database.types'

export interface Round { name: string; at?: string | null; place?: string | null }
export type Company = Omit<Database['public']['Tables']['companies']['Row'], 'rounds'> & { rounds: Round[] }
export type ApplicationStatus = 'applied' | 'in_progress' | 'selected' | 'not_selected' | 'withdrawn'
export interface Application { company_id: string; status: ApplicationStatus; round: number; applied_at: string; offer_pay: number | null }
export interface Marks { grade: number | null; tenth: number | null; twelfth: number | null; degree: number | null; backlogs: number | null }

export const KIND_NAMES: Record<string, string> = { job: 'Job', internship: 'Internship', both: 'Internship and job' }

export const isOpen = (company: Pick<Company, 'status' | 'apply_by'>, now = Date.now()) =>
  company.status === 'open' && (!company.apply_by || new Date(company.apply_by).getTime() > now)

export function payText(company: Pick<Company, 'pay' | 'package_band'>, unit: string): string {
  const amount = company.pay === null ? '' : `${Number(company.pay)} ${unit}`
  return [amount, company.package_band].filter(Boolean).join(', ')
}

/** "3 hours left", "2 days left"; empty when it is over or more than a week away. */
export function timeLeft(until: string | null, now = Date.now()): string {
  if (!until) return ''
  const minutes = Math.floor((new Date(until).getTime() - now) / 60_000)
  if (minutes < 0 || minutes > 7 * 24 * 60) return ''
  const say = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'} left`
  if (minutes < 60) return say(Math.max(1, minutes), 'minute')
  return minutes < 48 * 60 ? say(Math.floor(minutes / 60), 'hour') : say(Math.floor(minutes / 1440), 'day')
}

export type Step = 'done' | 'now' | 'later' | 'stopped'

/** Where the student stands in each round. */
export function roundSteps(rounds: Round[], application: Pick<Application, 'status' | 'round'> | undefined): Step[] {
  return rounds.map((_, index) => {
    if (!application || application.status === 'withdrawn') return 'later'
    if (application.status === 'selected') return 'done'
    // Round 0 means applied: the first round is still ahead.
    if (index + 1 < application.round) return 'done'
    if (index + 1 === application.round) return application.status === 'not_selected' ? 'stopped' : 'now'
    return 'later'
  })
}

export function statusText(application: Pick<Application, 'status' | 'round'>, rounds: Round[]): { label: string; tone: 'neutral' | 'brand' | 'good' | 'warn' | 'bad' } {
  switch (application.status) {
    case 'selected': return { label: 'Selected', tone: 'good' }
    case 'not_selected': return { label: 'Not selected', tone: 'neutral' }
    case 'withdrawn': return { label: 'Withdrawn', tone: 'neutral' }
    case 'in_progress': return { label: rounds[application.round - 1]?.name ?? 'In progress', tone: 'brand' }
    default: return { label: 'Applied', tone: 'brand' }
  }
}

/** What to practise for a round, judged by its name. */
export function practiceFor(round: string): { label: string; href: string } | null {
  const name = round.toLowerCase()
  if (/cod|program|dsa|hack/.test(name)) return { label: 'Solve coding problems', href: '/student/codebox' }
  if (/apti|online|test|written|screen|assess|quant|reason/.test(name)) return { label: 'Do a quick sprint', href: '/student/train/sprint' }
  if (/group|gd|discussion|present|speak|communicat/.test(name)) return { label: 'Practise speaking', href: '/student/train/communication' }
  if (/hr|manag|cultur|behav/.test(name)) return { label: 'Prepare HR questions', href: '/student/mock-interviews?kind=hr' }
  if (/tech|interview|panel|project/.test(name)) return { label: 'Prepare technical questions', href: '/student/mock-interviews?kind=technical' }
  return null
}

/** Days that have something on them, soonest first. */
export function groupByDay<T extends { at: string }>(items: T[]): Array<{ day: string; items: T[] }> {
  const days = new Map<string, T[]>()
  for (const item of [...items].sort((a, b) => a.at.localeCompare(b.at))) {
    const day = localDay(new Date(item.at))
    days.set(day, [...(days.get(day) ?? []), item])
  }
  return [...days].map(([day, entries]) => ({ day, items: entries }))
}
