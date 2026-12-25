import { expect, it } from 'vitest'
import { greetingName } from '@/lib/names'

it.each([['Asha Verma', 'Asha'], ['Dr. Anand Rao', 'Dr. Anand Rao'], ['Prof Leela Roy', 'Prof Leela Roy'], ['Kiran', 'Kiran'], [' Mina  Das ', 'Mina']])('greets %s as %s', (name, expected) => {
  expect(greetingName(name)).toBe(expected)
})
