import { describe, expect, it } from 'vitest'
import { profileUpdate } from '@/lib/profile-input'

describe('profile changes', () => {
  it('cannot touch roles, identity or batch', () => {
    expect(profileUpdate({ roles: { isPlacementRep: true }, role_label: 'HOD', email: 'x@y.zz', batch_id: '1', name: 'X', skills: 'Java' })).toEqual({ skills: ['Java'] })
    expect(profileUpdate({ roles: {} })).toBeTypeOf('string')
  })
  it('accept only addresses of the right site', () => {
    expect(profileUpdate({ github_url: 'https://github.com/someone' })).toEqual({ github_url: 'https://github.com/someone' })
    for (const github_url of ['javascript:alert(1)', 'http://github.com/a', 'https://github.com.evil.com/a', 'https://evilgithub.com/a']) expect(profileUpdate({ github_url })).toBeTypeOf('string')
    expect(profileUpdate({ github_url: '' })).toEqual({ github_url: null })
  })
  it('split lists and drop repeats', () => expect(profileUpdate({ skills: 'Java, SQL,, Java ' })).toEqual({ skills: ['Java', 'SQL'] }))
  it('take a LeetCode name, not a link', () => {
    expect(profileUpdate({ leetcode_username: 'some_one' })).toEqual({ leetcode_username: 'some_one' })
    expect(profileUpdate({ leetcode_username: 'https://leetcode.com/u/a' })).toBeTypeOf('string')
  })
})
