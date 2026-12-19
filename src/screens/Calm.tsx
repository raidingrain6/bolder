import { Glyph } from '../components/Glyph'
import { useEffect, useState } from 'react'
import { CALM_TOOLS, calmToolById, type CalmTool } from '../content/calmTools'
import { Card, Icon, Page, RatingSlider } from '../components/ui'
import { formatCitation } from '../content/citations'
import { haptic } from '../lib/haptics'
import { push } from '../lib/nav'
import { logCalm } from '../lib/store'
import { ParticleOrb } from '../components/Particles'

export function CalmTab() {
  return (
    <div className="screen calm-mode">
      <header className="screen-header"><h1>Calm</h1></header>
      <CalmList />
    </div>
  )
}

export function CalmModeScreen() {
  return (
    <Page title="Calm Mode" className="calm-mode">
      <CalmList />
    </Page>
  )
}

function CalmList() {
  return (
    <>
      <h2>You’re safe to feel this.</h2>
      <p className="muted">Anxiety is uncomfortable, and it passes. Pick whatever feels right.</p>
      <div className="stack-s">
        {CALM_TOOLS.map((t) => (
          <button key={t.id} className="card card-pressable row" onClick={() => { haptic('tap'); push({ name: 'calmTool', id: t.id }) }}>
            <span className="icon-tile calm" aria-hidden><Glyph e={t.icon} /></span>
            <span className="grow">
              <span className="bold" style={{ display: 'block' }}>{t.title}</span>
              <span className="small muted">{t.subtitle}</span>
            </span>
            <Icon name="chevron" size={18} />
          </button>
        ))}
      </div>
      <button className="card card-pressable row card-crisis" onClick={() => push({ name: 'safety', crisis: true })}>
        <span className="icon-tile" aria-hidden><Glyph e="☎️" /></span>
        <span className="grow"><span className="bold" style={{ display: 'block' }}>If you’re in crisis</span><span className="small muted">Emergency numbers and helplines for your country</span></span>
      </button>
    </>
  )
}

export function CalmToolScreen({ id }: { id: string }) {
  const tool = calmToolById(id)
  const [stage, setStage] = useState<'before' | 'doing' | 'after'>('before')
  const [before, setBefore] = useState(6)
  const [after, setAfter] = useState(4)
  const [rate, setRate] = useState(true)
  if (!tool) return null

  const finish = () => {
    logCalm({ toolId: tool.id, before: rate ? before : undefined, after: rate ? after : undefined })
    haptic('success')
    history.back()
  }

  return (
    <Page title={tool.title} className="calm-mode">
      <p className="muted" style={{ textAlign: 'center' }}>{tool.subtitle}</p>
      {stage === 'before' && (
        <>
          <Card className="stack">
            <RatingSlider label="How distressed do you feel right now?" value={before} onChange={setBefore} low="Calm" high="Extreme" />
          </Card>
          <button className="btn btn-primary" onClick={() => { setRate(true); setStage('doing') }}>Begin</button>
          <button className="btn btn-ghost" onClick={() => { setRate(false); setStage('doing') }}>Skip rating and begin</button>
          <AboutTool tool={tool} />
        </>
      )}
      {stage === 'doing' && (
        <>
          {tool.kind === 'breath' && <Breathing tool={tool} />}
          {tool.kind === 'grounding' && <Grounding steps={tool.steps ?? []} />}
          {tool.kind === 'steps' && <GuidedSteps steps={tool.steps ?? []} />}
          {tool.caution && <p className="small" style={{ color: 'var(--intense)' }}><Glyph e="⚠️" /> {tool.caution}</p>}
          <button className={`btn ${tool.kind === 'breath' ? 'btn-ghost' : 'btn-primary'}`} onClick={() => (rate ? setStage('after') : finish())}>I’m done</button>
        </>
      )}
      {stage === 'after' && (
        <>
          <Card className="stack">
            <RatingSlider label="How distressed do you feel now?" value={after} onChange={setAfter} low="Calm" high="Extreme" />
            <p className="small muted">{after < before ? `That’s ${before - after} points lower.` : 'No change is okay too. Feelings move at their own pace.'}</p>
          </Card>
          <button className="btn btn-primary" onClick={finish}>Save</button>
          <AboutTool tool={tool} />
        </>
      )}
    </Page>
  )
}

/** Kept out of the way: a calm exercise shouldn't open with study names. Plain words first, then articles, then papers. */
function AboutTool({ tool }: { tool: CalmTool }) {
  return (
    <details className="why about-tool">
      <summary><span>Why this helps · sources</span></summary>
      <div className="stack-s" style={{ marginTop: 10 }}>
        <p className="small">{tool.plain}</p>
        {tool.articles.length > 0 && (
          <>
            <p className="kicker">Read more</p>
            <ul className="article-links">
              {tool.articles.map((a) => (
                <li key={a.url}><a href={a.url} target="_blank" rel="noopener noreferrer">{a.title}</a> <span className="faint">· {a.site}</span></li>
              ))}
            </ul>
          </>
        )}
        {tool.sources.length > 0 && (
          <>
            <p className="kicker">Research behind it</p>
            <ol className="sources">{tool.sources.map((s) => <li key={s.id}>{formatCitation(s)}</li>)}</ol>
          </>
        )}
      </div>
    </details>
  )
}

function Breathing({ tool }: { tool: CalmTool }) {
  const phases = tool.phases ?? []
  const rounds = tool.rounds ?? 6
  const [running, setRunning] = useState(false)
  const [i, setI] = useState(0) // phase counter across rounds
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const total = phases.length * rounds
  const finished = i >= total
  const phase = phases[i % phases.length]

  useEffect(() => {
    if (!running || finished) return
    haptic('soft')
    const t = window.setTimeout(() => setI((n) => n + 1), phase.seconds * 1000)
    return () => window.clearTimeout(t)
  }, [running, i, finished, phase])

  const scale = !running || finished ? 0.7 : reduced ? 0.8 : phase.scale
  return (
    <div className="stack" style={{ alignItems: 'center' }}>
      <div className="breath-stage">
        <div className="breath-orb" aria-hidden style={{ opacity: reduced && running ? (phase.scale > 0.7 ? 1 : 0.6) : 1 }}>
          <ParticleOrb scale={scale} seconds={running && !reduced ? phase?.seconds ?? 1 : 0.6} />
        </div>
        <span className="breath-label" aria-live="polite">
          {finished ? 'Nicely done' : running ? phase.label : 'Ready'}
        </span>
      </div>
      <p className="small muted">{finished ? `${rounds} rounds complete` : running ? `Round ${Math.floor(i / phases.length) + 1} of ${rounds}` : `${rounds} rounds · about ${Math.round((phases.reduce((s, p) => s + p.seconds, 0) * rounds) / 60)} min`}</p>
      {!finished && (
        <button className={`btn ${running ? 'btn-secondary' : 'btn-primary'} btn-compact`} onClick={() => setRunning(!running)}>{running ? 'Pause' : i > 0 ? 'Resume' : 'Start'}</button>
      )}
    </div>
  )
}

function Grounding({ steps }: { steps: string[] }) {
  const counts = [5, 4, 3, 2, 1]
  const [step, setStep] = useState(0)
  const [taps, setTaps] = useState(0)
  if (step >= steps.length) return <Card className="stack-s" style={{ textAlign: 'center' }}><span className="icon-tile lg calm" aria-hidden><Glyph e="🌿" /></span><p className="bold">You’re here, in this moment.</p></Card>
  const need = counts[step]
  return (
    <Card className="stack" style={{ textAlign: 'center' }}>
      <p className="kicker">Step {step + 1} of {steps.length}</p>
      <h2>Notice {steps[step]}</h2>
      <p className="small muted">Name each one silently or out loud, then tap.</p>
      <div className="row" style={{ justifyContent: 'center' }} aria-hidden>
        {Array.from({ length: need }).map((_, k) => <span key={k} style={{ width: 14, height: 14, borderRadius: 7, background: k < taps ? 'var(--accent)' : 'var(--surface-2)', border: '1px solid var(--hairline)' }} />)}
      </div>
      <button className="btn btn-primary" onClick={() => {
        haptic('select')
        if (taps + 1 >= need) { setStep(step + 1); setTaps(0) } else setTaps(taps + 1)
      }}>Noticed one ({taps}/{need})</button>
    </Card>
  )
}

function GuidedSteps({ steps }: { steps: string[] }) {
  const [step, setStep] = useState(0)
  return (
    <Card className="stack">
      <p className="kicker">Step {Math.min(step + 1, steps.length)} of {steps.length}</p>
      <p style={{ fontSize: 19, lineHeight: 1.5 }} aria-live="polite">{steps[Math.min(step, steps.length - 1)]}</p>
      <div className="row">
        {step > 0 && <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setStep(step - 1)}>Back</button>}
        {step < steps.length - 1 && <button className="btn btn-primary" style={{ flex: 2 }} onClick={() => { haptic('soft'); setStep(step + 1) }}>Next</button>}
      </div>
    </Card>
  )
}
