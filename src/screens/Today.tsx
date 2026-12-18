import { Glyph } from '../components/Glyph'
import { useState } from 'react'
import { lessonById } from '../content/lessons'
import { CONVERSATION_PROMPTS, EXERCISES, REFLECTIONS, promptById, type Prompt } from '../content/prompts'
import { TodayProgramCard } from './Program'
import { TreeScene } from '../components/Tree'
import { TREE_STAGES, treeState } from '../lib/tree'
import { currentAccountId } from '../lib/store'
import { Bar, Card, EvidenceBadge, Icon, NotTherapyFootnote, Sheet, Tag, TextField } from '../components/ui'
import {
  computeStats, planDoneCount, resolveChallenge, suggestion, suggestionMessage, weeklyMissions,
} from '../lib/engines'
import { haptic } from '../lib/haptics'
import { push, setTab } from '../lib/nav'
import { markPlanItem, useData } from '../lib/store'
import { type PlanItem } from '../lib/types'
import { dayKey } from '../lib/util'

function greeting(name: string): string {
  const h = new Date().getHours()
  const part = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
  return name ? `${part}, ${name}` : part
}

export function TodayTab() {
  const data = useData()
  const plan = data.plans[dayKey()]
  const stats = computeStats(data)
  const missions = weeklyMissions(data)
  const [sheet, setSheet] = useState<null | { item: PlanItem; prompt: Prompt }>(null)
  const [reflection, setReflection] = useState('')

  if (!plan) return <div className="screen"><p className="muted">Preparing your plan…</p></div>

  const challenge = resolveChallenge(plan.challengeRef, data.fears)
  const lesson = lessonById(plan.lessonId)
  const done = planDoneCount(plan)
  const s = suggestion(stats.unlockedLevel, data.logs)
  const tree = treeState(data, currentAccountId() ?? 'bolder')

  const openPrompt = (item: PlanItem, prompt?: Prompt) => {
    if (!prompt) return
    haptic('tap')
    setReflection(plan.reflectionText)
    setSheet({ item, prompt })
  }

  const rows: { item: PlanItem; icon: string; bg: string; kicker: string; title: string; sub?: string; onOpen: () => void }[] = [
    { item: 'lesson', icon: '💡', bg: 'color-mix(in srgb, var(--caution) 18%, transparent)', kicker: `Lesson · ${lesson?.minutes ?? 2} min`, title: lesson?.title ?? 'Lesson', onOpen: () => push({ name: 'lesson', id: plan.lessonId, fromPlan: true }) },
    { item: 'challenge', icon: challenge?.personal ? '🎯' : '🪜', bg: 'var(--accent-soft)', kicker: `Challenge · Level ${plan.challengeLevel}`, title: challenge?.title ?? 'Challenge', sub: s.kind === 'consolidate' ? 'A steadying step today' : undefined, onOpen: () => push({ name: 'challenge', ref: plan.challengeRef }) },
    { item: 'reflection', icon: '📖', bg: 'color-mix(in srgb, var(--calm) 16%, transparent)', kicker: 'Reflection', title: promptById(REFLECTIONS, plan.reflectionId)?.title ?? '', onOpen: () => openPrompt('reflection', promptById(REFLECTIONS, plan.reflectionId)) },
    { item: 'exercise', icon: '🧘', bg: 'color-mix(in srgb, var(--success) 16%, transparent)', kicker: 'Confidence exercise', title: promptById(EXERCISES, plan.exerciseId)?.title ?? '', onOpen: () => openPrompt('exercise', promptById(EXERCISES, plan.exerciseId)) },
    { item: 'conversation', icon: '💬', bg: 'color-mix(in srgb, var(--intense) 14%, transparent)', kicker: 'Conversation prompt', title: promptById(CONVERSATION_PROMPTS, plan.conversationId)?.title ?? '', onOpen: () => openPrompt('conversation', promptById(CONVERSATION_PROMPTS, plan.conversationId)) },
  ]

  return (
    <div className="screen">
      <header className="screen-header">
        <div className="grow">
          <p className="faint small">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>{greeting(data.profile.name)}</h1>
        </div>
        <button className="icon-btn" aria-label="Settings" onClick={() => push({ name: 'settings' })}><Icon name="gear" /></button>
      </header>

      <button className="tree-card tree-card-compact" onClick={() => { haptic('tap'); push({ name: 'progress' }) }}
        aria-label={`Your tree: ${TREE_STAGES[tree.stage].name}, ${tree.leaves} ${tree.leaves === 1 ? 'blossom' : 'blossoms'}. Level ${stats.level}, ${stats.xp} XP. Open your progress.`}>
        <TreeScene tree={tree} height={170} compact />
        <span className="tree-info row-between">
          <span className="stack-s" style={{ alignItems: 'flex-start' }}>
            <span className="bold">{TREE_STAGES[tree.stage].name} · {tree.leaves} {tree.leaves === 1 ? 'blossom' : 'blossoms'}</span>
            <span className="wrap">
              <Tag color="var(--warm)"><Glyph e={stats.currentStreak > 0 ? '🔥' : '🌱'} /> {stats.currentStreak > 0 ? `${stats.currentStreak}-day streak` : 'Day one'}</Tag>
              <Tag><Glyph e="⭐" /> Level {stats.level} · {stats.xp} XP</Tag>
            </span>
          </span>
          <span className="small" style={{ color: '#fbc4da', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 2 }}>Progress <Icon name="chevron" size={14} /></span>
        </span>
      </button>

      <Card className="stack-s">
        <div className="row-between">
          <h2 className="section-title">Today’s plan</h2>
          <span className="tag" aria-label={`${done} of 5 done`}>{done}/5</span>
        </div>
        <p className="small muted">{suggestionMessage(s)}</p>
        {rows.map((r) => (
          <button key={r.item} className="plan-row" onClick={r.onOpen}
            data-testid={`plan-${r.item}`}
            aria-label={`${r.kicker}: ${r.title}${plan.done[r.item] ? ', done' : ''}`}>
            <span className="plan-icon" style={{ ['--icon-bg' as string]: r.bg }} aria-hidden><Glyph e={r.icon} /></span>
            <span className="grow">
              <span className="kicker" style={{ display: 'block' }}>{r.kicker}</span>
              <span className="bold" style={{ display: 'block' }}>{r.title}</span>
              {r.sub && <span className="small muted">{r.sub}</span>}
            </span>
            <span className={`plan-check ${plan.done[r.item] ? 'done' : ''}`} aria-hidden><Icon name="check" /></span>
          </button>
        ))}
        <button className="btn btn-ghost" onClick={() => setTab('coach')}>Talk it through with your coach →</button>
      </Card>

      <TodayProgramCard />

      <Card className="stack">
        <h2 className="section-title">This week</h2>
        {missions.map((m) => (
          <div key={m.id} className="stack-s">
            <div className="row-between small">
              <span><span aria-hidden><Glyph e={m.icon} /></span> {m.title}</span>
              <span className="bold">{m.progress}/{m.target}{m.progress >= m.target ? ' ✓' : ''}</span>
            </div>
            <Bar value={m.progress / m.target} color={m.progress >= m.target ? 'var(--success)' : undefined} />
          </div>
        ))}
        <p className="tiny faint">Missions reset each Monday. Missing one costs nothing.</p>
      </Card>

      <NotTherapyFootnote />

      <Sheet open={!!sheet} onClose={() => setSheet(null)} label={sheet?.prompt.title ?? ''}>
        {sheet && (
          <>
            <span className="kicker">{sheet.item === 'reflection' ? 'Reflection' : sheet.item === 'exercise' ? 'Confidence exercise' : 'Conversation prompt'}</span>
            <h2>{sheet.prompt.title}</h2>
            <p style={{ fontSize: 18 }}>{sheet.prompt.body}</p>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <EvidenceBadge level={sheet.prompt.evidence} />
              {sheet.prompt.basis && <span className="tiny faint">{sheet.prompt.basis}</span>}
            </div>
            {sheet.item === 'reflection' && (
              <TextField label="Your reflection" hint="Private. Stays on your phone." value={reflection} onChange={setReflection} rows={4} />
            )}
            <button className="btn btn-primary" onClick={() => {
              markPlanItem(sheet.item, true, sheet.item === 'reflection' ? reflection : undefined)
              setSheet(null)
            }}>
              {sheet.item === 'reflection' ? 'Save reflection' : sheet.item === 'exercise' ? 'I did it' : 'I’ll try it today'}
            </button>
            {plan.done[sheet.item] && (
              <button className="btn btn-ghost" onClick={() => { markPlanItem(sheet.item, false); setSheet(null) }}>Mark as not done</button>
            )}
          </>
        )}
      </Sheet>
    </div>
  )
}

