import { describe, expect, it } from 'vitest'
import { PROGRAMS, findProgramStep } from '../content/programs'
import { lessonById } from '../content/lessons'
import { generatePlan, resolveChallenge, unlockedLevel } from '../lib/engines'
import { programRef, stageStatus } from '../lib/program'
import type { ExposureLog, ProgramState } from '../lib/types'

const day = (n: number) => new Date(2026, 11, n, 12)
const state = (p: Partial<ProgramState> = {}): ProgramState => ({
  id: 'speak-up', startedAt: day(1).toISOString(), stage: 0, stageStartedAt: day(1).toISOString(), checkins: [{ date: day(1).toISOString(), suds: 60, stage: 0 }], ...p,
})
function log(stepId: string, n: number, p: Partial<ExposureLog> = {}): ExposureLog {
  return {
    id: `${stepId}-${n}`, date: day(n).toISOString(), ref: programRef('speak-up', stepId), title: 't', domain: 'work', level: 1,
    prediction: '', predictionConfidence: 50, anxietyBefore: 5, completed: true, peakAnxiety: 5, anxietyAfter: 3, confidenceAfter: 5,
    whatHappened: '', outcome: 'didNotHappen', droppedSafety: [], learned: '', xp: 0, ...p,
  }
}

describe('programme content', () => {
  it('every stage has 3 steps, a real lesson, and unique step ids', () => {
    for (const p of PROGRAMS) {
      expect(p.stages.length).toBeGreaterThanOrEqual(4)
      const ids = p.stages.flatMap((s) => s.steps.map((x) => x.id))
      expect(new Set(ids).size).toBe(ids.length)
      for (const s of p.stages) {
        expect(s.steps).toHaveLength(3)
        expect(lessonById(s.lessonId), `${p.id}: ${s.lessonId}`).toBeDefined()
      }
    }
  })
  it('programme steps resolve as challenges', () => {
    expect(findProgramStep('speak-up/su3c')?.stageIndex).toBe(2)
    expect(resolveChallenge(programRef('speak-up', 'su3c'), [])).toMatchObject({ level: 5, program: { stage: 3, stages: 5 } })
  })
})

describe('programme pacing', () => {
  it('starts on the first step and is not ready yet', () => {
    const s = stageStatus(state(), [], day(1))!
    expect(s.ready).toBe(false)
    expect(s.nextStep.id).toBe('su1a')
  })
  it('suggests the least-practised step next', () => {
    expect(stageStatus(state(), [log('su1a', 2)], day(2))!.nextStep.id).toBe('su1b')
  })
  it('is ready after 3 practices across 2 or more steps', () => {
    const s = stageStatus(state(), [log('su1a', 2), log('su1a', 3), log('su1b', 4)], day(4))!
    expect(s.ready).toBe(true)
    expect(stageStatus(state(), [log('su1a', 2), log('su1a', 3), log('su1a', 4)], day(4))!.ready).toBe(false)
  })
  it('suggests staying when recent attempts were very hard', () => {
    const logs = [log('su1a', 2), log('su1b', 3, { peakAnxiety: 9 }), log('su1c', 4, { completed: false })]
    const s = stageStatus(state(), logs, day(4))!
    expect(s.struggling).toBe(true)
    expect(s.ready).toBe(false)
    expect(s.nextStep.id).toBe('su1a')
  })
  it('offers a warm-up from the previous stage after 5+ days away', () => {
    const st = state({ stage: 1, stageStartedAt: day(3).toISOString() })
    expect(stageStatus(st, [log('su1a', 3)], day(5))!.warmUp).toBeUndefined()
    expect(stageStatus(st, [log('su1a', 3)], day(9))!.warmUp?.id).toBe('su1a')
  })
  it('makes the programme step today’s challenge', () => {
    const plan = generatePlan({ date: day(5), suggestedLevel: 3, lessonsRead: new Set(), recentRefs: [], focusDomains: new Set(),
      programStep: { ref: programRef('speak-up', 'su1b'), level: 1, lessonId: 'attention-outward' } })
    expect(plan.challengeRef).toBe('program:speak-up/su1b')
    expect(plan.lessonId).toBe('attention-outward')
  })
  it('keeps programme practice separate from ladder unlocking', () => {
    expect(unlockedLevel([log('su5a', 2, { level: 9 }), log('su5b', 3, { level: 9 })])).toBe(1)
  })
})
