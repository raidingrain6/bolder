// Pure domain logic: stats, streaks, ladder progression, XP, missions, fear hierarchy and the
// daily plan. Everything here is deterministic and unit-tested (src/lib/engines.test.ts).

import { CHALLENGES, MAX_LEVEL, challengeById, challengesAtLevel, type LadderChallenge } from '../content/ladder'
import { LESSONS, LESSON_ORDER } from '../content/lessons'
import { CONVERSATION_PROMPTS, EXERCISES, REFLECTIONS } from '../content/prompts'
import type { AppData, DailyPlan, Domain, ExposureLog, Fear, PlanItem, SafetyBehavior } from './types'
import { GOALS, PLAN_ITEMS } from './types'
import { findProgramStep } from '../content/programs'
import { programRef, stageLevel, stageStatus } from './program'
import { average, dayKey, daysBetween, pick, seeded, startOfDay, startOfMonth, startOfWeek } from './util'

// ---------------------------------------------------------------------------
// Challenge references: "ladder:L3-1" or "fear:<id>"
// ---------------------------------------------------------------------------

export type ChallengeRef = { kind: 'ladder'; id: string } | { kind: 'fear'; id: string } | { kind: 'program'; id: string }

export function parseRef(ref: string): ChallengeRef | null {
  const i = ref.indexOf(':')
  if (i < 0) return null
  const kind = ref.slice(0, i)
  const id = ref.slice(i + 1)
  if (!id) return null
  if (kind === 'ladder') return { kind, id }
  if (kind === 'fear') return { kind, id }
  if (kind === 'program') return { kind, id }
  return null
}

export const ladderRef = (id: string) => `ladder:${id}`
export const fearRef = (id: string) => `fear:${id}`

export interface ResolvedChallenge {
  ref: string
  title: string
  detail: string
  tip: string
  level: number
  domain: Domain
  drop: SafetyBehavior[]
  smaller?: string
  personal: boolean
  mishap: boolean
  /** Set for programme steps: which programme and stage it belongs to. */
  program?: { title: string; stage: number; stages: number }
}

export function resolveLadder(c: LadderChallenge): ResolvedChallenge {
  return {
    ref: ladderRef(c.id), title: c.title, detail: c.detail, tip: c.tip, level: c.level, domain: c.domain,
    drop: c.drop, smaller: c.smaller, personal: false, mishap: !!c.mishap,
  }
}

export function resolveFear(f: Fear): ResolvedChallenge {
  return {
    ref: fearRef(f.id),
    title: f.title,
    detail: f.notes || 'A step from your own fear ladder.',
    tip: VARIATIONS[f.timesPracticed % VARIATIONS.length],
    level: levelForSuds(f.currentSuds),
    domain: f.domain,
    drop: ['monitor', 'keepShort'],
    smaller: 'Do a shorter or easier version first: fewer people, a familiar place, or a friend nearby.',
    personal: true,
    mishap: false,
  }
}

export function resolveChallenge(ref: string, fears: Fear[]): ResolvedChallenge | null {
  const parsed = parseRef(ref)
  if (!parsed) return null
  if (parsed.kind === 'ladder') {
    const c = challengeById(parsed.id)
    return c ? resolveLadder(c) : null
  }
  if (parsed.kind === 'program') {
    const found = findProgramStep(parsed.id)
    if (!found) return null
    const { program, stageIndex, step } = found
    return {
      ref, title: step.title, detail: step.detail, tip: step.tip, level: stageLevel(stageIndex), domain: program.domain,
      drop: step.drop, smaller: 'Make it easier: a quieter time, a familiar place, a shorter version, or a friend nearby.',
      personal: false, mishap: step.title.toLowerCase().includes('on purpose'),
      program: { title: program.title, stage: stageIndex + 1, stages: program.stages.length },
    }
  }
  const f = fears.find((x) => x.id === parsed.id)
  return f ? resolveFear(f) : null
}

// ---------------------------------------------------------------------------
// Streaks (gentle): one missed day is forgiven, two in a row ends the streak.
// ---------------------------------------------------------------------------

export function streaks(practiceDays: Date[], today: Date): { current: number; longest: number } {
  const keys = new Set<string>()
  const days: Date[] = []
  for (const d of practiceDays) {
    const s = startOfDay(d)
    const k = dayKey(s)
    if (!keys.has(k)) { keys.add(k); days.push(s) }
  }
  days.sort((a, b) => a.getTime() - b.getTime())
  if (days.length === 0) return { current: 0, longest: 0 }
  let run = 1
  let longest = 1
  for (let i = 1; i < days.length; i++) {
    run = daysBetween(days[i - 1], days[i]) <= 2 ? run + 1 : 1
    longest = Math.max(longest, run)
  }
  const gap = daysBetween(days[days.length - 1], today)
  return { current: gap <= 2 ? run : 0, longest }
}

// ---------------------------------------------------------------------------
// Ladder progression (graded exposure)
// ---------------------------------------------------------------------------

export const COMPLETIONS_TO_UNLOCK = 2

/** Level N+1 unlocks after 2 *different* completed challenges at level N or harder. */
export function unlockedLevel(logs: ExposureLog[]): number {
  let level = 1
  while (level < MAX_LEVEL) {
    const distinct = new Set(logs.filter((l) => l.completed && l.level >= level && !l.ref.startsWith('program:')).map((l) => l.ref))
    if (distinct.size < COMPLETIONS_TO_UNLOCK) break
    level++
  }
  return level
}

export function progressTowardUnlock(level: number, logs: ExposureLog[]): number {
  return new Set(logs.filter((l) => l.completed && l.level >= level).map((l) => l.ref)).size
}

export type Suggestion =
  | { kind: 'start'; level: 1 }
  | { kind: 'stretch'; level: number }
  | { kind: 'consolidate'; level: number }

/**
 * Suggest the highest unlocked level, unless 2 of the last 3 attempts there were very hard
 * (peak anxiety ≥ 8 or not completed): then step back one level to build steadiness.
 */
export function suggestion(unlocked: number, logs: ExposureLog[]): Suggestion {
  if (logs.length === 0) return { kind: 'start', level: 1 }
  const recent = logs
    .filter((l) => l.level === unlocked && !l.ref.startsWith('program:'))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3)
  const veryHard = recent.filter((l) => l.peakAnxiety >= 8 || !l.completed).length
  if (recent.length >= 2 && veryHard >= 2 && unlocked > 1) return { kind: 'consolidate', level: unlocked - 1 }
  return { kind: 'stretch', level: unlocked }
}

export function suggestionMessage(s: Suggestion): string {
  switch (s.kind) {
    case 'start': return 'Starting gently. Small wins build the evidence that bigger steps are possible.'
    case 'stretch': return 'You’re working at the edge of your comfort zone, where learning happens.'
    case 'consolidate': return 'Your last few challenges were tough, so today’s step is one you’ve already unlocked. Steadiness first, then stretch again.'
  }
}

// ---------------------------------------------------------------------------
// Fear hierarchy
// ---------------------------------------------------------------------------

export const RECOMMENDED_REPS = 3

const VARIATIONS = [
  'Try it in a different place this time.',
  'Try it with a different person.',
  'Stay a little longer than last time.',
  'Drop one safety behaviour you used last time.',
  'Try it at a busier time of day.',
]

export function levelForSuds(suds: number): number {
  return Math.min(MAX_LEVEL, Math.max(1, Math.ceil(suds / 10)))
}

export type FearStatus = 'mastered' | 'active' | 'upcoming'

export function fearPlan(fears: Fear[]): { fear: Fear; status: FearStatus; level: number }[] {
  const ordered = [...fears].sort((a, b) =>
    a.currentSuds === b.currentSuds ? a.createdAt.localeCompare(b.createdAt) : a.currentSuds - b.currentSuds)
  let foundActive = false
  return ordered.map((fear) => {
    let status: FearStatus
    if (fear.mastered) status = 'mastered'
    else if (!foundActive) { status = 'active'; foundActive = true }
    else status = 'upcoming'
    return { fear, status, level: levelForSuds(fear.currentSuds) }
  })
}

export function activeFear(fears: Fear[]): Fear | undefined {
  return fearPlan(fears).find((s) => s.status === 'active')?.fear
}

export function shouldSuggestMastery(f: Fear): boolean {
  return !f.mastered && f.timesPracticed >= RECOMMENDED_REPS && f.currentSuds <= 30
}

// ---------------------------------------------------------------------------
// XP & levels. XP rewards effort (attempts count), never outcomes others control.
// ---------------------------------------------------------------------------

export const XP = { partial: 10, record: 15, lesson: 10, calmPerDay: 5, reflection: 5, fullPlan: 20 }

export function exposureXP(completed: boolean, level: number): number {
  return completed ? 20 + 5 * Math.max(1, level) : XP.partial
}

export function totalXP(d: Pick<AppData, 'logs' | 'records' | 'lessonsRead' | 'calm' | 'plans'>): number {
  const exposure = d.logs.reduce((s, l) => s + exposureXP(l.completed, l.level), 0)
  const calmDays = new Set(d.calm.map((c) => dayKey(new Date(c.date)))).size
  const plans = Object.values(d.plans)
  const reflections = plans.filter((p) => p.done.reflection).length
  const full = plans.filter(planComplete).length
  return exposure + d.records.length * XP.record + Object.keys(d.lessonsRead).length * XP.lesson
    + calmDays * XP.calmPerDay + reflections * XP.reflection + full * XP.fullPlan
}

/** Level L starts at 50·L·(L−1) XP: 0, 100, 300, 600, 1000… */
export const levelThreshold = (level: number) => 50 * level * (level - 1)

export function levelForXP(xp: number): number {
  let level = 1
  while (xp >= levelThreshold(level + 1)) level++
  return level
}

export function levelProgress(xp: number): number {
  const level = levelForXP(xp)
  const lo = levelThreshold(level)
  const hi = levelThreshold(level + 1)
  return (xp - lo) / (hi - lo)
}

const TITLES = ['First Steps', 'Quiet Courage', 'Explorer', 'Conversation Starter', 'Steady Voice',
  'Connector', 'Brave Regular', 'Social Scientist', 'Trailblazer', 'Bold Heart']
export const levelTitle = (level: number) => TITLES[Math.min(level, TITLES.length) - 1]

// ---------------------------------------------------------------------------
// Stats snapshot
// ---------------------------------------------------------------------------

export interface Stats {
  xp: number
  level: number
  unlockedLevel: number
  challenges: number
  completed: number
  partial: number
  predictionsTested: number
  predictionsDisconfirmed: number
  safetyDropped: number
  mishaps: number
  thoughtRecords: number
  lessonsRead: number
  calmSessions: number
  fearsAdded: number
  fearsMastered: number
  plansCompleted: number
  currentStreak: number
  longestStreak: number
  daysThisWeek: number
  highestLevelDone: number
  avgBefore: number | null
  avgAfter: number | null
}

export function practiceDays(d: AppData): Date[] {
  return [
    ...d.logs.map((l) => new Date(l.date)),
    ...d.records.map((r) => new Date(r.date)),
    ...Object.values(d.lessonsRead).map((iso) => new Date(iso)),
    ...d.calm.map((c) => new Date(c.date)),
    ...(d.peerCalls ?? []).map((c) => new Date(c.date)),
    ...Object.values(d.plans).filter((p) => planDoneCount(p) > 0).map((p) => keyToDate(p.dayKey)),
  ]
}

export function computeStats(d: AppData, now: Date = new Date()): Stats {
  const xp = totalXP(d)
  const days = practiceDays(d)
  const { current, longest } = streaks(days, now)
  const weekStart = startOfWeek(now)
  const daysThisWeek = new Set(days.filter((x) => x >= weekStart).map((x) => dayKey(x))).size
  const recent = [...d.logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10)
  return {
    xp,
    level: levelForXP(xp),
    unlockedLevel: Math.max(d.profile.unlockedLevel, unlockedLevel(d.logs)),
    challenges: d.logs.length,
    completed: d.logs.filter((l) => l.completed).length,
    partial: d.logs.filter((l) => !l.completed).length,
    predictionsTested: d.logs.filter((l) => l.prediction.trim()).length,
    predictionsDisconfirmed: d.logs.filter((l) => l.prediction.trim() && l.outcome === 'didNotHappen').length,
    safetyDropped: d.logs.reduce((s, l) => s + l.droppedSafety.length, 0),
    mishaps: d.logs.filter((l) => l.completed && challengeById(parseRef(l.ref)?.id ?? '')?.mishap).length,
    thoughtRecords: d.records.length,
    lessonsRead: Object.keys(d.lessonsRead).length,
    calmSessions: d.calm.length,
    fearsAdded: d.fears.length,
    fearsMastered: d.fears.filter((f) => f.mastered).length,
    plansCompleted: Object.values(d.plans).filter(planComplete).length,
    currentStreak: current,
    longestStreak: longest,
    daysThisWeek,
    highestLevelDone: d.logs.filter((l) => l.completed).reduce((m, l) => Math.max(m, l.level), 0),
    avgBefore: average(recent.map((l) => l.anxietyBefore)),
    avgAfter: average(recent.map((l) => l.anxietyAfter)),
  }
}

// ---------------------------------------------------------------------------
// Weekly missions & monthly milestones (gentle, effort-based, no penalties)
// ---------------------------------------------------------------------------

export interface Mission { id: string; title: string; icon: string; progress: number; target: number }

export function weeklyMissions(d: AppData, now: Date = new Date()): Mission[] {
  const weekStart = startOfWeek(now)
  const inWeek = (iso: string) => new Date(iso) >= weekStart
  const logs = d.logs.filter((l) => inWeek(l.date))
  const days = new Set(practiceDays(d).filter((x) => x >= weekStart).map((x) => dayKey(x))).size
  const rotating: Mission[] = [
    { id: 'record', title: 'Complete a thought record', icon: '📝', progress: d.records.filter((r) => inWeek(r.date)).length, target: 1 },
    { id: 'lessons', title: 'Read 2 lessons', icon: '📚', progress: Object.values(d.lessonsRead).filter(inWeek).length, target: 2 },
    { id: 'drop', title: 'Drop a safety behaviour twice', icon: '🛡️', progress: logs.reduce((s, l) => s + l.droppedSafety.length, 0), target: 2 },
    { id: 'predict', title: 'Test 2 predictions', icon: '🧪', progress: logs.filter((l) => l.prediction.trim()).length, target: 2 },
    { id: 'calm', title: 'Try a Calm Mode tool', icon: '🍃', progress: d.calm.filter((c) => inWeek(c.date)).length, target: 1 },
  ]
  const rand = seeded(`week-${dayKey(weekStart)}`)
  return [
    { id: 'days', title: 'Practise on 3 days', icon: '📅', progress: days, target: 3 },
    { id: 'challenges', title: 'Try 2 challenges', icon: '🪜', progress: logs.length, target: 2 },
    pick(rotating, rand),
  ].map((m) => ({ ...m, progress: Math.min(m.progress, m.target) }))
}

export const MILESTONE_TIERS = [1, 5, 10, 20]

export function monthlyChallenges(d: AppData, now: Date = new Date()): number {
  const start = startOfMonth(now)
  return d.logs.filter((l) => new Date(l.date) >= start).length
}

// ---------------------------------------------------------------------------
// Daily plan
// ---------------------------------------------------------------------------

export interface PlanInput {
  date: Date
  suggestedLevel: number
  activeFear?: { id: string; level: number }
  lessonsRead: Set<string>
  recentRefs: string[]
  focusDomains: Set<Domain>
  /** Today's programme step, when a programme is active: it becomes the day's challenge. */
  programStep?: { ref: string; level: number; lessonId: string }
}

export function dayOrdinal(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
}

/** Deterministic per day: the same inputs on the same date give the same plan. */
export function generatePlan(input: PlanInput): Omit<DailyPlan, 'done' | 'reflectionText'> {
  const key = dayKey(input.date)
  const rand = seeded(`plan-${key}`)

  const unread = LESSON_ORDER.filter((id) => !input.lessonsRead.has(id))
  const stageLesson = input.programStep && !input.lessonsRead.has(input.programStep.lessonId) ? input.programStep.lessonId : undefined
  const lessonId = stageLesson ?? unread[0] ?? pick(LESSONS, rand).id

  let challengeRef: string
  let challengeLevel: number
  if (input.programStep) {
    challengeRef = input.programStep.ref
    challengeLevel = input.programStep.level
  } else if (input.activeFear && dayOrdinal(input.date) % 2 === 0) {
    challengeRef = fearRef(input.activeFear.id)
    challengeLevel = input.activeFear.level
  } else {
    const level = Math.min(Math.max(input.suggestedLevel, 1), MAX_LEVEL)
    const pool = challengesAtLevel(level)
    const fresh = pool.filter((c) => !input.recentRefs.includes(ladderRef(c.id)))
    const candidates = fresh.length ? fresh : pool
    const focused = candidates.filter((c) => input.focusDomains.has(c.domain))
    const chosen = (focused.length ? focused : candidates).length
      ? pick(focused.length ? focused : candidates, rand)
      : CHALLENGES[0]
    challengeRef = ladderRef(chosen.id)
    challengeLevel = chosen.level
  }

  return {
    dayKey: key,
    lessonId,
    challengeRef,
    challengeLevel,
    reflectionId: pick(REFLECTIONS, rand).id,
    exerciseId: pick(EXERCISES, rand).id,
    conversationId: pick(CONVERSATION_PROMPTS, rand).id,
  }
}

export function emptyDone(): Record<PlanItem, boolean> {
  return Object.fromEntries(PLAN_ITEMS.map((i) => [i, false])) as Record<PlanItem, boolean>
}

export const planDoneCount = (p: DailyPlan) => PLAN_ITEMS.filter((i) => p.done[i]).length
export const planComplete = (p: DailyPlan) => planDoneCount(p) === PLAN_ITEMS.length

export function keyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function focusDomains(goals: AppData['profile']['goals']): Set<Domain> {
  return new Set(goals.flatMap((g) => GOALS[g]?.domains ?? []))
}

/** Builds the plan input from stored data (used by the store). */
export function planInputFor(d: AppData, now: Date): PlanInput {
  const unlocked = Math.max(d.profile.unlockedLevel, unlockedLevel(d.logs))
  const s = suggestion(unlocked, d.logs)
  const fear = activeFear(d.fears)
  const recentRefs = [...d.logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((l) => l.ref)
  return {
    date: now,
    suggestedLevel: s.level,
    activeFear: fear ? { id: fear.id, level: levelForSuds(fear.currentSuds) } : undefined,
    lessonsRead: new Set(Object.keys(d.lessonsRead)),
    recentRefs,
    focusDomains: focusDomains(d.profile.goals),
    programStep: programStepFor(d, now),
  }
}

export function programStepFor(d: AppData, now: Date): PlanInput['programStep'] {
  if (!d.program || d.program.finishedAt) return undefined
  const s = stageStatus(d.program, d.logs, now)
  if (!s) return undefined
  const step = s.warmUp ?? s.nextStep
  const stageIndex = s.warmUp ? s.stageIndex - 1 : s.stageIndex
  return { ref: programRef(s.program.id, step.id), level: stageLevel(stageIndex), lessonId: s.program.stages[s.stageIndex].lessonId }
}
