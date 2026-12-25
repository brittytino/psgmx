import { describe, expect, it } from 'vitest'
import { activeHref, navigationFor, tabsFor } from '@/components/portal/navigation'
import type { PortalSession } from '@/lib/session'
import { DEFAULT_SETTINGS } from '@/lib/settings/schema'

const student = { roleLabel: 'Student', roles: { isStudent: true }, isSuperadmin: false, permissions: [] } as unknown as PortalSession
const everything = structuredClone(DEFAULT_SETTINGS)
for (const key of Object.keys(everything.features) as Array<keyof typeof everything.features>) everything.features[key] = true

describe('the student menu', () => {
  const groups = navigationFor('student', student, everything)
  const items = groups.flatMap((group) => group.items)

  it('puts four entries in the phone bar', () => {
    expect(tabsFor('student', groups).map(({ name }) => name)).toEqual(['Today', 'Companies', 'Daily Five', 'Code'])
  })

  it('fills the bar with the next entry when a feature is off', () => {
    const settings = structuredClone(everything)
    settings.features.codebox = false
    const less = navigationFor('student', student, settings)
    expect(less.flatMap((group) => group.items).map(({ href }) => href)).not.toContain('/student/codebox')
    expect(tabsFor('student', less).map(({ name }) => name)).toEqual(['Today', 'Companies', 'Daily Five', 'Squad'])
  })

  it('marks one entry, the most specific', () => {
    expect(activeHref('/student', items, 'student')).toBe('/student')
    expect(activeHref('/student/train', items, 'student')).toBe('/student/train')
    expect(activeHref('/student/train/sprint', items, 'student')).toBe('/student/train/sprint')
    expect(activeHref('/student/codebox/12', items, 'student')).toBe('/student/codebox')
    expect(activeHref('/student/settings', items, 'student')).toBeUndefined()
  })
})

it('shows coordinators only what they may do', () => {
  const coordinator = { roleLabel: 'Student', roles: { isStudent: true, isCoordinator: true }, isSuperadmin: false, permissions: ['publish_quests'] } as unknown as PortalSession
  const hrefs = navigationFor('admin', coordinator, everything).flatMap((group) => group.items).map(({ href }) => href)
  expect(hrefs).toContain('/admin/tasks')
  expect(hrefs).not.toContain('/admin/members')
  expect(hrefs).not.toContain('/admin/settings')
})
