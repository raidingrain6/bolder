import { Glyph } from '../components/Glyph'
import { useState } from 'react'
import { Card, Chip, Icon, RatingSlider, TextField, Toggle } from '../components/ui'
import { ParticleHero } from '../components/Particles'
import { haptic } from '../lib/haptics'
import { push } from '../lib/nav'
import { requestNotificationPermission, scheduleReminderCheck } from '../lib/reminders'
import { PROGRAMS } from '../content/programs'
import { focusDomains } from '../lib/engines'
import { closeAccount, currentAccountId, ensureTodayPlan, getData, refresh, saveFear, startProgram, update } from '../lib/store'
import { getAccount, removeAccount, renameAccount } from '../lib/accounts'
import { forceSignOut, pendingEmail, rememberEmail, sendEmailCode } from '../lib/cloud/account'
import { cloudEnabled } from '../lib/cloud/client'
import { GoogleButton, validEmail } from './CloudAuth'
import { GOALS, type Domain, type Goal } from '../lib/types'

const PAGES = ['how', 'goals', 'baseline', 'fears', 'program', 'habit', 'ready'] as const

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
  const [error, setError] = useState('')
  const [email, setEmail] = useState(() => pendingEmail(currentAccountId())?.email ?? '')

  const id = PAGES[page]
  const accountId = currentAccountId()
  const guest = cloudEnabled && !!accountId && !getAccount(accountId)?.cloud && !getAccount(accountId)?.demo
  const canContinue = id !== 'goals' || goals.length > 0
  // Optional pages say “Skip” until something is chosen, so it’s clear nothing is required.
  const skippable = (id === 'fears' && fears.length === 0) || (id === 'program' && !programId) || (id === 'habit' && !anchor.trim() && !reminders && !name.trim())
  const next = () => { haptic('tap'); setPage((p) => Math.min(p + 1, PAGES.length - 1)); window.scrollTo({ top: 0 }) }
  const back = () => { haptic('tap'); setPage((p) => Math.max(p - 1, 0)); window.scrollTo({ top: 0 }) }
  /** Back from the first page returns to the welcome screen. A profile that never finished setup is empty, so it's thrown away. */
  const leave = () => {
    haptic('tap')
    const acc = accountId ? getAccount(accountId) : undefined
    if (acc?.cloud) { void forceSignOut(); return }
    const empty = !getData().onboarded
    closeAccount()
    if (accountId && acc && !acc.demo && empty) removeAccount(accountId)
  }
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  /** A new profile gives its email first: it's kept, and a code is sent in the background. */
  async function start() {
    if (guest && accountId) {
      if (!validEmail(email)) return
      rememberEmail(email, accountId)
      void sendEmailCode(email, { accountId, name })
    }
    await finish()
  }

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
    if (accountId && name.trim()) renameAccount(accountId, name)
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
    <div className="onboarding onboarding-flow">
      <div className="row-between">
        <button className="icon-btn" onClick={page > 0 ? back : leave} aria-label={page > 0 ? 'Back' : 'Back to the start'}><Icon name="back" /></button>
        <div className="progress-steps" role="progressbar" aria-label="Setup progress" aria-valuemin={1} aria-valuemax={PAGES.length} aria-valuenow={page + 1}>
          {PAGES.map((p, i) => <span key={p} className={i < page ? 'done' : i === page ? 'on' : ''} />)}
        </div>
        <span style={{ width: 44 }} />
      </div>

      <div className="content" key={id}>
        {id === 'how' && (
          <>
            <p className="kicker-soft">How Bolder works</p>
            <h1 className="display">Confidence grows when you <em>test your fears</em>, gently.</h1>
            <div className="steps">
              {[
                ['Predict', 'Before a small challenge, write down what you fear will happen.'],
                ['Do it', 'Start small. Every step is sized for you, and you can always make it smaller.'],
                ['Compare', 'Afterwards, note what really happened. The gap between fear and reality is where confidence grows.'],
              ].map(([t, d], i) => (
                <div key={t} className="step-row"><span className="step-num">{i + 1}</span><span><b>{t}</b><span className="small muted" style={{ display: 'block' }}>{d}</span></span></div>
              ))}
            </div>
            <Card className="stack-s">
              <p className="small"><b>Self-help, not therapy.</b> Bolder can’t diagnose anything, and no app can promise anxiety will disappear. Many people find regular, gradual practice makes it less intense and less in charge of their choices.</p>
              <Toggle label="I’m struggling a lot right now" detail="Optional and private." checked={struggling} onChange={setStruggling} />
              {struggling && (
                <div className="stack-s">
                  <p className="small">Thank you for sharing. Bolder can still help, and talking to a professional could help a lot too. Effective treatment for social anxiety exists.</p>
                  <button className="btn btn-secondary" onClick={() => push({ name: 'safety' })}>See support options</button>
                </div>
              )}
            </Card>
            <p className="tiny faint">Based on graded exposure and cognitive therapy for social anxiety (Clark &amp; Wells, 1995; Craske et al., 2014).</p>
          </>
        )}

        {id === 'goals' && (
          <>
            <p className="kicker-soft">About you</p>
            <h1 className="display">What would you like to feel <em>more at ease</em> with?</h1>
            <p className="muted">Pick any that fit. This shapes your challenges.</p>
            <div className="choice-grid">
              {(Object.keys(GOALS) as Goal[]).map((g) => (
                <button key={g} className="choice" aria-pressed={goals.includes(g)} onClick={() => { haptic('select'); setGoals((list) => toggle(list, g)) }}>
                  <span className="choice-icon" aria-hidden><Glyph e={GOALS[g].icon} /></span>
                  <span>{GOALS[g].title}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {id === 'baseline' && (
          <>
            <p className="kicker-soft">Starting point</p>
            <h1 className="display">Where are you <em>starting</em> from?</h1>
            <p className="muted">No right answers. This is just so you can see how things change over time.</p>
            <Card className="stack">
              <RatingSlider label="Social anxiety on a typical day" value={anxiety} onChange={setAnxiety} low="None" high="Extreme" />
              <RatingSlider label="Social confidence" value={confidence} onChange={setConfidence} low="Very low" high="Very high" colored={false} />
            </Card>
            <p className="tiny faint">Simple self-ratings, not a clinical test.</p>
          </>
        )}

        {id === 'fears' && (
          <>
            <p className="kicker-soft">Your ladder</p>
            <h1 className="display">Anything you tend to <em>avoid</em>?</h1>
            <p className="muted">Pick a few. Bolder orders them from easiest to hardest and builds your plan. You can edit them later.</p>
            <div className="wrap">
              {FEAR_TEMPLATES.map((f) => (
                <Chip key={f.title} selected={fears.includes(f.title)} onClick={() => setFears((list) => toggle(list, f.title))}>{f.title}</Chip>
              ))}
            </div>
          </>
        )}

        {id === 'program' && (
          <>
            <p className="kicker-soft">Optional</p>
            <h1 className="display">Want a <em>guided</em> programme?</h1>
            <p className="muted">Pick one thing to work on. It builds up over a few weeks at your pace, and skipping days never costs you anything.</p>
            <div className="stack-s">
              {PROGRAMS.map((p) => {
                const suggested = p.domain && focusDomains(goals).has(p.domain)
                return (
                  <button key={p.id} className="choice choice-wide" aria-pressed={programId === p.id} onClick={() => { haptic('select'); setProgramId(programId === p.id ? null : p.id) }}>
                    <span className="choice-icon" aria-hidden><Glyph e={p.icon} /></span>
                    <span className="grow">{p.title}<span className="tiny" style={{ display: 'block', fontWeight: 500, opacity: 0.75 }}>{p.stages.length} stages · usually {p.weeks}{suggested ? ' · fits your goals' : ''}</span></span>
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
            <p className="kicker-soft">Make it stick</p>
            <h1 className="display">When will you <em>practise</em>?</h1>
            <p className="muted">People who plan <i>when</i> and <i>where</i> are much more likely to follow through (Gollwitzer &amp; Sheeran, 2006).</p>
            <Card className="stack">
              <TextField single label="What should we call you?" value={name} onChange={setName} placeholder="First name or nickname (optional)" />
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
            <div className="ready-hero" aria-hidden><ParticleHero shape="blossom" y={0.5} /></div>
            <h1 className="display" style={{ textAlign: 'center' }}>You’re ready{name.trim() ? `, ${name.trim()}` : ''}.</h1>
            <p className="muted" style={{ textAlign: 'center' }}>Your first plan is small on purpose. Expect it to feel a little uncomfortable, and do it anyway. That’s the whole method.</p>
            <Card className="stack-s">
              <p className="bold">Each day you’ll get</p>
              <ul className="icon-list small">
                {([['💡', 'A two-minute lesson'], ['🪜', 'One challenge'], ['📖', 'A reflection'], ['🧘', 'A confidence exercise'], ['💬', 'A conversation prompt']] as const).map(([e, text]) => (
                  <li key={text}><Glyph e={e} /> {text}</li>
                ))}
              </ul>
            </Card>
          </>
        )}
      </div>

      {id === 'ready' ? (
        <div className="stack-s">
          {guest && (
            <div className="field">
              <label>
                <span className="label" style={{ display: 'block', marginBottom: 6 }}>Your email</span>
                <input className="input" type="email" value={email} autoComplete="email" autoCapitalize="none" spellCheck={false}
                  onChange={(e) => setEmail(e.target.value)} data-testid="onboarding-email" />
              </label>
              <span className="hint">We’ll email you a code. Confirm it in Settings whenever you like to back up your progress and turn on practice calls.</span>
            </div>
          )}
          <button className="btn btn-primary" onClick={start} disabled={guest && !validEmail(email)} data-testid="finish-onboarding">Start my first day</button>
          {guest && (
            <>
              <GoogleButton importFrom={accountId ?? undefined} before={finish} onError={setError} label="Start with Google instead" />
              {error && <p className="small" role="alert" style={{ color: 'var(--intense)' }}>{error}</p>}
            </>
          )}
        </div>
      ) : (
        <button className={`btn ${skippable ? 'btn-glass' : 'btn-primary'}`} onClick={next} disabled={!canContinue}>{skippable ? 'Skip for now' : 'Continue'}</button>
      )}
    </div>
  )
}
