import { describe, expect, it } from 'vitest'
import { calendarFile } from '@/lib/calendar'
import { isOpen, payText, practiceFor, roundSteps, statusText, timeLeft } from '@/lib/placements'
import { checkResume, emptyEntry, emptyResume, lines, readResume, safeLink } from '@/lib/resume'
import { answerOrder } from '@/lib/shuffle'
import { INTERVIEW_QUESTIONS, questionsFor } from '@/content/interview-questions'

const now = Date.parse('2026-01-10T10:00:00Z')

describe('company visits', () => {
  it('close at the deadline', () => {
    expect(isOpen({ status: 'open', apply_by: '2026-01-10T10:01:00Z' }, now)).toBe(true)
    expect(isOpen({ status: 'open', apply_by: '2026-01-10T09:59:00Z' }, now)).toBe(false)
    expect(isOpen({ status: 'open', apply_by: null }, now)).toBe(true)
    expect(isOpen({ status: 'closed', apply_by: null }, now)).toBe(false)
  })
  it('say how much time is left', () => {
    expect(timeLeft('2026-01-10T10:30:00Z', now)).toBe('30 minutes left')
    expect(timeLeft('2026-01-10T11:00:00Z', now)).toBe('1 hour left')
    expect(timeLeft('2026-01-13T10:00:00Z', now)).toBe('3 days left')
    expect(timeLeft('2026-01-09T10:00:00Z', now)).toBe('')
    expect(timeLeft('2026-02-09T10:00:00Z', now)).toBe('')
  })
  it('show where a student stands', () => {
    const rounds = [{ name: 'Test' }, { name: 'Interview' }, { name: 'HR' }]
    expect(roundSteps(rounds, undefined)).toEqual(['later', 'later', 'later'])
    expect(roundSteps(rounds, { status: 'applied', round: 0 })).toEqual(['later', 'later', 'later'])
    expect(roundSteps(rounds, { status: 'in_progress', round: 2 })).toEqual(['done', 'now', 'later'])
    expect(roundSteps(rounds, { status: 'not_selected', round: 2 })).toEqual(['done', 'stopped', 'later'])
    expect(roundSteps(rounds, { status: 'selected', round: 3 })).toEqual(['done', 'done', 'done'])
    expect(statusText({ status: 'in_progress', round: 2 }, rounds).label).toBe('Interview')
  })
  it('name the pay and what to practise', () => {
    expect(payText({ pay: 6.5, package_band: 'bonus' }, 'LPA')).toBe('6.5 LPA, bonus')
    expect(payText({ pay: null, package_band: null }, 'LPA')).toBe('')
    expect(practiceFor('Coding round')?.href).toBe('/student/codebox')
    expect(practiceFor('Aptitude test')?.href).toBe('/student/train/sprint')
    expect(practiceFor('HR interview')?.href).toContain('kind=hr')
    expect(practiceFor('Technical interview')?.href).toContain('kind=technical')
    expect(practiceFor('Lunch')).toBeNull()
  })
  it('go into a calendar', () => {
    const file = calendarFile([{ id: '1', title: 'Test, Acme; day', at: '2026-01-10T10:00:00Z', place: `Lab ${'é'.repeat(80)}` }], new Date(now))
    expect(file).toContain('DTSTART:20260110T100000Z\r\nDTEND:20260110T110000Z')
    expect(file).toContain('SUMMARY:Test\\, Acme\\; day')
    for (const line of file.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })
})

describe('resumes', () => {
  it('survive damaged data', () => {
    expect(readResume(null)).toEqual(emptyResume())
    expect(readResume({ name: 5, projects: [null, { title: 'A' }], links: 'x' })).toMatchObject({ name: '', links: [], projects: [emptyEntry(), { ...emptyEntry(), title: 'A' }] })
  })
  it('never contain a dangerous link', () => {
    expect(safeLink('javascript:alert(1)')).toBeUndefined()
    expect(safeLink('github.com/asha')).toBe('https://github.com/asha')
    expect(safeLink('https://example.org/a')).toBe('https://example.org/a')
  })
  it('are checked for what recruiters look for', () => {
    expect(checkResume(emptyResume()).some((check) => check.done)).toBe(false)
    const project = { ...emptyEntry(), title: 'Bus tracker', points: `• Built an app that 120 students used every single day of the term\n- Wrote tests for every page and reduced the loading time by half` }
    const done = checkResume({
      ...emptyResume(), name: 'Asha', email: 'a@b.c', phone: '98765 43210', links: ['github.com/a'], education: [{ ...emptyEntry(), title: 'MCA', place: 'College', dates: '2024 - 2026' }],
      skills: [{ group: 'L', items: 'Java, Python, SQL, C, HTML, CSS' }], projects: [project, project], achievements: 'First prize among forty teams at the coding event of our college',
    })
    expect(done.filter((check) => !check.done).map((check) => check.id)).toEqual([])
    expect(lines(' • one\n\n- two')).toEqual(['one', 'two'])
  })
})

describe('questions', () => {
  it('spread the right answer over all places', () => {
    const places = [0, 0, 0, 0]
    for (let index = 0; index < 2000; index += 1) places[answerOrder(`question-${index}`, ['w', 'x', 'y', 'z']).indexOf(0)] += 1
    for (const count of places) expect(count).toBeGreaterThan(420)
  })
  it('keep the order where it matters, and stay the same after a reload', () => {
    expect(answerOrder('a', ['x', 'y', 'z', 'All of the above'])).toEqual([0, 1, 2, 3])
    expect(answerOrder('q7', ['1', '2', '3', '4'])).toEqual(answerOrder('q7', ['1', '2', '3', '4']))
  })
  it('make a mixed set for an interview', () => {
    const set = questionsFor('technical', 'some-id')
    expect(set).toHaveLength(8)
    expect(new Set(set).size).toBe(8)
    expect(new Set(set.map((entry) => entry.topic)).size).toBeGreaterThanOrEqual(6)
    expect(questionsFor('technical', 'some-id')).toEqual(set)
    for (const entry of Object.values(INTERVIEW_QUESTIONS).flat()) expect(entry.look.length).toBeGreaterThan(30)
  })
})
