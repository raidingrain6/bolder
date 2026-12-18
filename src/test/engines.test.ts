import { describe, expect, it } from 'vitest'
import { CHALLENGES, LEVELS, challengeById } from '../content/ladder'
import { LESSONS, LESSON_ORDER } from '../content/lessons'
import { TOPICS } from '../content/conversation'
import { SOURCES } from '../content/citations'
import {
  exposureXP, fearPlan, generatePlan, levelForSuds, levelForXP, levelThreshold, resolveChallenge, streaks, suggestion, unlockedLevel,
} from '../lib/engines'
import type { ExposureLog, Fear } from '../lib/types'

const day = (n: number) => new Date(2026, 11, n, 12)

function log(p: Partial<ExposureLog>): ExposureLog {
  return {
    id: Math.random().toString(36), date: day(1).toISOString(), ref: 'ladder:L1-1', title: 't', domain: 'conversation', level: 1,
    prediction: '', predictionConfidence: 50, anxietyBefore: 5, completed: true, peakAnxiety: 5, anxietyAfter: 3, confidenceAfter: 5,
    whatHappened: '', outcome: 'didNotHappen', droppedSafety: [], learned: '', xp: 0, ...p,
  }
}

function fear(p: Partial<Fear>): Fear {
  return { id: Math.random().toString(36), title: 'f', notes: '', domain: 'conversation', initialSuds: 50, currentSuds: 50, timesPracticed: 0, mastered: false, createdAt: day(1).toISOString(), ...p }
}

describe('content integrity', () => {
  it('has 10 ladder levels with 4 challenges each and unique ids', () => {
    expect(LEVELS).toHaveLength(10)
    expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(CHALLENGES.length)
    for (const l of LEVELS) expect(CHALLENGES.filter((c) => c.level === l.level).length).toBeGreaterThanOrEqual(4)
  })
  it('every cited source exists', () => {
    const cited = [...LESSONS.flatMap((l) => l.sources), ...TOPICS.flatMap((t) => t.sources)]
    for (const s of cited) expect((SOURCES as Record<string, unknown>)[s.id], s.id).toBeDefined()
  })
  it('includes the 7 required lessons and 13 conversation topics', () => {
    for (const id of ['what-is-social-anxiety', 'avoidance-trap', 'exposure', 'confidence-action', 'habits', 'negative-thinking', 'overthinking']) {
      expect(LESSON_ORDER).toContain(id)
    }
    expect(TOPICS).toHaveLength(13)
  })
})

describe('gentle streaks', () => {
  it('keeps the streak through a one-day gap', () => {
    expect(streaks([day(1), day(2), day(4), day(5)], day(5)).current).toBe(4)
  })
  it('breaks after a gap of three or more days', () => {
    expect(streaks([day(1), day(2), day(6)], day(6))).toEqual({ current: 1, longest: 2 })
  })
  it('is zero when the last practice was long ago', () => {
    expect(streaks([day(1)], day(10)).current).toBe(0)
  })
})

describe('exposure ladder', () => {
  it('unlocks the next level after 2 different completed challenges', () => {
    expect(unlockedLevel([])).toBe(1)
    expect(unlockedLevel([log({ ref: 'ladder:L1-1' }), log({ ref: 'ladder:L1-1' })])).toBe(1) // same challenge twice
    expect(unlockedLevel([log({ ref: 'ladder:L1-1' }), log({ ref: 'ladder:L1-2' })])).toBe(2)
  })
  it('does not count partial attempts toward unlocking', () => {
    expect(unlockedLevel([log({ ref: 'ladder:L1-1' }), log({ ref: 'ladder:L1-2', completed: false })])).toBe(1)
  })
  it('steps back a level after repeated very hard attempts', () => {
    const hard = [log({ level: 3, peakAnxiety: 9, date: day(2).toISOString() }), log({ level: 3, completed: false, date: day(3).toISOString() })]
    expect(suggestion(3, hard)).toEqual({ kind: 'consolidate', level: 2 })
    expect(suggestion(3, [log({ level: 3 })])).toEqual({ kind: 'stretch', level: 3 })
  })
})

describe('fear hierarchy', () => {
  it('orders by distress and marks the easiest unmastered fear active', () => {
    const plan = fearPlan([fear({ title: 'hard', currentSuds: 80 }), fear({ title: 'done', currentSuds: 10, mastered: true }), fear({ title: 'easy', currentSuds: 30 })])
    expect(plan.map((p) => [p.fear.title, p.status])).toEqual([['done', 'mastered'], ['easy', 'active'], ['hard', 'upcoming']])
  })
  it('maps SUDS to ladder levels 1–10', () => {
    expect([levelForSuds(0), levelForSuds(25), levelForSuds(100)]).toEqual([1, 3, 10])
  })
  it('resolves a fear into a personal challenge', () => {
    const f = fear({ title: 'Speak in class', currentSuds: 60 })
    expect(resolveChallenge(`fear:${f.id}`, [f])).toMatchObject({ title: 'Speak in class', level: 6, personal: true })
  })
})

describe('XP', () => {
  it('rewards attempts and scales with difficulty', () => {
    expect(exposureXP(false, 9)).toBe(10)
    expect(exposureXP(true, 1)).toBe(25)
    expect(exposureXP(true, 5)).toBe(45)
  })
  it('uses rising level thresholds', () => {
    expect([levelThreshold(1), levelThreshold(2), levelThreshold(3)]).toEqual([0, 100, 300])
    expect([levelForXP(0), levelForXP(99), levelForXP(100), levelForXP(300)]).toEqual([1, 1, 2, 3])
  })
})

describe('daily plan', () => {
  const base = { suggestedLevel: 3, lessonsRead: new Set<string>(), recentRefs: [], focusDomains: new Set<never>() }
  it('is deterministic for a given day', () => {
    expect(generatePlan({ ...base, date: day(5) })).toEqual(generatePlan({ ...base, date: day(5) }))
  })
  it('picks a challenge at the suggested level and the first unread lesson', () => {
    const p = generatePlan({ ...base, date: day(5) })
    expect(challengeById(p.challengeRef.replace('ladder:', ''))?.level).toBe(3)
    expect(p.lessonId).toBe(LESSON_ORDER[0])
  })
  it('alternates in the active fear on even days', () => {
    const refs = [day(5), day(6)].map((date) => generatePlan({ ...base, date, activeFear: { id: 'x', level: 4 } }).challengeRef)
    expect(refs).toContain('fear:x')
    expect(refs.some((r) => r.startsWith('ladder:'))).toBe(true)
  })
})
