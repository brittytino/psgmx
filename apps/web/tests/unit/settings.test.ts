import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SETTING_GROUPS } from '@/lib/settings/form'
import { DEFAULT_SETTINGS, isPathEnabled } from '@/lib/settings/schema'

const migrations = path.resolve(import.meta.dirname, '../../../../supabase/migrations')

function databaseDefaults(): Record<string, unknown> {
  let latest = ''
  for (const file of readdirSync(migrations).sort()) {
    const sql = readFileSync(path.join(migrations, file), 'utf8')
    const start = sql.indexOf('FUNCTION public.default_org_settings()')
    if (start < 0) continue
    latest = sql.slice(sql.indexOf('{', start), sql.indexOf("'::jsonb", start))
  }
  return JSON.parse(latest.replaceAll("''", "'"))
}

describe('settings', () => {
  it('have the same defaults here and in the database', () => {
    const { roles, ...open } = databaseDefaults()
    expect(roles).toBeTruthy()
    expect(DEFAULT_SETTINGS).toEqual(open)
  })
  it('can all be edited on the settings page', () => {
    const editable = new Set(SETTING_GROUPS.flatMap((group) => group.fields.map((field) => `${group.section}.${field.key}`)))
    const all = Object.entries(DEFAULT_SETTINGS).flatMap(([section, values]) => Object.keys(values).map((key) => `${section}.${key}`))
    expect(all.filter((key) => !editable.has(key))).toEqual([])
  })
  it('name no institution', () => expect(JSON.stringify(DEFAULT_SETTINGS)).not.toMatch(/psg/i))
  it('switch off the pages of a feature', () => {
    const off = { ...DEFAULT_SETTINGS, features: { ...DEFAULT_SETTINGS.features, codebox: false } }
    expect(isPathEnabled('/student/codebox/abc', off)).toBe(false)
    expect(isPathEnabled('/student/codebox/abc', DEFAULT_SETTINGS)).toBe(true)
    expect(isPathEnabled('/student', off)).toBe(true)
  })
  it('guard only pages that exist', () => expect(existsSync(path.resolve(import.meta.dirname, '../../app/student/codebox'))).toBe(true))
})
