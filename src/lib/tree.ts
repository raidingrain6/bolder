// The growing tree: a picture of effort over time, not a score to protect.
//  • One blossom cluster for each day you practised anything (a challenge, a lesson, a journal entry, Calm Mode…).
//  • A blossom glows when that day's practice showed you something: anxiety came down during a challenge,
//    or the thing you feared didn't happen.
//  • Lanterns appear as your fear ratings (SUDS) fall, on your fear ladder and in programmes.
//  • The tree grows to a new stage only with steady practice AND braver steps, so it can't be rushed.
//  • It never wilts or loses leaves. Skipping days costs nothing.

import { practiceDays } from './engines'
import type { AppData } from './types'
import { dayKey, seeded } from './util'

export interface TreeStage {
  name: string
  blurb: string
  days: number // leaves (practice days) needed
  level?: number // hardest challenge level done, at least this
  orbs?: number // lanterns needed
}

export const TREE_STAGES: TreeStage[] = [
  { name: 'Seed', blurb: 'Something has been planted.', days: 0 },
  { name: 'Sprout', blurb: 'The first green.', days: 1 },
  { name: 'Sapling', blurb: 'Roots are taking hold.', days: 10, level: 2 },
  { name: 'Young tree', blurb: 'The first blossoms open.', days: 21, level: 4 },
  { name: 'Blossom tree', blurb: 'Lanterns have started to glow.', days: 40, level: 5, orbs: 2 },
  { name: 'Elder sakura', blurb: 'Deep roots, a wide pink crown.', days: 70, level: 7, orbs: 5 },
  { name: 'Mythic sakura', blurb: 'A tree people would travel to see.', days: 120, level: 9, orbs: 9 },
]

/** SUDS points (0–100) of improvement per spirit orb. */
export const SUDS_PER_ORB = 15

export interface TreeState {
  stage: number
  leaves: number
  glowingLeaves: number
  /** For each leaf in order (oldest first): does it glow? */
  leafGlow: boolean[]
  orbs: number
  sudsDrop: number
  highestLevel: number
  next?: { stage: TreeStage; needs: { label: string; done: boolean }[] }
  seed: number
}

export function treeState(d: AppData, seedKey = 'bolder'): TreeState {
  const days = [...new Set(practiceDays(d).map((x) => dayKey(x)))].sort()

  const glowDays = new Set(
    d.logs
      .filter((l) => l.anxietyAfter < l.anxietyBefore || (l.prediction.trim() !== '' && l.outcome === 'didNotHappen'))
      .map((l) => dayKey(new Date(l.date))),
  )
  const leafGlow = days.map((k) => glowDays.has(k))

  // How far fear ratings have come down, on the fear ladder and across programmes.
  const fearDrop = d.fears.reduce((s, f) => s + Math.max(0, f.initialSuds - f.currentSuds), 0)
  const programs = [...(d.pastPrograms ?? []), ...(d.program ? [d.program] : [])]
  const programDrop = programs.reduce((s, p) => {
    if (p.checkins.length < 2) return s
    return s + Math.max(0, p.checkins[0].suds - p.checkins[p.checkins.length - 1].suds)
  }, 0)
  const sudsDrop = fearDrop + programDrop
  const orbs = Math.floor(sudsDrop / SUDS_PER_ORB) + d.fears.filter((f) => f.mastered).length

  const highestLevel = d.logs.filter((l) => l.completed).reduce((m, l) => Math.max(m, l.level), 0)

  const meets = (s: TreeStage) => days.length >= s.days && highestLevel >= (s.level ?? 0) && orbs >= (s.orbs ?? 0)
  let stage = 0
  while (stage + 1 < TREE_STAGES.length && meets(TREE_STAGES[stage + 1])) stage++

  const nextStage = TREE_STAGES[stage + 1]
  const next = nextStage && {
    stage: nextStage,
    needs: [
      { label: `${nextStage.days} blossoms (days of practice): you have ${days.length}`, done: days.length >= nextStage.days },
      ...(nextStage.level ? [{ label: `A level ${nextStage.level} challenge or harder`, done: highestLevel >= nextStage.level }] : []),
      ...(nextStage.orbs ? [{ label: `${nextStage.orbs} lanterns: you have ${orbs}`, done: orbs >= nextStage.orbs }] : []),
    ],
  }

  let seed = 0
  for (const c of seedKey) seed = (seed * 31 + c.charCodeAt(0)) >>> 0

  return { stage, leaves: days.length, glowingLeaves: leafGlow.filter(Boolean).length, leafGlow, orbs, sudsDrop, highestLevel, next, seed }
}

// ---------------------------------------------------------------------------
// Geometry. Deterministic: the same profile always grows the same tree.
// ---------------------------------------------------------------------------

export interface Branch { x1: number; y1: number; x2: number; y2: number; w: number; w2: number; depth: number; bend: number }
export interface Spot { x: number; y: number; angle: number }
export interface TreeShape { branches: Branch[]; spots: Spot[]; tips: Spot[] }

export const GROUND_Y = 262
// A cherry tree: a short, thick trunk that splits low into wide, spreading limbs under an umbrella crown.
const SHAPE = [
  // trunk length, depth, trunk width
  { len: 0, depth: 0, w: 0 },
  { len: 24, depth: 1, w: 2.6 },
  { len: 30, depth: 3, w: 5.5 },
  { len: 34, depth: 4, w: 11 },
  { len: 38, depth: 5, w: 17 },
  { len: 41, depth: 6, w: 24 },
  { len: 44, depth: 7, w: 31 },
]

export function treeShape(stage: number, seed: number): TreeShape {
  const { len, depth, w } = SHAPE[stage]
  const rand = seeded(seed + 7)
  const branches: Branch[] = []
  const spots: Spot[] = []
  const tips: Spot[] = []
  if (stage === 0) return { branches, spots, tips }

  const grow = (x: number, y: number, angle: number, length: number, width: number, level: number) => {
    const x2 = x + Math.cos(angle) * length
    const y2 = y + Math.sin(angle) * length
    const last = level >= depth
    const w2 = last ? Math.max(0.6, width * 0.55) : Math.max(0.7, width * 0.66)
    branches.push({ x1: x, y1: y, x2, y2, w: width, w2, depth: level, bend: (rand() - 0.5) * length * 0.25 })
    // Blossom spots along the outer branches.
    if (level >= Math.max(2, depth - 2) || depth === 1) {
      for (const t of [0.35, 0.6, 0.85, 1]) {
        const jitter = () => (rand() - 0.5) * 12
        spots.push({ x: x + (x2 - x) * t + jitter(), y: y + (y2 - y) * t + jitter() - 3, angle: angle + (rand() - 0.5) * 2.2 })
      }
    }
    if (last) { tips.push({ x: x2, y: y2, angle }); return }
    // The trunk splits into three limbs on older trees; after that, mostly pairs.
    const kids = level === 1 && stage >= 3 ? 3 : stage >= 5 && rand() < 0.25 ? 3 : 2
    for (let k = 0; k < kids; k++) {
      const dir = kids === 2 ? (k === 0 ? -1 : 1) : k - 1
      const spread = level === 1 ? 0.62 + rand() * 0.2 : 0.38 + rand() * 0.3
      // Low limbs reach sideways; a light pull upwards keeps the crown a dome rather than a droop.
      const a = angle + dir * spread + (rand() - 0.5) * 0.2 + (-Math.PI / 2 - angle) * 0.07
      const shrink = level === 1 ? 1.15 + rand() * 0.15 : 0.74 + rand() * 0.1
      grow(x2, y2, a, length * shrink, w2, level + 1)
    }
  }
  grow(150, GROUND_Y, -Math.PI / 2 + (rand() - 0.5) * 0.1, len, w, 1)

  // Shuffle blossom spots deterministically so new blossoms appear all over the crown, not branch by branch.
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[spots[i], spots[j]] = [spots[j], spots[i]]
  }
  return { branches, spots, tips }
}
