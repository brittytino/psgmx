import type { Database } from '../../../supabase/types/database.types'

type Update = Database['public']['Tables']['users']['Update']

const LINKS = { linkedin_url: ['LinkedIn', 'linkedin.com'], github_url: ['GitHub', 'github.com'] } as const
const TEXTS = { career_goal: 500, current_company: 120, current_role_title: 120 } as const
const LISTS = ['skills', 'interests'] as const
const SWITCHES = [
  'mentorship_open', 'task_reminders_enabled', 'attendance_alerts_enabled', 'announcements_enabled',
  'leetcode_notifications_enabled', 'birthday_notifications_enabled', 'onboarding_complete',
] as const

const list = (value: unknown): string[] => {
  const items = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []
  return [...new Set(items.filter((item): item is string => typeof item === 'string').map((item) => item.trim().slice(0, 60)).filter(Boolean))].slice(0, 30)
}

/** The fields people may change about themselves, checked. A string is the reason for refusing. */
export function profileUpdate(body: unknown): Update | string {
  if (!body || typeof body !== 'object') return 'The request was not valid.'
  const input = body as Record<string, unknown>
  const update: Update = {}
  for (const [key, [label, host]] of Object.entries(LINKS) as Array<[keyof typeof LINKS, readonly [string, string]]>) {
    if (input[key] === undefined) continue
    const text = typeof input[key] === 'string' ? (input[key] as string).trim() : ''
    if (!text) { update[key] = null; continue }
    const url = URL.parse(text)
    if (url?.protocol !== 'https:' || (url.hostname !== host && !url.hostname.endsWith(`.${host}`))) return `Enter your ${label} address in full, starting with https://${host}/.`
    update[key] = url.toString().slice(0, 500)
  }
  for (const [key, limit] of Object.entries(TEXTS) as Array<[keyof typeof TEXTS, number]>) {
    if (input[key] !== undefined) update[key] = typeof input[key] === 'string' ? (input[key] as string).trim().slice(0, limit) || null : null
  }
  for (const key of LISTS) if (input[key] !== undefined) update[key] = list(input[key])
  for (const key of SWITCHES) if (typeof input[key] === 'boolean') update[key] = input[key]
  if (input.leetcode_username !== undefined) {
    const name = typeof input.leetcode_username === 'string' ? input.leetcode_username.trim() : ''
    if (name && !/^[A-Za-z0-9_-]{1,40}$/.test(name)) return 'Enter only the LeetCode username, not the whole address.'
    update.leetcode_username = name || null
  }
  if (input.arrears !== undefined) update.arrears = list(input.arrears).map((subject) => ({ subject }))
  return Object.keys(update).length ? update : 'There is nothing to save.'
}
