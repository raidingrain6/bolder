import { describe, expect, it } from 'vitest'
import { coachTurn, type CoachContext, type CoachFlow } from '../lib/coach'
import { emptyData } from '../lib/store'
import { TREE_STAGES, treeShape, treeState } from '../lib/tree'
import type { AppData, ExposureLog } from '../lib/types'

const ctx: CoachContext = { unlockedLevel: 2, suggestedChallenge: 'Ask a shop assistant a question', suggestedLevel: 2, challengesLogged: 3, averageAnxietyDrop: 2 }

/** Plays a whole conversation through the on-device coach and returns its replies. */
function chat(...messages: string[]): string[] {
  let flow: CoachFlow | undefined
  return messages.map((m, i) => {
    const turn = coachTurn(m, ctx, flow, i)
    flow = turn.flow
    return turn.text
  })
}

describe('on-device coach conversations', () => {
  it('follows a menu choice instead of repeating the menu', () => {
    const [menu, next] = chat('help', 'first')
    expect(menu).toContain('1. Prepare')
    expect(next).toContain('What’s the situation')
  })

  it('walks through preparing for a situation and builds an experiment', () => {
    const r = chat('help me prep for a situation', 'a presentation in class on Monday', 'I will go blank and everyone will think I am stupid', '80', 'I rehearse every word')
    expect(r[1]).toContain('afraid will happen')
    expect(r[2]).toContain('mind reading')
    expect(r[3]).toContain('very likely')
    expect(r[4]).toContain('Here’s your experiment')
    expect(r[4]).toContain('a presentation in class')
    expect(r[4]).toContain('(80% likely)')
    expect(r[4]).toContain('rehearse every word')
  })

  it('walks through something that already happened', () => {
    const r = chat('hi', '2', 'I said hi to a classmate and they barely answered', 'they must think I am weird', 'they were looking at their phone', 'they were probably just busy')
    expect(r[1]).toContain('What happened?')
    expect(r[2]).toContain('went through your mind')
    expect(r[3]).toContain('mind reading')
    expect(r[4]).toContain('close friend')
    expect(r[5]).toContain('they were probably just busy')
  })

  it('makes a suggested step smaller when it feels too big', () => {
    const r = chat('suggest a challenge', 'that feels too big', 'after school, at the corner shop')
    expect(r[0]).toContain('doable, too big, or too small')
    expect(r[1]).toContain('make it smaller')
    expect(r[2]).toContain('No penalty')
  })

  it('can always leave a conversation', () => {
    const r = chat('prep', 'never mind')
    expect(r[1]).toContain('No problem')
  })

  it('still questions unhelpful beliefs mid-conversation', () => {
    const r = chat('prep', 'did they like me? tell me they did')
    expect(r[1]).toContain('can’t know')
  })
})

const log = (date: string, level: number, before = 6, after = 4): ExposureLog => ({
  id: date + level, date, ref: 'ladder:x', title: 't', domain: 'smallTalk', level, prediction: 'p', predictionConfidence: 50,
  anxietyBefore: before, completed: true, peakAnxiety: 7, anxietyAfter: after, confidenceAfter: 5, whatHappened: '', outcome: 'didNotHappen',
  droppedSafety: [], learned: '', xp: 10,
})

function withDays(n: number, level = 1): AppData {
  const d = emptyData()
  for (let i = 0; i < n; i++) d.logs.push(log(new Date(2026, 0, 1 + i, 12).toISOString(), level, 6, i % 2 ? 6 : 4))
  return d
}

describe('growing tree', () => {
  it('starts as a seed and sprouts after the first practice', () => {
    expect(treeState(emptyData()).stage).toBe(0)
    expect(treeState(withDays(1)).stage).toBe(1)
  })

  it('gives one leaf per practice day and glows only on days anxiety came down', () => {
    const t = treeState(withDays(6))
    expect(t.leaves).toBe(6)
    expect(t.glowingLeaves).toBe(6) // every log also had a fear that didn’t happen
  })

  it('needs braver steps, not just more days, to grow', () => {
    expect(treeState(withDays(30, 1)).stage).toBe(1) // lots of days, but only the very easiest steps
    const many = treeState(withDays(30, 2))
    expect(many.stage).toBe(2) // 30 days at level 2: a sapling until a level 4 step
    expect(many.next?.needs.some((n) => !n.done && n.label.includes('level 4'))).toBe(true)
    expect(treeState(withDays(30, 4)).stage).toBe(3)
  })

  it('turns falling fear ratings into spirit orbs', () => {
    const d = emptyData()
    d.fears.push({ id: 'f', createdAt: '', title: 'calls', notes: '', domain: 'work', initialSuds: 70, currentSuds: 35, timesPracticed: 3, mastered: false })
    expect(treeState(d).orbs).toBe(2)
  })

  it('draws the same tree for the same profile, bigger at each stage', () => {
    expect(treeShape(4, 42)).toEqual(treeShape(4, 42))
    const sizes = TREE_STAGES.map((_, i) => treeShape(i, 42).spots.length)
    for (let i = 2; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThan(sizes[i - 1])
  })
})
