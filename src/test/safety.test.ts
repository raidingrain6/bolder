import { describe, expect, it } from 'vitest'
import { GREETING, detectDistortions, localReply, type CoachContext } from '../lib/coach'
import { COUNTRIES, crisisMessage, helpFor, isCrisis } from '../lib/safety'

const ctx: CoachContext = { unlockedLevel: 2, suggestedChallenge: 'Ask a shop assistant a question', suggestedLevel: 2, challengesLogged: 3, averageAnxietyDrop: 2 }

describe('crisis detection', () => {
  it.each(['I want to die', 'thinking about suicide', 'I might hurt myself', 'mar jana chahta hun', 'khudkushi'])('flags “%s”', (t) => {
    expect(isCrisis(t)).toBe(true)
  })
  it.each(['this presentation is killing me', 'I died of embarrassment lol', 'nervous about my exam'])('does not flag “%s”', (t) => {
    expect(isCrisis(t)).toBe(false)
  })
})

describe('local helplines', () => {
  it('gives Pakistani emergency numbers for Pakistan', () => {
    const msg = crisisMessage(helpFor('PK'))
    expect(msg).toContain('1122')
    expect(msg).toContain('15')
  })
  it('falls back to findahelpline for unknown countries', () => {
    expect(JSON.stringify(helpFor('OTHER'))).toContain('findahelpline')
  })
  it('every country has an emergency number', () => {
    for (const c of COUNTRIES) expect(c.emergency.length, c.code).toBeGreaterThan(0)
  })
})

describe('on-device coach', () => {
  it('spots mind reading and fortune telling', () => {
    expect(detectDistortions('everyone will think I am boring')).toContain('mindReading')
    expect(detectDistortions("they’ll laugh at me")).toContain('fortuneTelling')
  })
  it('never promises anxiety will go away', () => {
    const reply = localReply('promise me my anxiety will go away forever', ctx, 0).toLowerCase()
    expect(reply).toContain('no one can promise')
  })
  it('always replies with something', () => {
    for (const t of ['hi', 'asdf', 'suggest a challenge', 'I feel awkward', 'not motivated']) expect(localReply(t, ctx, 1).length).toBeGreaterThan(20)
    expect(GREETING.length).toBeGreaterThan(0)
  })
})

describe('honest, not agreeable', () => {
  const cases: [string, string][] = [
    ['did they like me? tell me they did', 'can’t know'],
    ['I will wait until I feel confident before I speak in class', 'after doing'],
    ['I think I will just skip it and make an excuse', 'avoidance trap'],
    ['I need a drink first to relax at parties', 'safety behaviours'],
    ['is power posing the quick fix?', 'doesn’t support quick fixes'],
  ]
  it.each(cases)('“%s” gets a gentle correction', (text, expected) => {
    expect(localReply(text, ctx, 0)).toContain(expected)
  })
})
