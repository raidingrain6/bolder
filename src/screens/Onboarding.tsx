import { Glyph } from '../components/Glyph'
import { useState } from 'react'
import { Card, Chip, RatingSlider, TextField, Toggle } from '../components/ui'
import { haptic } from '../lib/haptics'
import { push } from '../lib/nav'
import { requestNotificationPermission, scheduleReminderCheck } from '../lib/reminders'
import { PROGRAMS } from '../content/programs'
import { focusDomains } from '../lib/engines'
import { ensureTodayPlan, getData, refresh, saveFear, startProgram, update } from '../lib/store'
import { GOALS, type Domain, type Goal } from '../lib/types'

const PAGES = ['how', 'honest', 'goals', 'baseline', 'fears', 'program', 'habit', 'ready'] as const

const FEAR_TEMPLATES: { title: string; domain: Domain; suds: number }[] = [
  { title: 'Making phone calls', domain: 'assertiveness', suds: 40 },
  { title: 'Talking to strangers', domain: 'smallTalk', suds: 50 },
  { title: 'Speaking up in class or meetings', domain: 'work', suds: 60 },
  { title: 'Eating in front of others', domain: 'presence', suds: 40 },
  { title: 'Going to gatherings where I know few people', domain: 'groups', suds: 70 },
  { title: 'Saying no to someone', domain: 'assertiveness', suds: 55 },
  { title: 'Giving a presentation', domain: 'performance', suds: 85 },
  { title: 'Starting a conversation with someone I like', domain: 'dating', suds: 80 },
  { title: 'Job or university interviews', domain: 'work', suds: 75 },
  { title: 'Being the centre of attention', domain: 'performance', suds: 70 },
]

export function Onboarding() {
  const [page, setPage] = useState(0)
  const [goals, setGoals] = useState<Goal[]>([])
  const [anxiety, setAnxiety] = useState(6)
  const [confidence, setConfidence] = useState(4)
  const [fears, setFears] = useState<string[]>([])
  const [name, setName] = useState(() => getData().profile.name)
  const [reminders, setReminders] = useState(false)
  const [time, setTime] = useState('18:30')
  const [anchor, setAnchor] = useState('')
  const [struggling, setStruggling] = useState(false)
  const [programId, setProgramId] = useState<string | null>(null)
  const [programSuds, setProgramSuds] = useState(60)

  const id = PAGES[page]
  const canContinue = id !== 'goals' || goals.length > 0
  // Optional pages say “Skip” until something is chosen, so it’s clear nothing is required.
  const skippable = (id === 'fears' && fears.length === 0) || (id === 'program' && !programId) || (id === 'habit' && !anchor.trim() && !reminders)
  const next = () => { haptic('tap'); setPage((p) => Math.min(p + 1, PAGES.length - 1)); window.scrollTo({ top: 0 }) }
  const back = () => setPage((p) => Math.max(p - 1, 0))
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  async function finish() {
    if (reminders) await requestNotificationPermission()
    update((d) => {
      d.onboarded = true
      d.profile = {
        ...d.profile, name: name.trim(), goals, baselineAnxiety: anxiety, baselineConfidence: confidence,
        remindersEnabled: reminders, reminderTime: time,
        intention: anchor.trim() ? `${anchor.trim()}, I’ll open Bolder and do one small step.` : '',
        createdAt: new Date().toISOString(),
      }
    })
    for (const title of fears) {
      const t = FEAR_TEMPLATES.find((f) => f.title === title)!
      saveFear({ title: t.title, domain: t.domain, initialSuds: t.suds, currentSuds: t.suds })
    }
    ensureTodayPlan()
    if (programId) startProgram(programId, programSuds)
    refresh(true)
    scheduleReminderCheck()
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="onboarding">
      <div className="row-between">
        {page > 0 ? <button className="btn-ghost btn" onClick={back}>Back</button> : <span />}
        <div className="dots" aria-label={`Step ${page + 1} of ${PAGES.length}`}>
          {PAGES.map((p, i) => <span key={p} className={i === page ? 'on' : ''} />)}
        </div>
        <span style={{ width: 60 }} />
      </div>

      <div className="content" key={id}>
        {id === 'how' && (
          <>
            <div className="hero-icon" aria-hidden><Glyph e="🧪" /></div>
            <h1>How it works</h1>
            <p className="muted">Social anxiety is kept going by avoidance, by predicting the worst, and by “safety behaviours” that stop us learning we were okay.</p>
            <Card className="stack">
              <div><p className="bold">1. Predict</p><p className="muted small">Before each challenge, write what you fear will happen.</p></div>
              <div><p className="bold">2. Do it, gently</p><p className="muted small">Start small. Each step is sized for you, and you can always make it smaller.</p></div>
              <div><p className="bold">3. Compare</p><p className="muted small">Afterwards, record what really happened. The gap between fear and reality is where confidence grows.</p></div>
            </Card>
            <p className="small faint">Based on graded exposure and cognitive therapy for social anxiety (Clark &amp; Wells, 1995; Craske et al., 2014).</p>
          </>
        )}

        {id === 'honest' && (
          <>
            <div className="hero-icon" aria-hidden><Glyph e="🤝" /></div>
            <h1>An honest promise</h1>
            <Card className="stack">
              <p><b>Bolder is a self-help tool, not therapy.</b> It can’t diagnose anything, and no app can promise that anxiety will disappear.</p>
              <p className="muted">What we can say: many people find that regular, gradual practice makes anxiety less intense and less in charge of their choices. Progress is rarely a straight line, and that’s normal.</p>
            </Card>
            <Card className="stack">
              <Toggle label="I’m struggling a lot right now" detail="Optional. Private: only you can see this." checked={struggling} onChange={setStruggling} />
              {struggling && (
                <div className="stack-s">
                  <p className="small">Thank you for sharing. Bolder can still help, and talking to a professional could help a lot too. Effective treatment for social anxiety exists.</p>
                  <button className="btn btn-secondary" onClick={() => push({ name: 'safety' })}>See support options</button>
                </div>
              )}
            </Card>
          </>
        )}

        {id === 'goals' && (
          <>
            <h1>What would you like to feel more confident about?</h1>
            <p className="muted">Pick any that fit. This shapes your challenges.</p>
            <div className="stack-s">
              {(Object.keys(GOALS) as Goal[]).map((g) => (
                <button key={g} className="chip" style={{ justifyContent: 'flex-start', minHeight: 52, borderRadius: 16 }}
                  aria-pressed={goals.includes(g)} onClick={() => { haptic('select'); setGoals(toggle(goals, g)) }}>
                  <span aria-hidden><Glyph e={GOALS[g].icon} /></span> {GOALS[g].title}
                </button>
              ))}
            </div>
          </>
        )}

        {id === 'baseline' && (
          <>
            <h1>Where are you starting from?</h1>
            <p className="muted">There are no right answers. This is just so you can see how things change over time.</p>
            <Card className="stack">
              <RatingSlider label="Social anxiety on a typical day" value={anxiety} onChange={setAnxiety} low="None" high="Extreme" />
              <RatingSlider label="Social confidence" value={confidence} onChange={setConfidence} low="Very low" high="Very high" colored={false} />
            </Card>
            <p className="small faint">These are simple self-ratings, not a clinical test.</p>
          </>
        )}

        {id === 'fears' && (
          <>
            <h1>Anything you tend to avoid?</h1>
            <p className="muted">Pick a few to start your personal fear ladder. Bolder orders them from easiest to hardest and builds a plan. You can edit them later. Optional.</p>
            <div className="wrap">
              {FEAR_TEMPLATES.map((f) => (
                <Chip key={f.title} selected={fears.includes(f.title)} onClick={() => setFears(toggle(fears, f.title))}>{f.title}</Chip>
              ))}
            </div>
          </>
        )}

        {id === 'program' && (
          <>
            <h1>Want a guided programme?</h1>
            <p className="muted">Pick one thing to work on. Bolder builds it up gradually over a few weeks, at your pace, and skipping days never costs you anything. Optional: you can start one later.</p>
            <div className="stack-s">
              {PROGRAMS.map((p) => {
                const suggested = p.domain && focusDomains(goals).has(p.domain)
                return (
                  <button key={p.id} className="chip" aria-pressed={programId === p.id} onClick={() => setProgramId(programId === p.id ? null : p.id)}
                    style={{ justifyContent: 'flex-start', borderRadius: 14, padding: '12px 14px', textAlign: 'left' }}>
                    <span className="icon-tile" aria-hidden><Glyph e={p.icon} /></span>
                    <span className="grow">{p.title}<span className="tiny" style={{ display: 'block', fontWeight: 400, opacity: 0.8 }}>{p.stages.length} stages · usually {p.weeks}{suggested ? ' · fits your goals' : ''}</span></span>
                  </button>
                )
              })}
            </div>
            {programId && (
              <Card>
                <RatingSlider label={`How scary does this feel right now? “${PROGRAMS.find((p) => p.id === programId)!.target}”`} value={programSuds} onChange={setProgramSuds} max={100} step={5} low="Not at all" high="Extremely" />
              </Card>
            )}
          </>
        )}

        {id === 'habit' && (
          <>
            <h1>Make it a habit</h1>
            <p className="muted">People who plan <i>when</i> and <i>where</i> are much more likely to follow through (Gollwitzer &amp; Sheeran, 2006).</p>
            <Card className="stack">
              <TextField single label="What should we call you?" value={name} onChange={setName} placeholder="Your first name (optional)" />
              <TextField single label="When will you practise?" hint="Link it to something you already do every day." value={anchor} onChange={setAnchor} placeholder="After I have lunch" />
              <Toggle label="Gentle daily reminder" detail="Never guilt-tripping. Turn off any time." checked={reminders} onChange={setReminders} />
              {reminders && (
                <div className="field">
                  <label htmlFor="time">Reminder time</label>
                  <input id="time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
                </div>
              )}
            </Card>
          </>
        )}

        {id === 'ready' && (
          <>
            <div className="hero-icon" aria-hidden><Glyph e="🚀" /></div>
            <h1 style={{ textAlign: 'center' }}>You’re ready{name.trim() ? `, ${name.trim()}` : ''}</h1>
            <p className="muted" style={{ textAlign: 'center' }}>Your first plan is small on purpose. Expect it to feel a little uncomfortable, and do it anyway. That’s the whole method.</p>
            <Card className="stack-s">
              <p className="bold">Each day you’ll get</p>
              <ul className="icon-list small">
                {([['💡', 'A two-minute lesson'], ['🪜', 'One challenge'], ['📖', 'A reflection'], ['🧘', 'A confidence exercise'], ['💬', 'A conversation prompt']] as const).map(([e, text]) => (
                  <li key={text}><Glyph e={e} /> {text}</li>
                ))}
              </ul>
            </Card>
            <p className="small faint" style={{ textAlign: 'center' }}>Private: only you can see what you write. No ads, no tracking.</p>
          </>
        )}
      </div>

      {id === 'ready'
        ? <button className="btn btn-primary" onClick={finish}>Start my first day</button>
        : <button className={`btn ${skippable ? 'btn-secondary' : 'btn-primary'}`} onClick={next} disabled={!canContinue}>{skippable ? 'Skip for now' : 'Continue'}</button>}
    </div>
  )
}
