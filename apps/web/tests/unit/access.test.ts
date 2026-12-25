import { describe, expect, it } from 'vitest'
import { canOpen, dashboardPath, isAdmin, isSuperadmin } from '@/lib/access'

const student = { roleLabel: 'Student', roles: {} }
const coordinator = { roleLabel: 'Student', roles: { isCoordinator: true } }
const representative = { roleLabel: 'Student', roles: { isPlacementRep: true } }
const faculty = { roleLabel: 'Faculty', roles: {} }
const hod = { roleLabel: 'HOD', roles: null }

describe('roles', () => {
  it('make the placement representative superadmin and coordinators admins', () => {
    expect([isSuperadmin(representative), isAdmin(representative)]).toEqual([true, true])
    expect([isSuperadmin(coordinator), isAdmin(coordinator)]).toEqual([false, true])
    expect(isAdmin(faculty)).toBe(false)
  })
  it('count only when they are really true', () => expect(isAdmin({ roleLabel: 'Student', roles: { isPlacementRep: 'true' as never } })).toBe(false))
  it.each([[student, '/student'], [coordinator, '/admin'], [representative, '/admin'], [faculty, '/faculty'], [hod, '/faculty'], [{ roleLabel: 'Alumni', roles: {} }, '/alumni'], [{ roleLabel: null, roles: null }, '/student']])('%j starts at %s', (person, path) => expect(dashboardPath(person.roleLabel, person.roles)).toBe(path))
})

describe('pages', () => {
  it.each(['/admin/settings', '/admin/roles', '/admin/batches', '/admin/integrations', '/admin/rollout', '/admin/audit-log'])('%s is for superadmins only', (path) => {
    expect([student, coordinator, faculty, hod, representative].map((person) => canOpen(path, person))).toEqual([false, false, false, false, true])
  })
  it('let coordinators into the rest of the console', () => {
    expect(canOpen('/admin/members', coordinator)).toBe(true)
    expect(canOpen('/admin/members', student)).toBe(false)
  })
  it('do not confuse paths with the same beginning', () => expect(canOpen('/administrator', student)).toBe(true))
  it('keep department pages for the head of department', () => {
    expect(canOpen('/faculty/batch-management', faculty)).toBe(false)
    expect(canOpen('/faculty/batch-management', hod)).toBe(true)
  })
})
