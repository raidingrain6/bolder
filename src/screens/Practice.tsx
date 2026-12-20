import { Glyph } from '../components/Glyph'
import { useEffect, useRef, useState } from 'react'
import { CallsEntryCard } from './Calls'
import { LEVELS, MAX_LEVEL, challengesAtLevel } from '../content/ladder'
import { sources } from '../content/citations'
import { Bar, Card, Chip, Icon, Page, RatingSlider, Segmented, Tag, TextField, WhyThisWorks, distressColor, toast, EmptyState } from '../components/ui'
import {
  COMPLETIONS_TO_UNLOCK, RECOMMENDED_REPS, computeStats, fearPlan, fearRef, ladderRef, levelForSuds, progressTowardUnlock,
  resolveChallenge, shouldSuggestMastery, suggestion,
} from '../lib/engines'
import { haptic } from '../lib/haptics'
import { pop, push, replace } from '../lib/nav'
import { deleteFear, logExposure, saveFear, scopedKey, useData } from '../lib/store'
import { DOMAINS, OUTCOMES, SAFETY_BEHAVIORS, type Domain, type Outcome, type SafetyBehavior } from '../lib/types'
import { formatDate } from '../lib/util'
import { JournalList } from './Journal'
import { ProgramView } from './Program'

type Segment = 'programme' | 'ladder' | 'fears' | 'journal'

export function PracticeTab() {
  const [segment, setSegment] = useState<Segment>('programme')
  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Practice</h1>
      </header>
      <p className="muted tab-intro">Things to try in real life, one small step at a time.</p>
      <CallsEntryCard />
      <Segmented label="Practice sections" value={segment} onChange={setSegment}
        options={[{ value: 'programme', label: 'Programme' }, { value: 'ladder', label: 'Ladder' }, { value: 'fears', label: 'Fears' }, { value: 'journal', label: 'Journal' }]} />
      {segment === 'programme' && <ProgramView />}
      {segment === 'ladder' && <LadderView />}
      {segment === 'fears' && <FearList />}
      {segment === 'journal' && <JournalList />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Ladder
// ---------------------------------------------------------------------------

function LadderView() {
  const data = useData()
  const stats = computeStats(data)
  const s = suggestion(stats.unlockedLevel, data.logs)
  const doneRefs = new Map<string, number>()
  data.logs.filter((l) => l.completed).forEach((l) => doneRefs.set(l.ref, (doneRefs.get(l.ref) ?? 0) + 1))

  return (
    <div className="stack">
      <p className="small muted">
        Each level unlocks after you complete {COMPLETIONS_TO_UNLOCK} different challenges at the level below. You can always repeat easier steps.
      </p>
      {LEVELS.map((lvl) => {
        const unlocked = lvl.level <= stats.unlockedLevel
        const progress = progressTowardUnlock(lvl.level - 1, data.logs)
        return (
          <Card key={lvl.level} className="stack-s" style={unlocked ? undefined : { opacity: 0.75 }}>
            <div className="row-between">
              <div className="row">
                <span className="plan-icon" aria-hidden style={{ fontWeight: 700 }}>{unlocked ? lvl.level : <Icon name="lock" size={18} />}</span>
                <div>
                  <p className="bold">Level {lvl.level}: {lvl.title}</p>
                  <p className="small muted">{lvl.summary}</p>
                </div>
              </div>
              {unlocked && s.level === lvl.level && <Tag>Suggested</Tag>}
            </div>
            {unlocked ? (
              challengesAtLevel(lvl.level).map((c) => {
                const count = doneRefs.get(ladderRef(c.id)) ?? 0
                return (
                  <button key={c.id} className="plan-row" onClick={() => push({ name: 'challenge', ref: ladderRef(c.id) })}
                    aria-label={`${c.title}${count ? `, done ${count} times` : ''}`}>
                    <span className="icon-tile" aria-hidden><Glyph e={DOMAINS[c.domain].icon} /></span>
                    <span className="grow">{c.title}{c.mishap && <span className="tiny faint"> · mishap test</span>}</span>
                    {count > 0 ? <Tag color="var(--success)">✓ {count}</Tag> : <Icon name="chevron" size={18} />}
                  </button>
                )
              })
            ) : (
              <div className="stack-s">
                <p className="small muted">Complete {COMPLETIONS_TO_UNLOCK} different challenges at level {lvl.level - 1} or above to unlock.</p>
                <Bar value={Math.min(progress, COMPLETIONS_TO_UNLOCK) / COMPLETIONS_TO_UNLOCK} />
                <p className="tiny faint">{Math.min(progress, COMPLETIONS_TO_UNLOCK)} of {COMPLETIONS_TO_UNLOCK} done</p>
              </div>
            )}
          </Card>
        )
      })}
      <WhyThisWorks
        text="Graded exposure means facing feared situations step by step, starting where it’s hard but doable. It is a core part of CBT for social anxiety, the best-supported psychological treatment. Some higher steps are deliberate “social mishaps” that directly test the feared cost of small mistakes."
        evidence="strong" sources={sources('hope2010', 'craske2014', 'mayoWilson2014', 'fang2013')} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Challenge detail
// ---------------------------------------------------------------------------

export function ChallengeScreen({ refId }: { refId: string }) {
  const data = useData()
  const c = resolveChallenge(refId, data.fears)
  const [notToday, setNotToday] = useState(false)
  // A log started earlier (Before saved, After still to do) is offered to resume.
  const draftKey = scopedKey(`draft:${refId}`)
  const readDraft = (): { step: string } | null => {
    try {
      const v = JSON.parse(localStorage.getItem(draftKey) ?? 'null') as { step?: string; prediction?: string } | null
      return v && (v.step === 'after' || v.prediction?.trim()) ? { step: v.step ?? 'before' } : null
    } catch { return null }
  }
  const [draft, setDraft] = useState(readDraft)
  // Coming back from the log screen, pick up what it saved.
  useEffect(() => {
    const sync = () => setDraft(readDraft())
    addEventListener('popstate', sync)
    return () => removeEventListener('popstate', sync)
  }, [draftKey])
  if (!c) return <Page title="Challenge"><p className="muted">This challenge isn’t available any more.</p></Page>
  const attempts = data.logs.filter((l) => l.ref === refId).sort((a, b) => b.date.localeCompare(a.date))

  return (
    <Page title="Challenge">
      <div className="wrap">
        <Tag>Level {c.level}</Tag>
        <Tag color="var(--calm)"><Glyph e={DOMAINS[c.domain].icon} /> {DOMAINS[c.domain].title}</Tag>
        {c.personal && <Tag color="var(--warm)">From your fear ladder</Tag>}
        {c.program && <Tag color="var(--warm)">Programme · stage {c.program.stage} of {c.program.stages}</Tag>}
        {c.mishap && <Tag color="var(--intense)">Mishap test</Tag>}
      </div>
      <h1>{c.title}</h1>
      <p style={{ fontSize: 18 }}>{c.detail}</p>

      <Card className="tinted stack-s">
        <p className="bold"><Glyph e="💡" /> Predict first</p>
        <p className="small">Before you start, you’ll note what you fear will happen and how sure you are. Afterwards, compare it with what actually happened.</p>
        <p className="small muted">{c.tip}</p>
      </Card>

      {c.drop.length > 0 && (
        <Card className="stack-s">
          <p className="bold"><Glyph e="🛡️" /> Experiment: try dropping</p>
          {c.drop.map((b) => <p key={b} className="small">• {SAFETY_BEHAVIORS[b]}</p>)}
          <p className="tiny faint">Safety behaviours make moments feel safer, but they stop you learning you were okay anyway.</p>
        </Card>
      )}

      {c.smaller && (
        <Card className="stack-s">
          <p className="bold">↘ Hard day? Make it smaller</p>
          <p className="small">{c.smaller}</p>
        </Card>
      )}

      <WhyThisWorks
        text="Exposure works best as an experiment: predicting what will happen, doing it, then noticing the gap between prediction and reality. Your anxiety doesn’t need to drop during the challenge for it to work. Staying with it and comparing is what builds new learning."
        evidence="strong" sources={sources('craske2014', 'wells1995', 'mcmanus2008', 'clarkWells1995')} />

      {attempts.length > 0 && (
        <div className="stack-s">
          <h2 className="section-title">Your attempts ({attempts.length})</h2>
          {attempts.slice(0, 5).map((a) => (
            <Card key={a.id} className="row-between flat">
              <div>
                <p className="small bold">{formatDate(a.date)} · {a.completed ? 'Done' : 'Partly'}</p>
                <p className="tiny muted">{OUTCOMES[a.outcome]}</p>
              </div>
              <span className="small">Anxiety {a.anxietyBefore} → {a.anxietyAfter}</span>
            </Card>
          ))}
        </div>
      )}

      {draft ? (
        <>
          <button className="btn btn-primary" onClick={() => { haptic('tap'); push({ name: 'log', ref: refId }) }} data-testid="start-challenge">
            {draft.step === 'after' ? 'Resume: log how it went' : 'Resume where you left off'}
          </button>
          <button className="btn btn-secondary" onClick={() => { localStorage.removeItem(draftKey); setDraft(null) }}>Start over</button>
        </>
      ) : (
        <button className="btn btn-primary" onClick={() => { haptic('tap'); push({ name: 'log', ref: refId }) }} data-testid="start-challenge">I’m ready. Start</button>
      )}
      <button className="btn btn-ghost" onClick={() => setNotToday(true)}>Not today</button>
      {notToday && (
        <Card className="stack-s" role="status">
          <p className="bold">That’s okay.</p>
          <p className="small">Rest days are part of the process, and there’s no penalty. If you’d like, try the smaller version, or open Calm Mode.</p>
          <button className="btn btn-secondary" onClick={() => pop()}>Back to today</button>
        </Card>
      )}
    </Page>
  )
}

// ---------------------------------------------------------------------------
// Exposure log (before → after)
// ---------------------------------------------------------------------------

interface Draft {
  step: 'before' | 'after'
  prediction: string
  predictionConfidence: number
  anxietyBefore: number
  plannedDrops: SafetyBehavior[]
  /** Unanswered (null) until they choose: nothing is picked for them. */
  completed: boolean | null
  peakAnxiety: number
  anxietyAfter: number
  confidenceAfter: number
  outcome: Outcome | null
  whatHappened: string
  dropped: SafetyBehavior[]
  learned: string
  newSuds: number
}

export function ExposureLogScreen({ refId }: { refId: string }) {
  const data = useData()
  const c = resolveChallenge(refId, data.fears)
  const fear = c?.personal ? data.fears.find((f) => fearRef(f.id) === refId) : undefined
  const draftKey = scopedKey(`draft:${refId}`)
  const [d, setD] = useState<Draft>(() => {
    const saved = localStorage.getItem(draftKey)
    if (saved) try { return JSON.parse(saved) as Draft } catch { /* ignore */ }
    return {
      step: 'before', prediction: '', predictionConfidence: 70, anxietyBefore: 6, plannedDrops: c?.drop.slice(0, 1) ?? [],
      completed: null, peakAnxiety: 6, anxietyAfter: 4, confidenceAfter: 5, outcome: null, whatHappened: '',
      dropped: [], learned: '', newSuds: fear?.currentSuds ?? 50,
    }
  })
  useEffect(() => { localStorage.setItem(draftKey, JSON.stringify(d)) }, [d, draftKey])
  // Each step starts at the top. The screen scrolls inside its overlay, not the window.
  const top = useRef<HTMLParagraphElement>(null)
  useEffect(() => { top.current?.closest('.overlay-screen')?.scrollTo({ top: 0 }) }, [d.step])
  if (!c) return <Page title="Log"><p className="muted">This challenge isn’t available any more.</p></Page>
  const set = (patch: Partial<Draft>) => setD((prev) => ({ ...prev, ...patch }))
  const toggleIn = (list: SafetyBehavior[], b: SafetyBehavior) => (list.includes(b) ? list.filter((x) => x !== b) : [...list, b])
  const behaviours = Array.from(new Set([...c.drop, ...(Object.keys(SAFETY_BEHAVIORS) as SafetyBehavior[])]))

  const answered = d.completed !== null && d.outcome !== null

  function save() {
    if (d.completed === null || d.outcome === null) return
    logExposure({
      ref: refId, title: c!.title, domain: c!.domain, level: c!.level, prediction: d.prediction.trim(),
      predictionConfidence: d.predictionConfidence, anxietyBefore: d.anxietyBefore, completed: d.completed,
      peakAnxiety: d.peakAnxiety, anxietyAfter: d.anxietyAfter, confidenceAfter: d.confidenceAfter,
      whatHappened: d.whatHappened.trim(), outcome: d.outcome, droppedSafety: d.dropped, learned: d.learned.trim(),
    }, fear ? d.newSuds : undefined)
    localStorage.removeItem(draftKey)
    haptic('success')
    history.go(-2)
  }

  return (
    <Page title="Log challenge">
      <p ref={top} className="bold" style={{ fontSize: 18 }}>{c.title}</p>
      <Segmented label="Log step" value={d.step} onChange={(step) => set({ step })}
        options={[{ value: 'before', label: '1 · Before' }, { value: 'after', label: '2 · After' }]} />

      {d.step === 'before' ? (
        <div className="stack">
          <Card className="stack">
            <TextField label="What do you fear will happen?" hint="Be specific: what would you see or hear?" value={d.prediction}
              onChange={(prediction) => set({ prediction })} placeholder="They’ll look annoyed and I’ll stumble over my words." />
            <RatingSlider label="How sure are you it will happen?" value={d.predictionConfidence} onChange={(v) => set({ predictionConfidence: v })}
              max={100} step={5} suffix="%" low="Not at all" high="Certain" />
            <RatingSlider label="Anxiety right now" value={d.anxietyBefore} onChange={(v) => set({ anxietyBefore: v })} low="Calm" high="Extreme" />
          </Card>
          <Card className="stack-s">
            <p className="bold">I’ll experiment with dropping…</p>
            <div className="wrap">
              {behaviours.map((b) => (
                <Chip key={b} selected={d.plannedDrops.includes(b)} onClick={() => set({ plannedDrops: toggleIn(d.plannedDrops, b) })}>{SAFETY_BEHAVIORS[b]}</Chip>
              ))}
            </div>
          </Card>
          <button className="btn btn-primary" onClick={() => set({ step: 'after', dropped: d.plannedDrops })}>I’m going. I’ll log the rest after</button>
          <p className="tiny faint" style={{ textAlign: 'center' }}>Your answers are saved, so you can close the app while you do it.</p>
        </div>
      ) : (
        <div className="stack">
          <Card className="stack">
            <div className="field">
              <span className="label">How did it go?</span>
              <div className="wrap">
                <Chip selected={d.completed === true} onClick={() => set({ completed: true })}>I did it</Chip>
                <Chip selected={d.completed === false} onClick={() => set({ completed: false })}>I tried / partly did it</Chip>
              </div>
              <span className="hint">Trying counts. Partial attempts still earn XP.</span>
            </div>
            <RatingSlider label="Peak anxiety during it" value={d.peakAnxiety} onChange={(v) => set({ peakAnxiety: v })} low="Calm" high="Extreme" />
            <RatingSlider label="Anxiety now" value={d.anxietyAfter} onChange={(v) => set({ anxietyAfter: v })} low="Calm" high="Extreme" />
          </Card>
          <Card className="stack">
            {d.prediction && <p className="small muted">You predicted: “{d.prediction}” ({d.predictionConfidence}% sure)</p>}
            <div className="field">
              <span className="label">Did the feared outcome happen?</span>
              <div className="wrap">
                {(Object.keys(OUTCOMES) as Outcome[]).map((o) => (
                  <Chip key={o} selected={d.outcome === o} onClick={() => set({ outcome: o })}>{OUTCOMES[o]}</Chip>
                ))}
              </div>
            </div>
            <TextField label="What actually happened?" value={d.whatHappened} onChange={(whatHappened) => set({ whatHappened })}
              placeholder="Describe it like a neutral observer would." />
            {d.outcome === 'happened' && (
              <p className="small" style={{ color: 'var(--calm)' }}>That’s useful information too. How did you cope, and how much will it matter next week?</p>
            )}
          </Card>
          <Card className="stack-s">
            <p className="bold">Safety behaviours I actually dropped</p>
            <div className="wrap">
              {behaviours.map((b) => (
                <Chip key={b} selected={d.dropped.includes(b)} onClick={() => set({ dropped: toggleIn(d.dropped, b) })}>{SAFETY_BEHAVIORS[b]}</Chip>
              ))}
            </div>
          </Card>
          <Card className="stack">
            <RatingSlider label="Confidence now" value={d.confidenceAfter} onChange={(v) => set({ confidenceAfter: v })} low="Low" high="High" colored={false} />
            <TextField label="What did you learn?" value={d.learned} onChange={(learned) => set({ learned })} placeholder="People were friendlier than I expected…" />
            {fear && (
              <RatingSlider label="Re-rate this fear (0–100)" value={d.newSuds} onChange={(v) => set({ newSuds: v })} max={100} step={5}
                low="No fear" high="Maximum" />
            )}
          </Card>
          <button className="btn btn-primary" onClick={save} disabled={!answered} data-testid="save-log">Save</button>
          {!answered && <p className="tiny faint" style={{ textAlign: 'center' }}>Choose how it went and whether the feared outcome happened to save.</p>}
        </div>
      )}
    </Page>
  )
}

// ---------------------------------------------------------------------------
// Fear hierarchy
// ---------------------------------------------------------------------------

function FearList() {
  const data = useData()
  const plan = fearPlan(data.fears)
  return (
    <div className="stack">
      <p className="small muted">List situations you avoid and rate how scary each one feels (0–100). Bolder orders them from easiest to hardest and puts your active one into your daily plan.</p>
      {plan.length === 0 && (
        <EmptyState icon="🪜" title="Build your own ladder">Add a few situations you tend to avoid. Start with whatever comes to mind.</EmptyState>
      )}
      {plan.map(({ fear, status, level }) => (
        <button key={fear.id} className="card card-pressable row" onClick={() => push({ name: 'fear', id: fear.id })}>
          <span className="stack-s" style={{ alignItems: 'center', minWidth: 48 }}>
            <span className="big-number" style={{ fontSize: 20, color: distressColor(fear.currentSuds, 100) }}>{fear.currentSuds}</span>
            <span className="tiny faint">SUDS</span>
          </span>
          <span className="grow">
            <span className="bold" style={{ display: 'block', textDecoration: status === 'mastered' ? 'line-through' : undefined }}>{fear.title}</span>
            <span className="small muted">Level {level} · practised {fear.timesPracticed}×</span>
          </span>
          {status === 'active' && <Tag>Up next</Tag>}
          {status === 'mastered' && <Tag color="var(--success)">Mastered</Tag>}
        </button>
      ))}
      <button className="btn btn-secondary" onClick={() => push({ name: 'fearEdit' })}><Icon name="plus" /> Add a situation</button>
      <WhyThisWorks
        text="Building a personal fear hierarchy and working up it step by step is a standard part of CBT for social anxiety. Ratings use SUDS (Subjective Units of Distress, 0–100). Repeating each step a few times, with small variations, helps the learning stick."
        evidence="strong" sources={sources('hope2010', 'wolpe1969')} />
    </div>
  )
}

export function FearDetailScreen({ id }: { id: string }) {
  const data = useData()
  const fear = data.fears.find((f) => f.id === id)
  if (!fear) return <Page title="Fear"><p className="muted">This item was deleted.</p></Page>
  const drop = fear.initialSuds - fear.currentSuds
  return (
    <Page title="My fear ladder" trailing={<button className="btn btn-ghost" onClick={() => push({ name: 'fearEdit', id })}>Edit</button>}>
      <h1>{fear.title}</h1>
      {fear.notes && <p className="muted">{fear.notes}</p>}
      <div className="grid-2">
        <div className="stat"><span className="big-number" style={{ color: distressColor(fear.currentSuds, 100) }}>{fear.currentSuds}</span><span className="stat-label">Fear now (started at {fear.initialSuds})</span></div>
        <div className="stat"><span className="big-number">{fear.timesPracticed}</span><span className="stat-label">Times practised (aim for {RECOMMENDED_REPS}+)</span></div>
      </div>
      {drop > 0 && <p className="small" style={{ color: 'var(--success)' }}>Down {drop} points since you started.</p>}
      {shouldSuggestMastery(fear) && (
        <Card className="tinted stack-s">
          <p className="bold"><Glyph e="🏅" /> Ready to mark this as mastered?</p>
          <p className="small">You’ve practised it {fear.timesPracticed} times and it now feels much more manageable. You can still practise it any time.</p>
          <button className="btn btn-primary" onClick={() => saveFear({ ...fear, mastered: true })}>Mark as mastered</button>
        </Card>
      )}
      {!fear.mastered && <button className="btn btn-primary" onClick={() => push({ name: 'challenge', ref: fearRef(fear.id) })}>Practise this now (level {levelForSuds(fear.currentSuds)})</button>}
      {fear.mastered && <button className="btn btn-secondary" onClick={() => saveFear({ ...fear, mastered: false })}>Move back to active</button>}
      <button className="btn btn-danger" onClick={() => { if (confirm(`Delete “${fear.title}”?`)) { deleteFear(fear.id); toast('Situation deleted'); pop() } }}>
        <Icon name="trash" /> Delete
      </button>
    </Page>
  )
}

export function FearEditor({ id }: { id?: string }) {
  const data = useData()
  const existing = id ? data.fears.find((f) => f.id === id) : undefined
  const [title, setTitle] = useState(existing?.title ?? '')
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [domain, setDomain] = useState<Domain>(existing?.domain ?? 'conversation')
  const [suds, setSuds] = useState(existing?.currentSuds ?? 50)
  const save = () => {
    if (!title.trim()) return
    const savedId = saveFear(existing
      ? { ...existing, title: title.trim(), notes: notes.trim(), domain, currentSuds: suds }
      : { title: title.trim(), notes: notes.trim(), domain, initialSuds: suds, currentSuds: suds })
    toast(existing ? 'Changes saved' : 'Added to your ladder')
    if (existing) pop()
    else replace({ name: 'fear', id: savedId })
  }
  return (
    <Page title={existing ? 'Edit situation' : 'Add a situation'}>
      <Card className="stack">
        <TextField single label="Situation" value={title} onChange={setTitle} placeholder="e.g. Asking a question in class" />
        <TextField label="Details (optional)" value={notes} onChange={setNotes} placeholder="Where, with whom, what makes it harder or easier?" rows={2} />
        <RatingSlider label="How scary does it feel? (SUDS)" value={suds} onChange={setSuds} max={100} step={5} low="No fear" high="Maximum" />
        <div className="field">
          <span className="label">Type of situation</span>
          <div className="wrap">
            {(Object.keys(DOMAINS) as Domain[]).map((dm) => (
              <Chip key={dm} selected={domain === dm} onClick={() => setDomain(dm)}><Glyph e={DOMAINS[dm].icon} /> {DOMAINS[dm].title}</Chip>
            ))}
          </div>
        </div>
      </Card>
      <button className="btn btn-primary" onClick={save} disabled={!title.trim()}>Save</button>
      <p className="tiny faint" style={{ textAlign: 'center' }}>Ladder level: {levelForSuds(suds)} of {MAX_LEVEL}</p>
    </Page>
  )
}
