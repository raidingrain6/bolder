import { Glyph } from '../components/Glyph'
import { useEffect, useRef, useState } from 'react'
import { Icon, NotTherapyFootnote, Sheet } from '../components/ui'
import { GREETING, MENU_CHOICES, MODEL_OPTIONS, cloudReply, coachTurn, type CoachContext } from '../lib/coach'
import { activeFear, computeStats, resolveChallenge } from '../lib/engines'
import { haptic } from '../lib/haptics'
import { push } from '../lib/nav'
import { crisisMessage, helpFor, isCrisis } from '../lib/safety'
import { addCoachMessage, clearCoach, getData, useData } from '../lib/store'
import { dayKey } from '../lib/util'
import { programById } from '../content/programs'
import type { AppData } from '../lib/types'

function programSummary(d: AppData): string | undefined {
  const p = d.program && !d.program.finishedAt ? programById(d.program.id) : undefined
  return p ? `${p.title}, stage ${d.program!.stage + 1} of ${p.stages.length} (${p.stages[d.program!.stage].title})` : undefined
}

const QUICK = ['I’m nervous about something coming up', 'Something felt awkward today', 'Suggest a challenge', 'I don’t feel motivated']

function buildContext(): CoachContext {
  const d = getData()
  const stats = computeStats(d)
  const plan = d.plans[dayKey()]
  const c = plan ? resolveChallenge(plan.challengeRef, d.fears) : null
  const drops = d.logs.map((l) => l.anxietyBefore - l.anxietyAfter)
  return {
    unlockedLevel: stats.unlockedLevel,
    suggestedChallenge: c?.title ?? 'Make eye contact and smile at one person',
    suggestedLevel: c?.level ?? 1,
    challengesLogged: stats.challenges,
    averageAnxietyDrop: drops.length ? drops.reduce((a, b) => a + b, 0) / drops.length : null,
    activeFear: activeFear(d.fears)?.title,
    program: programSummary(d),
  }
}

export function cloudReady(): boolean {
  const s = getData().settings
  return s.coachMode === 'cloud' && s.cloudConsent
}

export function CoachTab() {
  const { coach, settings } = useData()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [menu, setMenu] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const cloud = settings.coachMode === 'cloud' && settings.cloudConsent
  const modelName = MODEL_OPTIONS.find((m) => m.id === settings.coachModel)?.name ?? 'Claude'

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [coach.length, busy])

  async function send(raw: string) {
    const message = raw.trim()
    if (!message || busy) return
    haptic('tap')
    setText('')
    const lastCoach = [...getData().coach].reverse().find((m) => m.role === 'assistant')
    const prevFlow = lastCoach?.flow
    addCoachMessage({ role: 'user', text: message })

    // Safety first, always on device: crisis language never goes to coaching, local or cloud.
    if (isCrisis(message)) {
      addCoachMessage({ role: 'assistant', text: crisisMessage(helpFor(getData().settings.country)), safety: true })
      return
    }

    setBusy(true)
    const ctx = buildContext()
    try {
      if (cloudReady()) {
        const history = getData().coach.filter((m) => !m.safety).map((m) => ({ role: m.role, content: m.text }))
        const reply = await cloudReply(history, ctx, getData().settings.coachModel, getData().settings.ownApiKey)
        addCoachMessage({ role: 'assistant', text: reply, source: 'cloud' })
      } else {
        await new Promise((r) => setTimeout(r, 550))
        const turn = coachTurn(message, ctx, prevFlow, getData().coach.length)
        addCoachMessage({ role: 'assistant', text: turn.text, flow: turn.flow, source: 'local' })
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'The cloud coach is unavailable.'
      const turn = coachTurn(message, ctx, prevFlow, getData().coach.length)
      addCoachMessage({ role: 'assistant', text: `${turn.text}\n\n(The cloud coach couldn’t be reached, so the on-device coach answered. ${reason})`, flow: turn.flow, source: 'local' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen" style={{ paddingBottom: 170 }}>
      <header className="screen-header">
        <h1>Coach</h1>
        <button className="icon-btn" aria-label="Coach options" onClick={() => setMenu(true)}><Icon name="more" /></button>
      </header>
      <div className="card flat small row" style={{ padding: '10px 14px' }}>
        <Glyph e={cloud ? '☁️' : '🔒'} />
        <span className="grow muted">
          {cloud ? `${modelName}, through your coach server. Messages are sent off your phone.` : 'On-device coach: private and offline.'} A practice coach, not a therapist.
        </span>
      </div>

      <div className="chat" aria-live="polite">
        <div className="bubble assistant">{GREETING}</div>
        {coach.map((m) => (
          <div key={m.id} className={`bubble ${m.role}${m.safety ? ' safety' : ''}`}>
            {m.text}
            {m.safety && (
              <div style={{ marginTop: 10 }}>
                <button className="btn btn-danger" style={{ minHeight: 44 }} onClick={() => push({ name: 'safety', crisis: true })}>Open support options</button>
              </div>
            )}
          </div>
        ))}
        {busy && <div className="bubble assistant typing" aria-label="Coach is typing"><span /><span /><span /></div>}
        <div ref={endRef} />
      </div>

      {!busy && coach[coach.length - 1]?.flow?.id === 'menu' && (
        <div className="wrap">
          {MENU_CHOICES.map((q) => <button key={q} className="chip" onClick={() => send(q)}>{q}</button>)}
        </div>
      )}
      {coach.length === 0 && (
        <div className="wrap">
          {QUICK.map((q) => <button key={q} className="chip" onClick={() => send(q)}>{q}</button>)}
        </div>
      )}
      <NotTherapyFootnote />

      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text) }}>
        <label htmlFor="coach-input" className="visually-hidden">Message your coach</label>
        <textarea id="coach-input" rows={1} value={text} placeholder="Message your coach" data-testid="coach-input"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text) } }} />
        <button className="send-btn" type="submit" disabled={!text.trim() || busy} aria-label="Send"><Icon name="send" /></button>
      </form>

      <Sheet open={menu} onClose={() => setMenu(false)} label="Coach options">
        <h2>Coach options</h2>
        <button className="btn btn-secondary" onClick={() => { setMenu(false); push({ name: 'settings' }) }}>Coach settings (AI model, cloud)</button>
        <button className="btn btn-danger" onClick={() => { if (confirm('Clear the whole conversation?')) clearCoach(); setMenu(false) }}>Clear conversation</button>
      </Sheet>
    </div>
  )
}
