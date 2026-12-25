import { describe, expect, it } from 'vitest'
import { collegeEmailForRegisterNumber, normalizeEmail, normalizeRegisterNumber, normalizeRosterStudent, registerNumberFromCollegeEmail, type IdentityRules } from '@/lib/auth-input'

const rules: IdentityRules = { register_number_pattern: '^\\d{2}CS\\d{3}$', college_email_template: '{reg_no}@college.edu', sections: ['A', 'B'] }

describe('email addresses', () => {
  it('are trimmed and lower-cased', () => expect(normalizeEmail(' Student.One@Example.com ')).toBe('student.one@example.com'))
  it.each(['', 'nobody', 'a@b', 'student),email.eq.other@example.com', 'a b@example.com', null, 7])('refuses %j', (value) => expect(normalizeEmail(value)).toBeNull())
})

describe('register numbers', () => {
  it('follow the college pattern', () => {
    expect(normalizeRegisterNumber(' 26cs001 ', rules)).toBe('26CS001')
    expect(normalizeRegisterNumber('26EE001', rules)).toBeNull()
  })
  it('take any sensible form when no pattern is set', () => expect(normalizeRegisterNumber('U-2026/0042')).toBe('U-2026/0042'))
  it('do not lock people out when JavaScript cannot read the pattern', () => expect(normalizeRegisterNumber('26CS001', { ...rules, register_number_pattern: '(' })).toBe('26CS001'))
  it('map to college addresses and back', () => {
    expect(collegeEmailForRegisterNumber('26CS001', rules)).toBe('26cs001@college.edu')
    expect(registerNumberFromCollegeEmail('26CS001@college.edu', rules)).toBe('26CS001')
    expect(registerNumberFromCollegeEmail('26cs001@college.edu.evil.com', rules)).toBeNull()
    expect(registerNumberFromCollegeEmail('someone@college.edu', rules)).toBeNull()
  })
})

describe('roster rows', () => {
  it('need a name and a number, but no address yet', () => {
    expect(normalizeRosterStudent({ name: 'One', reg_no: '26cs001' }, rules)).toMatchObject({ name: 'One', reg_no: '26CS001' })
    expect(normalizeRosterStudent({ name: '', reg_no: '26cs001' }, rules)).toBeNull()
    expect(normalizeRosterStudent({ name: 'One' }, rules)).toBeNull()
  })
  it('match sections in any case and drop unknown ones', () => {
    expect(normalizeRosterStudent({ name: 'One', reg_no: '26cs001', section: 'b' }, rules)?.section).toBe('B')
    expect(normalizeRosterStudent({ name: 'One', reg_no: '26cs001', section: 'Z' }, rules)?.section).toBeUndefined()
  })
  it('keep other addresses without repeating the main one', () => {
    expect(normalizeRosterStudent({ name: 'One', reg_no: '26cs001', personal_email: 'a@example.com', alternate_personal_email: ' B@Example.com / a@example.com ' }, rules)?.alternate_personal_emails).toEqual(['b@example.com'])
  })
})
