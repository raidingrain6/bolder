// Offline-first storage: one JSON document in localStorage, exposed through a tiny external store.
// For signed-in accounts, lib/cloud/sync.ts copies each saved change to the account (see onSaved).

import { useSyncExternalStore } from 'react'
import { ACHIEVEMENTS } from '../content/achievements'
import { challengeById } from '../content/ladder'
import {
  computeStats, emptyDone, exposureXP, generatePlan, ladderRef, levelTitle, planComplete,
  planInputFor, programStepFor, unlockedLevel, type Stats,
} from './engines'
import type { AppData, CalmSession, CoachMessage, ExposureLog, Fear, PeerCallLog, PlanItem, Profile, Settings, ThoughtRecord } from './types'
import { addDays, dayKey, uid } from './util'
import { autoOpenAccountId, createAccount, dataKey, migrateLegacy, readIndex, removeAccount, setSession } from './accounts'

export function defaultSettings(): Settings {
  return {
    theme: 'dark', accent: 'blossom', haptics: true, reduceCelebrations: false, country: 'auto',
    coachMode: 'local', cloudConsent: false, coachModel: 'claude-haiku-5-5', ownApiKey: '',
  }
}

export function defaultProfile(): Profile {
  return {
    name: '', goals: [], baselineAnxiety: 6, baselineConfidence: 4, remindersEnabled: false, reminderTime: '18:30',
    intention: '', createdAt: new Date().toISOString(), unlockedLevel: 1, lastCelebratedLevel: 1,
  }
}

export function emptyData(): AppData {
  return {
    version: 1, onboarded: false, profile: defaultProfile(), logs: [], records: [], fears: [], plans: {},
    coach: [], lessonsRead: {}, calm: [], achievements: {}, settings: defaultSettings(),
  }
}

function load(id: string): AppData {
  try {
    const raw = localStorage.getItem(dataKey(id))
    if (!raw) return emptyData()
    const parsed = JSON.parse(raw) as Partial<AppData>
    const base = emptyData()
    return {
      ...base, ...parsed,
      profile: { ...base.profile, ...parsed.profile },
      // The old default accents were retired in the redesign.
      settings: { ...base.settings, ...parsed.settings, ...(['indigo', 'rose'].includes(parsed.settings?.accent ?? '') ? { accent: 'blossom' } : {}) },
    }
  } catch {
    return emptyData()
  }
}

/** A profile's saved data, or null if this device has none yet. */
export function readStoredData(id: string): AppData | null {
  return localStorage.getItem(dataKey(id)) ? load(id) : null
}

// The open profile. null means nobody is signed in (the sign-in screen shows).
let accountId: string | null = null
let data: AppData = emptyData()
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

type SavedListener = (accountId: string, data: AppData) => void
const savedListeners = new Set<SavedListener>()
/** Called after every local save of the open profile. Used by cloud sync. */
export function onSaved(l: SavedListener): () => void { savedListeners.add(l); return () => { savedListeners.delete(l) } }
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }

function emit() {
  if (accountId) {
    try {
      localStorage.setItem(dataKey(accountId), JSON.stringify(data))
    } catch {
      // Storage full or blocked (e.g. private mode). The app keeps working for this session.
    }
    const id = accountId
    savedListeners.forEach((l) => l(id, data))
  }
  notify()
}

export function getData(): AppData {
  return data
}

/** Apply a change to a copy of the data, then save and notify. */
export function update(mutate: (draft: AppData) => void): void {
  const draft = structuredClone(data)
  mutate(draft)
  draft.updatedAt = new Date().toISOString()
  data = draft
  emit()
}

export function useData(): AppData {
  return useSyncExternalStore(subscribe, () => data)
}

// ---------------------------------------------------------------------------
// Profiles
// ---------------------------------------------------------------------------

export const currentAccountId = () => accountId
export function useAccountId(): string | null {
  return useSyncExternalStore(subscribe, () => accountId)
}

/** A storage key that belongs to the open profile (drafts, reminder bookkeeping…). */
export const scopedKey = (name: string) => `bolder:${name}:${accountId ?? 'none'}`

export function openAccount(id: string): void {
  accountId = id
  data = load(id)
  setSession(id)
  notify()
}

/** Re-read the open profile from storage (after sync brought in a newer copy). */
export function reloadAccount(): void {
  if (!accountId) return
  data = load(accountId)
  notify()
}

export function closeAccount(): void {
  const wasDemo = accountId ? readIndex().accounts.find((a) => a.id === accountId)?.demo : false
  if (accountId && wasDemo) removeAccount(accountId) // demo data is thrown away on exit
  accountId = null
  data = emptyData()
  setSession(null)
  notify()
}

export function deleteCurrentAccount(): void {
  if (!accountId) return
  const id = accountId
  closeAccount()
  removeAccount(id)
}

/** A fresh demo profile, separate from any real profile. Leaving it deletes it. */
export function startDemo(): void {
  for (const a of readIndex().accounts) if (a.demo) removeAccount(a.id)
  const demo = createAccount('Ali', { demo: true })
  openAccount(demo.id)
  loadDemoData()
}

export function isDemo(): boolean {
  return !!(accountId && readIndex().accounts.find((a) => a.id === accountId)?.demo)
}

if (typeof window !== 'undefined') {
  migrateLegacy()
  const id = autoOpenAccountId()
  if (id) { accountId = id; data = load(id); setSession(id) }
  // Keep tabs in sync if the app is open twice.
  window.addEventListener('storage', (e) => {
    if (accountId && e.key === dataKey(accountId)) { data = load(accountId); notify() }
  })
}

// ---------------------------------------------------------------------------
// Celebrations
// ---------------------------------------------------------------------------

export interface Celebration { icon: string; title: string; message: string }
type CelebrationListener = (c: Celebration) => void
const celebrationListeners = new Set<CelebrationListener>()

export function onCelebrate(l: CelebrationListener): () => void {
  celebrationListeners.add(l)
  return () => { celebrationListeners.delete(l) }
}


// Rewards: a quick petal burst after any finished activity (see RewardLayer). Not shown with reduced celebrations.
type RewardListener = (xp: number) => void
const rewardListeners = new Set<RewardListener>()
export function onReward(l: RewardListener): () => void {
  rewardListeners.add(l)
  return () => { rewardListeners.delete(l) }
}
function reward(xp: number): void {
  if (data.settings.reduceCelebrations) return
  rewardListeners.forEach((l) => l(xp))
}

export function celebrate(c: Celebration): void {
  if (data.settings.reduceCelebrations) return
  celebrationListeners.forEach((l) => l(c))
}

/**
 * Recompute progress after any activity: unlock ladder levels (never re-lock), record new
 * achievements and detect level-ups. Celebrates the most meaningful thing that happened.
 */
export function refresh(silent = false): Stats {
  const before = data
  let celebration: Celebration | null = null
  update((d) => {
    const ladder = unlockedLevel(d.logs)
    if (ladder > d.profile.unlockedLevel) {
      celebration = { icon: '🔓', title: `Level ${ladder} unlocked`, message: 'Your practice opened a new step on the ladder. Take it at your own pace.' }
      d.profile.unlockedLevel = ladder
    }
    const stats = computeStats(d)
    if (stats.level > d.profile.lastCelebratedLevel) {
      celebration ??= { icon: '⭐', title: `Level ${stats.level}: ${levelTitle(stats.level)}`, message: 'Every attempt counted toward this.' }
      d.profile.lastCelebratedLevel = stats.level
    }
    for (const a of ACHIEVEMENTS) {
      if (!d.achievements[a.id] && a.unlocked(stats)) {
        d.achievements[a.id] = new Date().toISOString()
        celebration ??= { icon: a.icon, title: a.title, message: a.detail }
      }
    }
  })
  if (celebration && before.onboarded && !silent) celebrate(celebration)
  return computeStats(data)
}

// ---------------------------------------------------------------------------
// Daily plan
// ---------------------------------------------------------------------------

export function ensureTodayPlan(now: Date = new Date()): void {
  const key = dayKey(now)
  const existing = data.plans[key]
  // If today's plan points to a fear that was deleted, rebuild just the challenge.
  const broken = existing && existing.challengeRef.startsWith('fear:')
    && !data.fears.some((f) => `fear:${f.id}` === existing.challengeRef)
  if (existing && !broken) return
  update((d) => {
    const plan = generatePlan(planInputFor(d, now))
    if (broken && existing) {
      const fallback = generatePlan({ ...planInputFor(d, now), activeFear: undefined })
      d.plans[key] = { ...existing, challengeRef: fallback.challengeRef, challengeLevel: fallback.challengeLevel }
    } else {
      d.plans[key] = { ...plan, done: emptyDone(), reflectionText: '' }
    }
  })
}

export function markPlanItem(item: PlanItem, done = true, reflectionText?: string): void {
  const key = dayKey()
  const wasComplete = data.plans[key] ? planComplete(data.plans[key]) : false
  update((d) => {
    const plan = d.plans[key]
    if (!plan) return
    plan.done[item] = done
    if (reflectionText !== undefined) plan.reflectionText = reflectionText
  })
  const nowComplete = data.plans[key] ? planComplete(data.plans[key]) : false
  if (done) reward(10)
  refresh()
  if (!wasComplete && nowComplete) {
    celebrate({ icon: '🎉', title: 'Today’s plan complete', message: 'Five small steps, done. That’s how confidence is built.' })
  }
}

// ---------------------------------------------------------------------------
// Activities
// ---------------------------------------------------------------------------

export function logExposure(entry: Omit<ExposureLog, 'id' | 'date' | 'xp'>, newSuds?: number): void {
  update((d) => {
    d.logs.push({ ...entry, id: uid(), date: new Date().toISOString(), xp: exposureXP(entry.completed, entry.level) })
    if (entry.ref.startsWith('fear:')) {
      const fear = d.fears.find((f) => `fear:${f.id}` === entry.ref)
      if (fear) {
        fear.timesPracticed += 1
        if (newSuds !== undefined) fear.currentSuds = newSuds
      }
    }
    const plan = d.plans[dayKey()]
    if (plan && plan.challengeRef === entry.ref) plan.done.challenge = true
  })
  reward(exposureXP(entry.completed, entry.level))
  refresh()
}

// ---------------------------------------------------------------------------
// Guided programmes
// ---------------------------------------------------------------------------

/** Point today's challenge at the programme, unless today's challenge is already done. */
function retargetToday(d: AppData, now = new Date()) {
  const plan = d.plans[dayKey(now)]
  const step = programStepFor(d, now)
  if (plan && !plan.done.challenge) {
    if (step) { plan.challengeRef = step.ref; plan.challengeLevel = step.level }
    else {
      const fallback = generatePlan({ ...planInputFor(d, now), programStep: undefined })
      plan.challengeRef = fallback.challengeRef
      plan.challengeLevel = fallback.challengeLevel
    }
  }
}

export function startProgram(id: string, suds: number): void {
  update((d) => {
    const now = new Date().toISOString()
    if (d.program) d.pastPrograms = [...(d.pastPrograms ?? []), d.program]
    d.program = { id, startedAt: now, stage: 0, stageStartedAt: now, checkins: [{ date: now, suds, stage: 0 }] }
    retargetToday(d)
  })
  refresh()
}

/** Move on (or finish, on the last stage). Always the user's choice. */
export function advanceProgram(suds: number, stageCount: number): void {
  update((d) => {
    if (!d.program) return
    const now = new Date().toISOString()
    const nextStage = d.program.stage + 1
    d.program.checkins.push({ date: now, suds, stage: Math.min(nextStage, stageCount - 1) })
    if (nextStage >= stageCount) d.program.finishedAt = now
    else { d.program.stage = nextStage; d.program.stageStartedAt = now }
    retargetToday(d)
  })
  refresh()
}

export function leaveProgram(): void {
  update((d) => {
    if (!d.program) return
    d.pastPrograms = [...(d.pastPrograms ?? []), d.program]
    delete d.program
    retargetToday(d)
  })
}

export function saveRecord(record: Omit<ThoughtRecord, 'id' | 'date'>): void {
  update((d) => { d.records.unshift({ ...record, id: uid(), date: new Date().toISOString() }) })
  reward(10)
  refresh()
}

export function deleteRecord(id: string): void {
  update((d) => { d.records = d.records.filter((r) => r.id !== id) })
}

export function saveFear(fear: Partial<Fear> & { title: string }): string {
  let savedId = fear.id ?? ''
  update((d) => {
    const existing = fear.id ? d.fears.find((f) => f.id === fear.id) : undefined
    if (existing) Object.assign(existing, fear)
    else {
      const suds = fear.currentSuds ?? fear.initialSuds ?? 50
      savedId = uid()
      d.fears.push({
        createdAt: new Date().toISOString(), notes: '', domain: 'conversation', timesPracticed: 0, mastered: false,
        ...fear, id: savedId, initialSuds: fear.initialSuds ?? suds, currentSuds: suds,
      })
    }
  })
  refresh()
  return savedId
}

export function deleteFear(id: string): void {
  update((d) => { d.fears = d.fears.filter((f) => f.id !== id) })
  ensureTodayPlan()
}

export function markLessonRead(id: string): void {
  if (data.lessonsRead[id]) return
  update((d) => {
    d.lessonsRead[id] = new Date().toISOString()
    const plan = d.plans[dayKey()]
    if (plan && plan.lessonId === id) plan.done.lesson = true
  })
  reward(8)
  refresh()
}

export function logCalm(session: Omit<CalmSession, 'id' | 'date'>): void {
  update((d) => { d.calm.push({ ...session, id: uid(), date: new Date().toISOString() }) })
  reward(6)
  refresh()
}

export function logPeerCall(c: Omit<PeerCallLog, 'id' | 'date'>): string {
  const id = uid()
  update((d) => { d.peerCalls = [...(d.peerCalls ?? []), { ...c, id, date: new Date().toISOString() }] })
  refresh()
  return id
}

export function addCoachMessage(m: Omit<CoachMessage, 'id' | 'date'>): void {
  update((d) => {
    d.coach.push({ ...m, id: uid(), date: new Date().toISOString() })
    if (d.coach.length > 200) d.coach = d.coach.slice(-200)
  })
}

export function clearCoach(): void {
  update((d) => { d.coach = [] })
}

export function updateSettings(patch: Partial<Settings>): void {
  update((d) => { d.settings = { ...d.settings, ...patch } })
}

export function updateProfile(patch: Partial<Profile>): void {
  update((d) => { d.profile = { ...d.profile, ...patch } })
}

export function resetAll(): void {
  data = emptyData()
  emit()
}

export function exportData(): string {
  const { settings, ...rest } = data
  // Never export the user's own API key.
  return JSON.stringify({ exportedAt: new Date().toISOString(), ...rest, settings: { ...settings, ownApiKey: settings.ownApiKey ? '(hidden)' : '' } }, null, 2)
}

// ---------------------------------------------------------------------------
// Demo data: a believable four-week story, so people can explore the charts right away.
// ---------------------------------------------------------------------------

export function loadDemoData(): void {
  const now = new Date()
  const script: [number, string, number, number, number, number, ExposureLog['outcome'], boolean][] = [
    [27, 'L1-1', 6, 7, 4, 4, 'didNotHappen', true], [25, 'L1-2', 6, 6, 3, 4, 'didNotHappen', true],
    [23, 'L2-1', 7, 8, 5, 4, 'partly', true], [21, 'L2-2', 6, 7, 4, 5, 'didNotHappen', true],
    [19, 'L3-1', 8, 9, 6, 4, 'partly', false], [18, 'L3-1', 7, 7, 4, 5, 'didNotHappen', true],
    [16, 'L3-2', 6, 6, 3, 6, 'didNotHappen', true], [14, 'L4-1', 7, 7, 4, 6, 'didNotHappen', true],
    [12, 'L4-3', 6, 7, 3, 6, 'didNotHappen', true], [10, 'L5-1', 7, 8, 4, 6, 'partly', true],
    [8, 'L5-2', 6, 6, 3, 7, 'didNotHappen', true], [6, 'L6-3', 7, 7, 3, 7, 'didNotHappen', true],
    [4, 'L6-1', 5, 6, 3, 7, 'didNotHappen', true], [2, 'L6-4', 6, 6, 2, 8, 'didNotHappen', true],
  ]
  update((d) => {
    d.onboarded = true
    d.profile = { ...d.profile, name: d.profile.name || 'Ali', goals: ['conversations', 'strangers', 'work'], baselineAnxiety: 7, baselineConfidence: 3, intention: 'After lunch, I’ll open Bolder and do one small step.' }
    d.logs = script.map(([ago, id, before, peak, after, conf, outcome, completed]) => {
      const c = challengeById(id)!
      const date = addDays(now, -ago)
      date.setHours(13, 0, 0, 0)
      return {
        id: uid(), date: date.toISOString(), ref: ladderRef(id), title: c.title, domain: c.domain, level: c.level,
        prediction: 'They’ll look annoyed and I’ll stumble over my words.', predictionConfidence: 70,
        anxietyBefore: before, completed, peakAnxiety: peak, anxietyAfter: after, confidenceAfter: conf,
        whatHappened: 'They smiled and answered. It was over in seconds.', outcome,
        droppedSafety: c.drop.slice(0, 1), learned: 'People were friendlier than I predicted.', xp: exposureXP(completed, c.level),
      }
    })
    d.records = [{
      id: uid(), date: addDays(now, -9).toISOString(), situation: 'Team meeting: I asked a question and my voice shook.',
      thought: 'Everyone thinks I’m incompetent.', beliefBefore: 80, emotion: 'embarrassed', intensityBefore: 75,
      distortions: ['mindReading', 'overgeneralization'], evidenceFor: 'My voice shook a bit.',
      evidenceAgainst: 'My manager said it was a good question. Two people nodded. Nobody mentioned it afterwards.',
      balancedThought: 'I was nervous and it showed a little, but the question was useful and people responded well.',
      beliefAfter: 30, intensityAfter: 35, outcome: 'Ask one question in next week’s meeting too.',
    }]
    const fear = (title: string, domain: Fear['domain'], suds: number, practiced = 0): Fear => ({
      id: uid(), createdAt: new Date().toISOString(), title, notes: '', domain, initialSuds: suds + practiced * 5,
      currentSuds: suds, timesPracticed: practiced, mastered: false,
    })
    d.fears = [
      fear('Making phone calls', 'assertiveness', 30, 3), fear('Speaking up in class or meetings', 'work', 55, 1),
      fear('Going to a gathering where I know few people', 'groups', 70), fear('Giving a presentation', 'performance', 90),
    ]
    for (const [i, id] of ['what-is-social-anxiety', 'avoidance-trap', 'exposure', 'spotlight', 'negative-thinking'].entries()) {
      d.lessonsRead[id] = addDays(now, -20 + i * 4).toISOString()
    }
    d.calm = [{ id: uid(), date: addDays(now, -5).toISOString(), toolId: 'cyclic-sigh', before: 7, after: 4 }]
    d.profile.unlockedLevel = 1
  })
  ensureTodayPlan()
  refresh(true)
}
