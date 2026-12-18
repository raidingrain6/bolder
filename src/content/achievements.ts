import type { Stats } from '../lib/engines'

// Badges celebrate effort and learning, never outcomes other people control.
export interface Achievement {
  id: string
  title: string
  detail: string
  icon: string
  unlocked: (s: Stats) => boolean
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-step', title: 'First step', detail: 'Logged your first challenge.', icon: '👣', unlocked: (s) => s.challenges >= 1 },
  { id: 'tried-anyway', title: 'Tried anyway', detail: 'Logged a partial attempt. Trying counts.', icon: '💪', unlocked: (s) => s.partial >= 1 },
  { id: 'scientist', title: 'Social scientist', detail: 'Tested 5 predictions.', icon: '🧪', unlocked: (s) => s.predictionsTested >= 5 },
  { id: 'myth-buster', title: 'Myth buster', detail: '5 feared outcomes didn’t happen.', icon: '💥', unlocked: (s) => s.predictionsDisconfirmed >= 5 },
  { id: 'shield-down', title: 'Shield down', detail: 'Dropped 5 safety behaviours.', icon: '🛡️', unlocked: (s) => s.safetyDropped >= 5 },
  { id: 'oops', title: 'Oops on purpose', detail: 'Completed a deliberate “social mishap” challenge.', icon: '🙃', unlocked: (s) => s.mishaps >= 1 },
  { id: 'ten', title: 'Ten brave things', detail: 'Logged 10 challenges.', icon: '🔟', unlocked: (s) => s.challenges >= 10 },
  { id: 'level-5', title: 'Halfway up', detail: 'Completed a level 5 challenge.', icon: '⛰️', unlocked: (s) => s.highestLevelDone >= 5 },
  { id: 'level-10', title: 'Spotlight', detail: 'Completed a level 10 challenge.', icon: '🌟', unlocked: (s) => s.highestLevelDone >= 10 },
  { id: 'thinker', title: 'Thought detective', detail: 'Completed your first thought record.', icon: '🔍', unlocked: (s) => s.thoughtRecords >= 1 },
  { id: 'reframer', title: 'Reframer', detail: 'Completed 5 thought records.', icon: '🧠', unlocked: (s) => s.thoughtRecords >= 5 },
  { id: 'student', title: 'Curious mind', detail: 'Read 5 lessons.', icon: '📚', unlocked: (s) => s.lessonsRead >= 5 },
  { id: 'scholar', title: 'Know your brain', detail: 'Read every foundations lesson.', icon: '🎓', unlocked: (s) => s.lessonsRead >= 8 },
  { id: 'calm', title: 'Calm in the storm', detail: 'Used a Calm Mode tool.', icon: '🍃', unlocked: (s) => s.calmSessions >= 1 },
  { id: 'ladder-maker', title: 'Ladder builder', detail: 'Added 3 fears to your own ladder.', icon: '🪜', unlocked: (s) => s.fearsAdded >= 3 },
  { id: 'mastered', title: 'Fear faced', detail: 'Marked a fear as mastered.', icon: '🏅', unlocked: (s) => s.fearsMastered >= 1 },
  { id: 'full-day', title: 'Full day', detail: 'Completed a whole daily plan.', icon: '✅', unlocked: (s) => s.plansCompleted >= 1 },
  { id: 'week', title: 'Steady week', detail: 'Practised on 5 days in one week.', icon: '📅', unlocked: (s) => s.daysThisWeek >= 5 },
  { id: 'streak-14', title: 'Two weeks strong', detail: 'A 14-day gentle streak.', icon: '🔥', unlocked: (s) => s.longestStreak >= 14 },
]

/** Accent colours unlocked by level: something to enjoy, never something to chase under pressure. */
export const ACCENTS: { id: string; name: string; light: string; dark: string; level: number }[] = [
  { id: 'blossom', name: 'Blossom', light: '#b5385f', dark: '#f08bae', level: 1 },
  { id: 'teal', name: 'Teal', light: '#178a80', dark: '#4fd1c5', level: 1 },
  { id: 'sunrise', name: 'Sunrise', light: '#c9621f', dark: '#f5a66b', level: 3 },
  { id: 'forest', name: 'Forest', light: '#2f7d4f', dark: '#6cc98f', level: 5 },
  { id: 'plum', name: 'Plum', light: '#7a4b8c', dark: '#c99be0', level: 7 },
  { id: 'gold', name: 'Gold', light: '#a07415', dark: '#e8c15a', level: 9 },
]
