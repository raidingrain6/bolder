import { Glyph } from '../components/Glyph'
import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PROGRAMS, programById, type Program } from '../content/programs'
import { lessonById } from '../content/lessons'
import { Bar, Card, Icon, Page, RatingSlider, Sheet, Tag, WhyThisWorks } from '../components/ui'
import { haptic } from '../lib/haptics'
import { popAll, push } from '../lib/nav'
import { STAGE_PRACTICES, programRef, stageStatus, statusMessage } from '../lib/program'
import { advanceProgram, celebrate, leaveProgram, startProgram, useData } from '../lib/store'
import { dayKey, formatDate } from '../lib/util'

const HOW_IT_WORKS = 'Each stage has three small steps. Practise them, in any order, a few times. When you’ve done a stage a few times you can move on, but only when it feels right. There are no deadlines and nothing is lost if you take a break.'

// ---------------------------------------------------------------------------
// Picker
// ---------------------------------------------------------------------------

export function ProgramPicker({ compact = false }: { compact?: boolean }) {
  return (
    <div className="stack-s">
      {!compact && <p className="small muted">Pick one thing you’d like to feel more comfortable with. Bolder builds it up gradually over a few weeks, at your pace.</p>}
      {PROGRAMS.map((p) => (
        <button key={p.id} className="card card-pressable row" onClick={() => push({ name: 'programIntro', id: p.id })} data-testid={`program-${p.id}`}>
          <span style={{ fontSize: 30, width: 40, textAlign: 'center' }} aria-hidden><Glyph e={p.icon} /></span>
          <span className="grow">
            <span className="bold" style={{ display: 'block' }}>{p.title}</span>
            <span className="small muted">{p.stages.length} stages · usually {p.weeks}</span>
          </span>
          <Icon name="chevron" size={18} />
        </button>
      ))}
    </div>
  )
}

export function ProgramsScreen() {
  return <Page title="Programmes"><ProgramPicker /></Page>
}

// ---------------------------------------------------------------------------
// Intro + start
// ---------------------------------------------------------------------------

export function ProgramIntroScreen({ id }: { id: string }) {
  const data = useData()
  const program = programById(id)
  const [suds, setSuds] = useState(60)
  if (!program) return <Page title="Programme"><p className="muted">Not found.</p></Page>
  const current = data.program && !data.program.finishedAt ? programById(data.program.id) : undefined
  const isCurrent = current?.id === program.id

  const start = () => {
    if (current && !isCurrent && !confirm(`Switch from “${current.title}”? Your practice so far stays in your history.`)) return
    haptic('success')
    startProgram(program.id, suds)
    const doneToday = !!data.plans[dayKey()]?.done.challenge
    celebrate({ icon: program.icon, title: 'Programme started', message: doneToday
      ? 'You’ve already done today’s challenge, so your first step starts tomorrow. You can try it early in Practice › Programme.'
      : 'Your first step is now today’s challenge. Small and steady is the idea.' })
    popAll()
  }

  return (
    <Page title="Programme">
      <span style={{ fontSize: 48 }} aria-hidden><Glyph e={program.icon} /></span>
      <h1>{program.title}</h1>
      <p className="muted" style={{ fontSize: 18 }}>{program.summary}</p>
      <div className="wrap"><Tag>{program.stages.length} stages</Tag><Tag color="var(--calm)">Usually {program.weeks}</Tag></div>
      <Card className="stack-s"><span className="kicker">How it works</span><p className="small">{HOW_IT_WORKS}</p></Card>
      {program.note && <Card className="tinted stack-s"><p className="small">{program.note}</p></Card>}
      <div className="stack-s">
        <h2 className="section-title">The stages</h2>
        {program.stages.map((s, i) => (
          <Card key={s.title} className="stack-s flat">
            <p className="bold">{i + 1}. {s.title}</p>
            <p className="small muted">{s.focus}</p>
            {s.steps.map((step) => <p key={step.id} className="small">• {step.title}</p>)}
          </Card>
        ))}
      </div>
      <WhyThisWorks text="This is graded exposure, the core of CBT for social anxiety: facing a feared situation in small steps, repeating each step until it feels more manageable, then moving up. Repeating steps with small variations helps the learning stick." evidence="strong" sources={program.sources} />
      {isCurrent ? (
        <p className="small muted" style={{ textAlign: 'center' }}>This is your current programme.</p>
      ) : (
        <Card className="stack">
          <RatingSlider label={`Right now, how scary does this feel? “${program.target}”`} value={suds} onChange={setSuds} max={100} step={5} low="Not at all" high="Extremely" />
          <p className="tiny faint">You’ll rate it again at each stage, so you can see how it changes.</p>
          <button className="btn btn-primary" onClick={start} data-testid="start-program">Start this programme</button>
        </Card>
      )}
    </Page>
  )
}

// ---------------------------------------------------------------------------
// Active programme (Practice tab)
// ---------------------------------------------------------------------------

export function ProgramView() {
  const data = useData()
  const [checkin, setCheckin] = useState(false)
  const [suds, setSuds] = useState(() => data.program?.checkins.at(-1)?.suds ?? 50)
  const state = data.program
  const program = state ? programById(state.id) : undefined
  if (!state || !program) return <ProgramPicker />

  if (state.finishedAt) return <FinishedView program={program} />

  const s = stageStatus(state, data.logs, new Date())!
  const stage = program.stages[s.stageIndex]
  const lesson = lessonById(stage.lessonId)

  const confirmAdvance = () => {
    advanceProgram(suds, program.stages.length)
    setCheckin(false)
    haptic('success')
    celebrate(s.isLastStage
      ? { icon: '🏁', title: 'Programme complete', message: 'You worked through every stage. Keep practising whatever still feels hard.' }
      : { icon: '🌱', title: `Stage ${s.stageIndex + 2} unlocked`, message: 'Take it at your own pace. Repeating easier steps is always fine.' })
  }

  return (
    <div className="stack">
      <Card className="stack-s">
        <div className="row">
          <span style={{ fontSize: 34 }} aria-hidden><Glyph e={program.icon} /></span>
          <div className="grow">
            <p className="bold">{program.title}</p>
            <p className="small muted">Stage {s.stageIndex + 1} of {program.stages.length}: {stage.title}</p>
          </div>
        </div>
        <div className="row" aria-hidden style={{ gap: 4 }}>
          {program.stages.map((_, i) => <span key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: i < s.stageIndex ? 'var(--success)' : i === s.stageIndex ? 'var(--accent)' : 'var(--surface-2)' }} />)}
        </div>
        <p className="small">{stage.focus}</p>
      </Card>

      <Card className={`stack-s${s.ready ? ' tinted' : ''}`} role="status">
        <p className="small">{statusMessage(s)}</p>
        <Bar value={Math.min(s.practices, STAGE_PRACTICES) / STAGE_PRACTICES} />
        {s.ready && (
          <div className="row">
            <button className="btn btn-primary" style={{ flex: 2 }} onClick={() => setCheckin(true)} data-testid="advance">
              {s.isLastStage ? 'Finish programme' : 'Move to the next stage'}
            </button>
          </div>
        )}
      </Card>

      {s.warmUp && (
        <button className="card card-pressable row" onClick={() => push({ name: 'challenge', ref: programRef(program.id, s.warmUp!.id) })}>
          <span className="plan-icon" aria-hidden><Glyph e="🔁" /></span>
          <span className="grow"><span className="tiny faint" style={{ display: 'block' }}>WARM-UP</span><span className="bold">{s.warmUp.title}</span></span>
          <Icon name="chevron" size={18} />
        </button>
      )}

      <div className="stack-s">
        <h2 className="section-title">This stage’s steps</h2>
        {stage.steps.map((step) => (
          <button key={step.id} className="card card-pressable row" onClick={() => push({ name: 'challenge', ref: programRef(program.id, step.id) })}>
            <span className="grow">
              <span className="bold" style={{ display: 'block' }}>{step.title}</span>
              <span className="small muted">{step.detail}</span>
            </span>
            {s.counts[step.id] > 0 ? <Tag color="var(--success)">✓ {s.counts[step.id]}</Tag> : (step.id === s.nextStep.id ? <Tag>Next</Tag> : <Icon name="chevron" size={18} />)}
          </button>
        ))}
        {lesson && (
          <button className="card card-pressable row flat" onClick={() => push({ name: 'lesson', id: lesson.id })}>
            <span aria-hidden style={{ fontSize: 22 }}><Glyph e={lesson.icon} /></span>
            <span className="grow small">Stage reading: <b>{lesson.title}</b></span>
            <Icon name="chevron" size={18} />
          </button>
        )}
      </div>

      <CheckinChart program={program} checkins={state.checkins} />

      {s.stageIndex + 1 < program.stages.length && (
        <div className="stack-s">
          <h2 className="section-title">Coming up</h2>
          {program.stages.slice(s.stageIndex + 1).map((st, i) => (
            <Card key={st.title} className="row flat" style={{ opacity: 0.7 }}>
              <Icon name="lock" size={16} /><span className="small"><b>Stage {s.stageIndex + i + 2}:</b> {st.title}</span>
            </Card>
          ))}
        </div>
      )}

      <button className="btn btn-ghost" onClick={() => { if (confirm('Leave this programme? Your practice stays in your history, and you can start again any time.')) leaveProgram() }}>Leave programme</button>

      <Sheet open={checkin} onClose={() => setCheckin(false)} label="Stage check-in">
        <h2>Quick check-in</h2>
        <RatingSlider label={`How scary does this feel now? “${program.target}”`} value={suds} onChange={setSuds} max={100} step={5} low="Not at all" high="Extremely" />
        {state.checkins[0] && <p className="small muted">When you started: {state.checkins[0].suds}/100</p>}
        <p className="tiny faint">There’s no right answer. Some fear is normal; the aim is for it to have less say over what you do.</p>
        <button className="btn btn-primary" onClick={confirmAdvance} data-testid="confirm-advance">{s.isLastStage ? 'Finish' : 'Next stage'}</button>
        <button className="btn btn-ghost" onClick={() => setCheckin(false)}>Not yet, keep practising</button>
      </Sheet>
    </div>
  )
}

function CheckinChart({ program, checkins }: { program: Program; checkins: { date: string; suds: number; stage: number }[] }) {
  if (checkins.length < 2) {
    return <p className="tiny faint">Fear check-in: {checkins[0]?.suds ?? '–'}/100 at the start. You’ll see a chart once you’ve moved up a stage.</p>
  }
  const rows = checkins.map((c) => ({ date: formatDate(c.date), Fear: c.suds }))
  return (
    <Card className="chart-card stack-s" role="figure" aria-label={`Fear rating for ${program.target}: ${checkins.map((c) => c.suds).join(', ')} out of 100`}>
      <h3>How scary it feels</h3>
      <ResponsiveContainer width="100%" height={150}>
        <LineChart data={rows} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="var(--hairline)" vertical={false} />
          <XAxis dataKey="date" stroke="var(--text-3)" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis domain={[0, 100]} stroke="var(--text-3)" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={{ background: 'var(--surface-solid)', border: '1px solid var(--hairline)', borderRadius: 12, fontSize: 14 }} />
          <Line type="monotone" dataKey="Fear" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </Card>
  )
}

function FinishedView({ program }: { program: Program }) {
  const data = useData()
  const c = data.program!.checkins
  const change = c.length > 1 ? c[0].suds - c[c.length - 1].suds : 0
  return (
    <div className="stack">
      <Card className="stack-s" style={{ textAlign: 'center' }}>
        <span style={{ fontSize: 44 }} aria-hidden><Glyph e="🏁" /></span>
        <p className="bold" style={{ fontSize: 18 }}>You finished “{program.title}”</p>
        <p className="small muted">{change > 0 ? `Your fear rating went from ${c[0].suds} to ${c[c.length - 1].suds}.` : 'Finishing is an achievement in itself, whatever the numbers say.'} Keep using these skills now and then; practice is what keeps progress going.</p>
      </Card>
      <CheckinChart program={program} checkins={c} />
      <h2 className="section-title">Start another programme</h2>
      <ProgramPicker compact />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Today card
// ---------------------------------------------------------------------------

export function TodayProgramCard() {
  const data = useData()
  const state = data.program
  const program = state ? programById(state.id) : undefined
  if (!state || !program || state.finishedAt) {
    return (
      <button className="card card-pressable row" onClick={() => push({ name: 'programs' })} data-testid="today-programs">
        <span style={{ fontSize: 28 }} aria-hidden><Glyph e="🧭" /></span>
        <span className="grow">
          <span className="bold" style={{ display: 'block' }}>{state?.finishedAt ? 'Pick your next programme' : 'Work on one thing over a few weeks'}</span>
          <span className="small muted">Guided programmes build up gradually, at your pace.</span>
        </span>
        <Icon name="chevron" size={18} />
      </button>
    )
  }
  const s = stageStatus(state, data.logs, new Date())!
  return (
    <Card className="stack-s">
      <div className="row-between">
        <span className="kicker"><Glyph e={program.icon} /> Your programme</span>
        <span className="tiny faint">Stage {s.stageIndex + 1} of {program.stages.length}</span>
      </div>
      <p className="bold">{program.title}</p>
      <p className="small muted">{statusMessage(s)}</p>
      <Bar value={Math.min(s.practices, STAGE_PRACTICES) / STAGE_PRACTICES} />
    </Card>
  )
}
