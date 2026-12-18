// Programme pacing. Rules, in plain words:
//  • A stage is "ready" after 3 completed practices covering at least 2 of its steps, as long as
//    recent attempts weren't overwhelming. Repetition with variation is what makes exposure learning
//    stick (Craske et al. 2014).
//  • Moving on is always the user's choice. Bolder suggests; it never advances or demotes on its own.
//  • If 2 of the last 3 attempts were very hard (peak anxiety ≥ 8, or not finished), it suggests
//    staying a little longer or doing a smaller version. That's consolidation, not failure.
//  • After 5+ days away, it offers a warm-up step from the previous stage. Fear often comes back a
//    little after a break ("return of fear"), and a familiar step rebuilds momentum gently.
//  • Missing days never costs anything.

import { findProgramStep, programById, type Program, type ProgramStep } from '../content/programs'
import type { ExposureLog, ProgramState } from './types'
import { daysBetween } from './util'

export const STAGE_PRACTICES = 3
export const STAGE_DISTINCT = 2
export const WARM_UP_AFTER_DAYS = 5

export const programRef = (programId: string, stepId: string) => `program:${programId}/${stepId}`

/** Ladder-equivalent difficulty of a stage, used for XP: stages climb 1, 3, 5, 7, 9. */
export const stageLevel = (stageIndex: number) => Math.min(10, 1 + stageIndex * 2)

export interface StageStatus {
  program: Program
  stageIndex: number
  isLastStage: boolean
  practices: number // completed practices in this stage
  distinct: number
  ready: boolean
  struggling: boolean
  nextStep: ProgramStep
  warmUp?: ProgramStep
  daysAway: number
  counts: Record<string, number> // completed practices per step id
}

function stageOf(log: ExposureLog, programId: string): number | null {
  if (!log.ref.startsWith(`program:${programId}/`)) return null
  return findProgramStep(log.ref.slice('program:'.length))?.stageIndex ?? null
}

export function stageStatus(state: ProgramState, logs: ExposureLog[], now: Date): StageStatus | null {
  const program = programById(state.id)
  if (!program) return null
  const stageIndex = Math.min(state.stage, program.stages.length - 1)
  const stage = program.stages[stageIndex]
  const mine = logs.filter((l) => l.date >= state.startedAt && stageOf(l, program.id) !== null)
  const inStage = mine.filter((l) => stageOf(l, program.id) === stageIndex).sort((a, b) => b.date.localeCompare(a.date))
  const completed = inStage.filter((l) => l.completed)

  const counts: Record<string, number> = Object.fromEntries(stage.steps.map((s) => [s.id, 0]))
  for (const l of completed) {
    const id = l.ref.split('/')[1]
    if (id in counts) counts[id]++
  }
  const distinct = Object.values(counts).filter((n) => n > 0).length

  const recent = inStage.slice(0, 3)
  const struggling = recent.length >= 2 && recent.filter((l) => l.peakAnxiety >= 8 || !l.completed).length >= 2
  const ready = completed.length >= STAGE_PRACTICES && distinct >= STAGE_DISTINCT && !struggling

  // Next step: when it's been hard, the gentlest step (the first); otherwise the least-practised one.
  const nextStep = struggling ? stage.steps[0] : [...stage.steps].sort((a, b) => counts[a.id] - counts[b.id])[0]

  const last = mine.reduce<string | null>((acc, l) => (acc && acc > l.date ? acc : l.date), null)
  const daysAway = daysBetween(new Date(last ?? state.stageStartedAt), now)
  const warmUp = daysAway >= WARM_UP_AFTER_DAYS && stageIndex > 0 ? program.stages[stageIndex - 1].steps[0] : undefined

  return {
    program, stageIndex, isLastStage: stageIndex === program.stages.length - 1,
    practices: completed.length, distinct, ready, struggling, nextStep, warmUp, daysAway, counts,
  }
}

/** One gentle line for the Today card and the programme screen. */
export function statusMessage(s: StageStatus): string {
  if (s.warmUp) return 'Welcome back. After a break, fear often feels a little stronger again. That’s normal and usually settles quickly, so today’s step is a warm-up from the last stage.'
  if (s.struggling) return 'These steps have felt hard lately. That’s useful information, not failure. Stay here a bit longer, or try the smaller version of a step.'
  if (s.ready && s.isLastStage) return 'You’ve practised every stage. You can finish the programme whenever it feels right, or keep practising.'
  if (s.ready) return `You’ve practised this stage ${s.practices} times. Ready for the next stage? Only if it feels right; staying longer is fine too.`
  const left = Math.max(0, STAGE_PRACTICES - s.practices)
  return left > 0
    ? `${s.practices} of ${STAGE_PRACTICES} practices in this stage. Most people practise 3–4 days a week, but any pace works.`
    : `Try a different step from this stage to round it off.`
}
