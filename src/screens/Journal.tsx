import { Glyph } from '../components/Glyph'
import { useMemo, useState } from 'react'
import { sources } from '../content/citations'
import { Bar, Card, Chip, Icon, Page, RatingSlider, TextField, WhyThisWorks } from '../components/ui'
import { detectDistortions } from '../lib/coach'
import { push, replace } from '../lib/nav'
import { isCrisis } from '../lib/safety'
import { deleteRecord, saveRecord, useData } from '../lib/store'
import { DISTORTIONS, EMOTIONS, type Distortion, type Emotion, type ThoughtRecord } from '../lib/types'
import { formatDate } from '../lib/util'

export function JournalList() {
  const { records } = useData()
  return (
    <div className="stack">
      <p className="small muted">A thought record helps you catch an anxious thought, check it against the evidence, and find a more balanced view.</p>
      <button className="btn btn-primary" onClick={() => push({ name: 'recordNew' })} data-testid="journal-new"><Icon name="plus" /> New thought record</button>
      {records.length === 0 && (
        <Card className="stack-s" style={{ textAlign: 'center' }}>
          <p style={{ fontSize: 36 }} aria-hidden><Glyph e="📝" /></p>
          <p className="bold">No entries yet</p>
          <p className="small muted">Next time a social moment bothers you, write it down here. It takes about five minutes.</p>
        </Card>
      )}
      {records.map((r) => (
        <button key={r.id} className="card card-pressable stack-s" onClick={() => push({ name: 'record', id: r.id })}>
          <span className="row-between"><span className="tiny faint">{formatDate(r.date, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            <span className="tiny" style={{ color: 'var(--success)' }}>Belief {r.beliefBefore}% → {r.beliefAfter}%</span></span>
          <span className="bold">{r.situation || 'Untitled'}</span>
          <span className="small muted">“{r.thought}”</span>
        </button>
      ))}
      <WhyThisWorks text="Cognitive restructuring (examining thoughts against evidence) is a core part of CBT for social anxiety, the best-supported psychological treatment for it. The aim is accuracy, not forced positivity."
        evidence="strong" sources={sources('beck1979', 'clarkWells1995', 'clark2006')} />
    </div>
  )
}

const STEPS = ['Situation', 'Thought', 'Feeling', 'Thinking traps', 'Evidence for', 'Evidence against', 'Balanced thought', 'Re-rate'] as const

export function ThoughtRecordEditor() {
  const [step, setStep] = useState(0)
  const [r, setR] = useState<Omit<ThoughtRecord, 'id' | 'date'>>({
    situation: '', thought: '', beliefBefore: 70, emotion: 'anxious', intensityBefore: 70, distortions: [],
    evidenceFor: '', evidenceAgainst: '', balancedThought: '', beliefAfter: 40, intensityAfter: 40, outcome: '',
  })
  const set = (patch: Partial<typeof r>) => setR((prev) => ({ ...prev, ...patch }))
  const suggested = useMemo(() => detectDistortions(`${r.thought} ${r.situation}`), [r.thought, r.situation])
  const canNext = step !== 0 ? (step !== 1 || r.thought.trim().length > 0) : r.situation.trim().length > 0
  const last = step === STEPS.length - 1

  function save() {
    saveRecord({ ...r, situation: r.situation.trim(), thought: r.thought.trim() })
    const text = [r.situation, r.thought, r.evidenceFor, r.evidenceAgainst, r.balancedThought, r.outcome].join(' ')
    if (isCrisis(text)) replace({ name: 'safety', crisis: true })
    else history.back()
  }

  return (
    <Page title="Thought record">
      <div className="stack-s">
        <div className="row-between small"><span className="bold">{STEPS[step]}</span><span className="faint">{step + 1} of {STEPS.length}</span></div>
        <Bar value={(step + 1) / STEPS.length} />
      </div>
      <Card className="stack" key={step}>
        {step === 0 && <TextField label="What happened?" hint="Where were you, who was there, what was going on?" value={r.situation} onChange={(situation) => set({ situation })} placeholder="In class, I was asked a question and went blank." />}
        {step === 1 && (
          <>
            <TextField label="What went through your mind?" hint="The thought that bothered you most. Write it the way it sounded." value={r.thought} onChange={(thought) => set({ thought })} placeholder="Everyone thinks I’m stupid." />
            <RatingSlider label="How much do you believe it?" value={r.beliefBefore} onChange={(v) => set({ beliefBefore: v })} max={100} step={5} suffix="%" colored={false} />
          </>
        )}
        {step === 2 && (
          <>
            <div className="field">
              <span className="label">What did you feel?</span>
              <div className="wrap">{EMOTIONS.map((e: Emotion) => <Chip key={e} selected={r.emotion === e} onClick={() => set({ emotion: e })}>{e}</Chip>)}</div>
            </div>
            <RatingSlider label="How strong was it?" value={r.intensityBefore} onChange={(v) => set({ intensityBefore: v })} max={100} step={5} suffix="%" />
          </>
        )}
        {step === 3 && (
          <>
            <p className="small muted">Do any of these fit? {suggested.length > 0 && 'Suggestions are highlighted from what you wrote, but you decide.'}</p>
            <div className="stack-s">
              {(Object.keys(DISTORTIONS) as Distortion[]).map((d) => {
                const on = r.distortions.includes(d)
                return (
                  <button key={d} className="chip" aria-pressed={on} style={{ justifyContent: 'flex-start', textAlign: 'left', borderRadius: 14, padding: '10px 14px', flexDirection: 'column', alignItems: 'flex-start', ...(suggested.includes(d) && !on ? { borderColor: 'var(--accent)' } : {}) }}
                    onClick={() => set({ distortions: on ? r.distortions.filter((x) => x !== d) : [...r.distortions, d] })}>
                    <span>{DISTORTIONS[d].title}{suggested.includes(d) ? ' · suggested' : ''}</span>
                    <span className="tiny" style={{ fontWeight: 400, opacity: 0.85 }}>{DISTORTIONS[d].explanation}</span>
                  </button>
                )
              })}
            </div>
          </>
        )}
        {step === 4 && <TextField label="What supports the thought?" hint="Facts only: things a camera would have recorded." value={r.evidenceFor} onChange={(evidenceFor) => set({ evidenceFor })} rows={4} />}
        {step === 5 && (
          <>
            <TextField label="What doesn’t support it?" hint="Anything that doesn’t fit the thought, however small." value={r.evidenceAgainst} onChange={(evidenceAgainst) => set({ evidenceAgainst })} rows={4} />
            {r.distortions.length > 0 && (
              <div className="stack-s">
                <p className="small bold">Questions to try:</p>
                {r.distortions.map((d) => <p key={d} className="small muted">• {DISTORTIONS[d].question}</p>)}
              </div>
            )}
          </>
        )}
        {step === 6 && (
          <>
            <TextField label="A more balanced thought" hint="Not forced positivity. What would a fair, kind observer say?" value={r.balancedThought} onChange={(balancedThought) => set({ balancedThought })} rows={4}
              placeholder="I went blank for a moment, which happens to everyone. Most people probably didn’t think about it much." />
          </>
        )}
        {step === 7 && (
          <>
            <p className="small muted">Original thought: “{r.thought}” ({r.beliefBefore}%)</p>
            <RatingSlider label="How much do you believe it now?" value={r.beliefAfter} onChange={(v) => set({ beliefAfter: v })} max={100} step={5} suffix="%" colored={false} />
            <RatingSlider label={`How strong is the ${r.emotion} feeling now?`} value={r.intensityAfter} onChange={(v) => set({ intensityAfter: v })} max={100} step={5} suffix="%" />
            <TextField label="What will you do next? (optional)" value={r.outcome} onChange={(outcome) => set({ outcome })} placeholder="Ask one question in the next class too." rows={2} />
            <p className="tiny faint">Even a small drop is meaningful. If nothing shifted, that’s okay too. Sometimes it takes a few records.</p>
          </>
        )}
      </Card>
      <div className="row">
        {step > 0 && <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setStep(step - 1)}>Back</button>}
        {last
          ? <button className="btn btn-primary" style={{ flex: 2 }} onClick={save}>Save</button>
          : <button className="btn btn-primary" style={{ flex: 2 }} disabled={!canNext} onClick={() => setStep(step + 1)}>Next</button>}
      </div>
    </Page>
  )
}

export function JournalRecordScreen({ id }: { id: string }) {
  const { records } = useData()
  const r = records.find((x) => x.id === id)
  if (!r) return <Page title="Entry"><p className="muted">This entry was deleted.</p></Page>
  const rows: [string, string][] = [
    ['Situation', r.situation], ['Thought', `“${r.thought}” (${r.beliefBefore}% believed)`], ['Feeling', `${r.emotion}, ${r.intensityBefore}%`],
    ['Thinking traps', r.distortions.map((d) => DISTORTIONS[d].title).join(', ') || 'None chosen'],
    ['Evidence for', r.evidenceFor || '—'], ['Evidence against', r.evidenceAgainst || '—'], ['Balanced thought', r.balancedThought || '—'],
    ['After', `Belief ${r.beliefAfter}% · ${r.emotion} ${r.intensityAfter}%`], ['Next step', r.outcome || '—'],
  ]
  return (
    <Page title={formatDate(r.date, { day: 'numeric', month: 'long', year: 'numeric' })}>
      {rows.map(([k, v]) => (
        <Card key={k} className="stack-s flat"><span className="kicker">{k}</span><p style={{ whiteSpace: 'pre-wrap' }}>{v}</p></Card>
      ))}
      <button className="btn btn-danger" onClick={() => { if (confirm('Delete this entry? This can’t be undone.')) { deleteRecord(r.id); history.back() } }}><Icon name="trash" /> Delete entry</button>
    </Page>
  )
}
