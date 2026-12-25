import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseJsonAnswer, parseScore } from '@/lib/ai'
import { canStoreSecrets, decryptValue, encryptValue } from '@/lib/integrations/crypto'

beforeEach(() => vi.stubEnv('APP_ENCRYPTION_KEY', 'k'.repeat(32)))
afterEach(() => vi.unstubAllEnvs())

describe('stored secrets', () => {
  it('come back unchanged and look different every time', () => {
    const stored = encryptValue('smtp_password', 'pässword 🔑')
    expect(stored).not.toContain('ssword')
    expect(stored).not.toBe(encryptValue('smtp_password', 'pässword 🔑'))
    expect(decryptValue('smtp_password', stored)).toBe('pässword 🔑')
  })
  it('cannot be moved to another field, changed, or read with another key', () => {
    const stored = encryptValue('ai_api_key', 'secret')
    expect(decryptValue('smtp_host', stored)).toBeNull()
    expect(decryptValue('ai_api_key', `${stored.slice(0, -2)}AA`)).toBeNull()
    vi.stubEnv('APP_ENCRYPTION_KEY', 'x'.repeat(32))
    expect(decryptValue('ai_api_key', stored)).toBeNull()
  })
  it('need a long enough key', () => {
    vi.stubEnv('APP_ENCRYPTION_KEY', 'short')
    expect(canStoreSecrets()).toBe(false)
    expect(() => encryptValue('ai_api_key', 'secret')).toThrow(/APP_ENCRYPTION_KEY/)
  })
})

describe('AI answers', () => {
  it('may wrap their JSON in text', () => expect(parseJsonAnswer('Sure!\n```json\n{"score": 7}\n```')).toEqual({ score: 7 }))
  it.each(['no json', '[1]', '{broken'])('refuses %s', (text) => expect(() => parseJsonAnswer(text)).toThrow())
  it('never turn into a score by accident', () => {
    for (const value of [undefined, null, 'good', Number.NaN, {}]) expect(() => parseScore(value)).toThrow()
  })
})
