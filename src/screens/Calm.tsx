import { Glyph } from '../components/Glyph'
import { useEffect, useRef, useState } from 'react'
import { CALM_TOOLS, calmToolById, type CalmTool } from '../content/calmTools'
import { Card, Icon, Page, RatingSlider, Toggle } from '../components/ui'
import { cueClip, playClip, playCue, stopVoice, unlockVoice, useVoicePref, voiceScript } from '../lib/voice'
import { formatCitation } from '../content/citations'
import { haptic } from '../lib/haptics'
import { push } from '../lib/nav'
import { logCalm } from '../lib/store'
import { ParticleBox, ParticleOrb } from '../components/Particles'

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
  const [voice, setVoice] = useVoicePref(tool?.kind === 'breath')
  useEffect(() => () => stopVoice(), [])
  if (!tool) return null
  const hasVoice = !!voiceScript(tool.id)
  const breath = tool.kind === 'breath'
  const switchVoice = (v: boolean) => { if (v) unlockVoice(); setVoice(v) }
  const begin = (withRating: boolean) => { if (voice) unlockVoice(); setRate(withRating); setStage('doing') }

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
          {hasVoice && breath && (
            <Card>
              <Toggle label="Voice guide" detail="A soft voice counts each breath with you, so you can close your eyes." checked={voice} onChange={switchVoice} />
            </Card>
          )}
          <button className="btn btn-primary" onClick={() => begin(true)}>Begin</button>
          <button className="btn btn-ghost" onClick={() => begin(false)}>Skip rating and begin</button>
          {hasVoice && !breath && (
            <button className="voice-quiet" aria-pressed={voice} onClick={() => switchVoice(!voice)}>
              <SpeakerIcon on={voice} /> {voice ? 'Voice guide on: the steps are read aloud' : 'Prefer to listen with your eyes closed? Turn on the voice guide'}
            </button>
          )}
          <AboutTool tool={tool} />
        </>
      )}
      {stage === 'doing' && (
        <>
          {hasVoice && breath && (
            <button className="voice-pill" aria-pressed={voice} onClick={() => switchVoice(!voice)}>
              <SpeakerIcon on={voice} /> {voice ? 'Voice guide on' : 'Voice guide off'}
            </button>
          )}
          {tool.kind === 'breath' && <Breathing tool={tool} voice={voice} />}
          {tool.kind === 'grounding' && <Grounding toolId={tool.id} steps={tool.steps ?? []} voice={voice} />}
          {tool.kind === 'steps' && <GuidedSteps toolId={tool.id} steps={tool.steps ?? []} voice={voice} />}
          {hasVoice && !breath && (
            <button className="voice-quiet" aria-pressed={voice} onClick={() => switchVoice(!voice)}>
              <SpeakerIcon on={voice} /> {voice ? 'Turn off the voice' : 'Read the steps aloud'}
            </button>
          )}
          {tool.caution && <p className="small" style={{ color: 'var(--intense)' }}><Glyph e="⚠️" /> {tool.caution}</p>}
          <button className={`btn ${tool.kind === 'breath' ? 'btn-ghost' : 'btn-primary'}`} onClick={() => { stopVoice(); if (rate) setStage('after'); else finish() }}>I’m done</button>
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

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4z" />
      {on ? <><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></> : <path d="m16 9 5 6M21 9l-5 6" />}
    </svg>
  )
}

function Breathing({ tool, voice }: { tool: CalmTool; voice: boolean }) {
  const phases = tool.phases ?? []
  const rounds = tool.rounds ?? 6
  const [running, setRunning] = useState(false)
  const [intro, setIntro] = useState(false)
  const introPlayed = useRef(false)
  const paused = useRef(false)
  const script = voiceScript(tool.id)
  const [i, setI] = useState(0) // phase counter across rounds
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const total = phases.length * rounds
  const finished = i >= total
  const phase = phases[i % phases.length]

  useEffect(() => {
    if (!running || finished) return
    haptic('soft')
    if (voice && script?.cues?.[phase.label]) playCue(tool.id, cueClip(phase.label))
    const t = window.setTimeout(() => setI((n) => n + 1), phase.seconds * 1000)
    return () => window.clearTimeout(t)
  }, [running, i, finished, phase, voice, script, tool.id])

  useEffect(() => { if (finished && voice && script?.outro) void playClip(tool.id, 'outro') }, [finished, voice, script, tool.id])

  /** With the voice on, the first start is introduced before the counting begins. */
  const toggle = () => {
    if (running || intro) { paused.current = true; stopVoice(); setRunning(false); setIntro(false); return }
    if (voice && script?.intro && !introPlayed.current) {
      unlockVoice()
      introPlayed.current = true
      paused.current = false
      setIntro(true)
      // If the intro can't play (offline, audio blocked), start the breathing anyway, unless they paused.
      void playClip(tool.id, 'intro').then(() => { setIntro(false); if (!paused.current) setRunning(true) })
      return
    }
    setRunning(true)
  }

  const scale = !running || finished ? 0.7 : reduced ? 0.8 : phase.scale
  return (
    <div className="stack" style={{ alignItems: 'center' }}>
      <div className="breath-stage">
        <div className="breath-orb" aria-hidden style={{ opacity: reduced && running ? (phase.scale > 0.7 ? 1 : 0.6) : 1 }}>
          {tool.visual === 'box'
            ? <ParticleBox step={finished ? 0 : i} seconds={phase?.seconds ?? 4} running={running && !finished && !reduced} />
            : <ParticleOrb scale={scale} seconds={running && !reduced ? phase?.seconds ?? 1 : 0.6} />}
        </div>
        <span className="breath-label" aria-live="polite">
          {finished ? 'Nicely done' : running ? phase.label : intro ? 'Listen…' : 'Ready'}
        </span>
      </div>
      <p className="small muted">{finished ? `${rounds} rounds complete` : running ? `Round ${Math.floor(i / phases.length) + 1} of ${rounds}` : `${rounds} rounds · about ${Math.round((phases.reduce((s, p) => s + p.seconds, 0) * rounds) / 60)} min`}</p>
      {!finished && (
        <button className={`btn ${running || intro ? 'btn-secondary' : 'btn-primary'} btn-compact`} onClick={toggle}>{running || intro ? 'Pause' : i > 0 ? 'Resume' : 'Start'}</button>
      )}
    </div>
  )
}

function Grounding({ toolId, steps, voice }: { toolId: string; steps: string[]; voice: boolean }) {
  const counts = [5, 4, 3, 2, 1]
  const [step, setStep] = useState(0)
  const [taps, setTaps] = useState(0)
  const introPlayed = useRef(false)
  useEffect(() => {
    if (!voice) return
    let alive = true
    const script = voiceScript(toolId)
    void (async () => {
      if (step === 0 && !introPlayed.current && script?.intro) {
        const ok = await playClip(toolId, 'intro')
        if (!alive || !ok) return
        introPlayed.current = true
      }
      if (step < steps.length) await playClip(toolId, `step-${step}`)
      else if (script?.outro) await playClip(toolId, 'outro')
    })()
    return () => { alive = false; stopVoice() }
  }, [step, voice, toolId, steps.length])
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

/** Written steps. With the voice on, each step is read aloud and the guide moves on by itself after a pause,
 *  long enough to actually do it; Back, Next and Pause still work. */
function GuidedSteps({ toolId, steps, voice }: { toolId: string; steps: string[]; voice: boolean }) {
  const [step, setStep] = useState(0)
  const [paused, setPaused] = useState(false)
  const [done, setDone] = useState(false)
  const introPlayed = useRef(false)
  const script = voiceScript(toolId)

  useEffect(() => {
    if (!voice || paused || done) return
    let alive = true, timer = 0
    void (async () => {
      if (step === 0 && !introPlayed.current && script?.intro) {
        const ok = await playClip(toolId, 'intro')
        if (!alive || !ok) return
        introPlayed.current = true
      }
      if (!(await playClip(toolId, `step-${step}`)) || !alive) return
      const wait = (script?.steps?.[step]?.pause ?? 4) * 1000
      timer = window.setTimeout(async () => {
        if (!alive) return
        if (step < steps.length - 1) { haptic('soft'); setStep(step + 1) }
        else { setDone(true); if (script?.outro) await playClip(toolId, 'outro') }
      }, wait)
    })()
    return () => { alive = false; window.clearTimeout(timer); stopVoice() }
  }, [step, voice, paused, done, toolId, steps.length, script])

  const go = (n: number) => { haptic('soft'); setDone(false); setStep(n) }
  return (
    <Card className="stack">
      <p className="kicker">Step {Math.min(step + 1, steps.length)} of {steps.length}</p>
      <p style={{ fontSize: 19, lineHeight: 1.5 }} aria-live="polite">{steps[Math.min(step, steps.length - 1)]}</p>
      <div className="row">
        {step > 0 && <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => go(step - 1)}>Back</button>}
        {voice && !done && <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => { if (paused) unlockVoice(); setPaused(!paused) }}>{paused ? 'Resume' : 'Pause'}</button>}
        {step < steps.length - 1 && <button className="btn btn-primary" style={{ flex: 2 }} onClick={() => go(step + 1)}>Next</button>}
      </div>
    </Card>
  )
}
