import { Glyph } from '../components/Glyph'
import { useEffect, useRef, useState } from 'react'
import { CALL_TOPICS, callTopicById } from '../content/callTopics'
import { Card, Chip, Page, RatingSlider, Sheet, TextField, Toggle, toast } from '../components/ui'
import { haptic } from '../lib/haptics'
import { push } from '../lib/nav'
import { currentAccountId, isDemo, logPeerCall, updateSettings, useData } from '../lib/store'
import { cloudEnabled, supabase } from '../lib/cloud/client'
import { openPhone, randomNickname, relayServers, type CallMessage, type Incoming, type Match, type Phone } from '../lib/calls/match'
import { joinLobby, type Lobby, type Waiting } from '../lib/calls/lobby'
import { KEEP_DAYS, deleteRecording, saveRecording, startRecording, uploadRecording, type Recording } from '../lib/calls/recordings'
import { VOICE_MODES, openVoice, type VoiceChain, type VoiceMode } from '../lib/calls/voice'
import { uid } from '../lib/util'
import { getAccount } from '../lib/accounts'

const REPORT_EMAIL = (import.meta.env.VITE_REPORT_EMAIL as string | undefined)?.trim() || ''
const REASONS = ['Rude or hurtful', 'Sexual or inappropriate', 'Hate or harassment', 'Asked for personal details', 'Seemed under 18', 'Seemed in danger', 'Something else']

type Stage = 'setup' | 'lobby' | 'connecting' | 'call' | 'after'

export function CallsScreen() {
  const { settings } = useData()
  const agreed = !!settings.callsAgreed
  const [stage, setStage] = useState<Stage>('setup')
  const [topic, setTopic] = useState(CALL_TOPICS[0].id)
  const [voice, setVoice] = useState<VoiceMode>('off')
  const [before, setBefore] = useState(5)
  const [after, setAfter] = useState(4)
  const [error, setError] = useState('')
  const [relay, setRelay] = useState<RTCIceServer[] | null | 'checking'>('checking')
  const [localTest, setLocalTest] = useState(false)
  const [partner, setPartner] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [muted, setMuted] = useState(false)
  const [prompt, setPrompt] = useState(0)
  const [ended, setEnded] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [reported, setReported] = useState(false)
  const [share, setShare] = useState('')
  const [offered, setOffered] = useState(false)
  const [theirShare, setTheirShare] = useState<string | null>(null)
  const [declined, setDeclined] = useState(false)
  const [others, setOthers] = useState<Waiting[]>([])
  const [live, setLive] = useState(false)
  const [ringing, setRinging] = useState<Incoming | null>(null)
  const [calling, setCalling] = useState<Waiting | null>(null)
  const [notice, setNotice] = useState('')

  const me = useRef(randomNickname())
  const abort = useRef<AbortController | null>(null)
  const match = useRef<Match | null>(null)
  const chain = useRef<VoiceChain | null>(null)
  const audio = useRef<HTMLAudioElement>(null)
  const recorder = useRef<ReturnType<typeof startRecording> | null>(null)
  const recordingId = useRef('')
  const callId = useRef('')
  const startedAt = useRef(0)
  const offeredRef = useRef(false)
  const phone = useRef<Phone | null>(null)
  const lobby = useRef<Lobby | null>(null)
  const ringAbort = useRef<AbortController | null>(null)
  /** The match whose audio is still connecting. */
  const connectingTo = useRef<Match | null>(null)

  useEffect(() => { relayServers().then(setRelay) }, [])
  useEffect(() => {
    if (stage !== 'call') return
    const t = window.setInterval(() => setSeconds(Math.round((Date.now() - startedAt.current) / 1000)), 1000)
    return () => window.clearInterval(t)
  }, [stage])
  // Leaving the screen always hangs up and releases the microphone.
  useEffect(() => () => { abort.current?.abort(); ringAbort.current?.abort(); match.current?.close(); chain.current?.stop(); lobby.current?.leave(); phone.current?.close() }, [])

  const t = callTopicById(topic)!
  // With accounts switched on, calls need a signed-in account so recordings and reports can be kept safely.
  const demo = isDemo()
  const accountId = currentAccountId()
  const needsAccount = cloudEnabled && (demo || !(accountId && getAccount(accountId)?.cloud))
  const canCall = !needsAccount && relay !== 'checking' && (relay !== null || localTest)

  const iceServers = () => (relay && relay !== 'checking' ? relay : [{ urls: 'stun:stun.l.google.com:19302' }])

  /** Go online: open a call line and appear in the waiting room. */
  async function start() {
    setError('')
    setNotice('')
    haptic('tap')
    const online = new AbortController()
    abort.current = online
    setStage('lobby')
    setLive(false)
    try {
      const p = await openPhone({ name: me.current, iceServers: iceServers(), relayOnly: !(localTest && !relay), signal: online.signal })
      if (online.signal.aborted) { p.close(); return }
      phone.current = p
      p.onIncoming((call) => {
        haptic('success')
        setRinging(call)
        call.onGone(() => { setRinging((r) => (r === call ? null : r)); setNotice(`${call.from} hung up before you answered.`) })
      })
      lobby.current = joinLobby({ peerId: p.id, name: me.current, topic, since: Date.now() }, setOthers, setLive)
    } catch (e) {
      if (online.signal.aborted) return
      setError('Couldn’t open the waiting room. Check your connection and try again.')
      setStage('setup')
      void e
    }
  }

  /** Leave the waiting room (or stop ringing) straight away, and let go of the microphone. */
  function cancel() {
    haptic('tap')
    abort.current?.abort()
    ringAbort.current?.abort()
    ringing?.decline()
    setRinging(null)
    setCalling(null)
    match.current?.close()
    match.current = null
    chain.current?.stop()
    chain.current = null
    lobby.current?.leave()
    lobby.current = null
    phone.current?.close()
    phone.current = null
    setOthers([])
    setStage('setup')
  }

  async function openMic(): Promise<boolean> {
    try {
      chain.current = await openVoice(voice)
      return true
    } catch {
      setNotice('Bolder needs your microphone for calls. Allow it in your browser settings and try again.')
      return false
    }
  }

  /** Ring someone in the waiting room. */
  async function callThem(w: Waiting) {
    if (!phone.current || calling) return
    haptic('tap')
    setNotice('')
    setCalling(w)
    const ring = new AbortController()
    ringAbort.current = ring
    try {
      const m = await phone.current.call(w.peerId, w.topic, ring.signal)
      if (ring.signal.aborted) { m.close(); return }
      await connect(m, w.topic)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setNotice((e as Error).message || 'Couldn’t reach them. Please try again.')
    } finally {
      setCalling(null)
    }
  }

  function stopRinging() {
    haptic('tap')
    ringAbort.current?.abort()
    setCalling(null)
  }

  async function pickUp() {
    const call = ringing
    if (!call) return
    setRinging(null)
    haptic('tap')
    await connect(call.accept(), CALL_TOPICS.some((c) => c.id === call.topic) ? call.topic : topic)
  }

  function decline() {
    ringing?.decline()
    setRinging(null)
  }

  /** Both people said yes: start the audio and the recording. */
  async function connect(m: Match, callTopic: string) {
    match.current = m
    phone.current?.setBusy(true)
    lobby.current?.setVisible(false)
    setTopic(callTopic)
    setPartner(m.partnerName)
    setStage('connecting')
    m.onMessage(onMessage)
    connectingTo.current = m
    m.onClose(() => {
      if (connectingTo.current === m) { // they left before the audio connected
        connectingTo.current = null
        chain.current?.stop()
        chain.current = null
        setNotice(`${m.partnerName} left before the call connected.`)
        backToLobby()
      } else finish('The call ended.')
    })
    if (!(await openMic()) || !chain.current) { m.send({ t: 'bye' }); m.close(); backToLobby(); return }
    try {
      const remote = await Promise.race([
        m.startAudio(chain.current.outgoing),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('The audio couldn’t connect. Please try again.')), 30_000)),
      ])
      if (connectingTo.current !== m || !chain.current) return
      connectingTo.current = null
      if (audio.current) { audio.current.srcObject = remote; audio.current.play().catch(() => {}) }
      recordingId.current = uid()
      callId.current = m.callId
      recorder.current = startRecording(chain.current.ctx, chain.current.outgoing, remote)
      startedAt.current = Date.now()
      setSeconds(0)
      haptic('success')
      setStage('call')
    } catch (e) {
      if (connectingTo.current !== m) return
      connectingTo.current = null
      m.close()
      chain.current?.stop()
      chain.current = null
      setNotice((e as Error).message)
      backToLobby()
    }
  }

  function backToLobby() {
    match.current = null
    phone.current?.setBusy(false)
    lobby.current?.setVisible(true)
    setStage(phone.current ? 'lobby' : 'setup')
  }

  function onMessage(m: CallMessage) {
    if (m.t === 'connect') setTheirShare(m.share)
    if (m.t === 'decline') setDeclined(true)
    if (m.t === 'bye') finish('Your partner ended the call.')
  }

  async function finish(reason: string) {
    if (!recorder.current && stage !== 'call') { setEnded(reason); return }
    const rec = recorder.current
    recorder.current = null
    chain.current?.stop()
    chain.current = null
    setEnded(reason)
    setStage('after')
    if (rec) {
      const { blob, mime } = await rec.stop()
      if (!blob.size) return
      const r: Recording = { id: recordingId.current, accountId: currentAccountId() ?? '', date: new Date().toISOString(), topic, mime, blob, callId: callId.current }
      // Keep it on the phone until it's safely uploaded; a failed upload is retried at the next start.
      await saveRecording(r).catch(() => {})
      if (await uploadRecording(r).catch(() => false)) await deleteRecording(r.id).catch(() => {})
    }
  }

  function hangUp() {
    haptic('tap')
    match.current?.send({ t: 'bye' })
    finish('You ended the call.')
    // Keep the data link open briefly so a "connect" offer can still be exchanged afterwards.
    setTimeout(() => { if (!offeredRef.current) match.current?.close() }, 120_000)
  }

  function done() {
    logPeerCall({ topic, seconds, before, after, reported })
    match.current?.close()
    history.back()
  }

  function offer() {
    if (!share.trim()) return
    offeredRef.current = true
    setOffered(true)
    match.current?.send({ t: 'connect', share: share.trim().slice(0, 80) })
  }

  const mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

  return (
    <Page title="Practice partner" onBack={stage === 'call' ? hangUp : undefined}>
      <audio ref={audio} autoPlay />

      {!agreed && <Guidelines />}

      {agreed && stage === 'setup' && (
        <>
          <h1>Practise with a real person</h1>
          <p className="muted">A short, anonymous voice call with someone else working on the same thing. You both get prompts, so nobody has to think of what to say.</p>
          <div className="call-facts small">
            <span><Glyph e="🔒" /> Nicknames only. You’ll be <b>{me.current}</b>.</span>
            <span><Glyph e="🛡️" /> Your partner never sees your name, number or location. Only your voice and nickname.</span>
            <span><Glyph e="⏺️" /> Recorded on both phones and kept privately for {KEEP_DAYS} days, unless reported.</span>
          </div>

          <h2 className="section-title">What do you want to practise?</h2>
          <div className="stack-s">
            {CALL_TOPICS.map((c) => (
              <button key={c.id} className="chip" aria-pressed={topic === c.id} onClick={() => setTopic(c.id)}
                style={{ justifyContent: 'flex-start', borderRadius: 14, padding: '12px 14px', textAlign: 'left' }}>
                <span className="icon-tile" aria-hidden><Glyph e={c.icon} /></span>
                <span className="grow">{c.title}<span className="tiny" style={{ display: 'block', fontWeight: 400, opacity: 0.8 }}>{c.summary}</span></span>
              </button>
            ))}
          </div>

          <h2 className="section-title">Your voice</h2>
          <div className="wrap">{VOICE_MODES.map((v) => <Chip key={v.id} selected={voice === v.id} onClick={() => setVoice(v.id)}>{v.label}</Chip>)}</div>
          <p className="tiny faint">The voice changer makes your voice deeper or higher. It disguises you, but someone who knows you well might still recognise you.</p>

          <Card><RatingSlider label="How anxious do you feel about this call?" value={before} onChange={setBefore} low="Calm" high="Extreme" /></Card>

          {needsAccount && (demo
            ? <Card><p className="small"><b>Calls need an account.</b> Exit the demo and create a free account to call a practice partner.</p></Card>
            : <Card className="stack-s">
                <p className="small"><b>Confirm your email to call.</b> Calls are only for confirmed accounts, so they stay anonymous but accountable. It takes a minute in Settings.</p>
                <button className="btn btn-secondary" onClick={() => push({ name: 'settings' })}>Confirm my email</button>
              </Card>)}
          {!needsAccount && relay === null && (
            <Card className="stack-s">
              <p className="small"><b>Calls aren’t switched on yet.</b> They need the private call relay, which hasn’t been set up on this server.</p>
              {import.meta.env.DEV && <Toggle label="Test on this computer without the relay" detail="Developer testing only. IP addresses aren’t hidden in this mode." checked={localTest} onChange={setLocalTest} />}
            </Card>
          )}
          {error && <p className="small" role="alert" style={{ color: 'var(--intense)' }}>{error}</p>}
          <button className="btn btn-primary" onClick={start} disabled={!canCall}>{relay === 'checking' ? 'Checking…' : 'Find a partner'}</button>
        </>
      )}

      {stage === 'lobby' && (
        <div className="stack">
          <div className="stack-s">
            <h1>Waiting room</h1>
            <p className="muted small" role="status">{live
              ? <>You’re online as <b>{me.current}</b>, practising {t.title.toLowerCase()}. Call someone below, or stay here and wait for a call.</>
              : 'Joining the waiting room…'}</p>
          </div>

          {ringing && (
            <Card className="stack-s" role="alertdialog" aria-label="Incoming call">
              <p className="kicker">Incoming call</p>
              <p className="bold" style={{ fontSize: 18 }}>{ringing.from} wants to practise {(callTopicById(ringing.topic)?.title ?? 'together').toLowerCase()} with you</p>
              <div className="row">
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={decline}>Decline</button>
                <button className="btn btn-primary" style={{ flex: 1 }} onClick={pickUp}>Pick up</button>
              </div>
            </Card>
          )}

          {calling && (
            <Card className="stack-s" role="status">
              <div className="call-pulse" aria-hidden><span><Glyph e={callTopicById(calling.topic)?.icon ?? '📞'} /></span></div>
              <p className="bold" style={{ textAlign: 'center' }}>Calling {calling.name}…</p>
              <button className="btn btn-secondary" onClick={stopRinging}>Stop calling</button>
            </Card>
          )}

          {notice && <p className="small" role="alert" style={{ color: 'var(--intense)' }}>{notice}</p>}

          <h2 className="section-title">Online now</h2>
          {live && others.length === 0 && (
            <Card><p className="small muted">Nobody else is here right now. Stay on this screen: people appear here as they arrive, and you’ll see a Pick up button if someone calls you.</p></Card>
          )}
          <div className="stack-s">
            {[...others].sort((a, b) => Number(b.topic === topic) - Number(a.topic === topic)).map((w) => {
              const wt = callTopicById(w.topic)
              return (
                <Card key={w.peerId} className="row">
                  <span className="icon-tile" aria-hidden><Glyph e={wt?.icon ?? '💬'} /></span>
                  <span className="grow">
                    <b>{w.name}</b>
                    <span className="tiny" style={{ display: 'block', opacity: 0.8 }}>{wt?.title ?? 'Practising'}{w.topic === topic ? ' · same as you' : ''}</span>
                  </span>
                  <button className="btn btn-primary btn-compact" style={{ width: 'auto', flex: 'none', padding: '0 22px' }} disabled={!!calling || !!ringing} onClick={() => callThem(w)}>Call</button>
                </Card>
              )
            })}
          </div>

          <button className="btn btn-secondary" onClick={cancel}>Leave the waiting room</button>
        </div>
      )}

      {stage === 'connecting' && (
        <div className="stack" style={{ textAlign: 'center', paddingTop: 40 }}>
          <div className="call-pulse" aria-hidden><span><Glyph e={t.icon} /></span></div>
          <h2>Connecting to {partner}…</h2>
          <p className="muted small" role="status">You don’t have to sound confident. They’re nervous too.</p>
          <button className="btn btn-secondary" onClick={() => { const m = match.current; connectingTo.current = null; m?.send({ t: 'bye' }); m?.close(); chain.current?.stop(); chain.current = null; backToLobby() }}>Cancel</button>
        </div>
      )}

      {stage === 'call' && (
        <div className="stack">
          <div className="call-banner small" role="note"><Glyph e="⏺️" /> Recording on both phones · deleted after {KEEP_DAYS} days unless reported</div>
          <div style={{ textAlign: 'center' }} className="stack-s">
            <div className="call-avatar" aria-hidden>{partner.split(' ').map((w) => w[0]).join('')}</div>
            <h2>{partner}</h2>
            <p className="muted" aria-live="off">{mmss}</p>
          </div>
          <Card className="stack-s">
            <p className="kicker">Try this together · {prompt + 1} of {t.prompts.length}</p>
            <p style={{ fontSize: 18, lineHeight: 1.45 }}>{t.prompts[prompt]}</p>
            <button className="btn btn-ghost" onClick={() => setPrompt((prompt + 1) % t.prompts.length)}>Next prompt</button>
          </Card>
          <div className="wrap" style={{ justifyContent: 'center' }}>
            {VOICE_MODES.map((v) => <Chip key={v.id} selected={voice === v.id} onClick={() => { setVoice(v.id); chain.current?.setMode(v.id) }}>{v.label}</Chip>)}
          </div>
          <div className="row">
            <button className="btn btn-secondary" style={{ flex: 1 }} aria-pressed={muted} onClick={() => { setMuted(!muted); chain.current?.setMuted(!muted) }}>{muted ? 'Unmute' : 'Mute'}</button>
            <button className="btn btn-danger" style={{ flex: 1 }} onClick={hangUp}>End call</button>
          </div>
          <button className="btn btn-ghost" onClick={() => setReportOpen(true)}>Report this person</button>
        </div>
      )}

      {stage === 'after' && (
        <div className="stack">
          <h1>{seconds >= 30 ? 'You did it.' : 'Call ended'}</h1>
          <p className="muted">{ended} {seconds >= 30 ? `You practised for ${mmss}. That counts, however it felt.` : ''}</p>
          <Card><RatingSlider label="How anxious do you feel now?" value={after} onChange={setAfter} low="Calm" high="Extreme" /></Card>

          {!reported && match.current && (
            <Card className="stack-s">
              <p className="bold">Stay in touch with {partner}?</p>
              <p className="small muted">Only if you both want to. Type what you’d like to share (a first name, or a social media handle). It’s only shown to them if they offer too.</p>
              {theirShare !== null && offered ? (
                <p className="small" role="status"><Glyph e="🤝" /> You both agreed. {partner} shared: <b>{theirShare}</b></p>
              ) : offered ? (
                <p className="small" role="status">{declined ? `${partner} chose not to connect, and that’s okay.` : `Offer sent. If ${partner} offers too, you’ll both see each other’s details.`}</p>
              ) : (
                <>
                  <TextField single label="What to share" value={share} onChange={setShare} placeholder="e.g. a first name or @handle" />
                  <div className="row">
                    <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => { match.current?.send({ t: 'decline' }); setOffered(true); setDeclined(false) }}>No thanks</button>
                    <button className="btn btn-primary" style={{ flex: 1 }} disabled={!share.trim()} onClick={offer}>Offer to connect</button>
                  </div>
                </>
              )}
            </Card>
          )}
          <button className="btn btn-primary" onClick={done}>Done</button>
          {!reported && <button className="btn btn-ghost" onClick={() => setReportOpen(true)}>Report this call</button>}
        </div>
      )}

      <ReportSheet open={reportOpen} partner={partner} topic={t.title} topicId={topic} callId={callId.current}
        onClose={() => setReportOpen(false)}
        onReported={() => {
          setReported(true)
          setReportOpen(false)
          if (stage === 'call') { match.current?.send({ t: 'bye' }); finish('You reported and left the call.') }
          match.current?.close()
        }} />
    </Page>
  )
}

function Guidelines() {
  const [adult, setAdult] = useState(false)
  const [rules, setRules] = useState(false)
  const [recording, setRecording] = useState(false)
  return (
    <div className="stack">
      <h1>Before your first call</h1>
      <Card className="stack-s small">
        <p><b>Be kind.</b> The other person is practising too, and is probably nervous.</p>
        <p><b>Stay anonymous.</b> Don’t ask for or share names, schools, workplaces, addresses or social media during the call. After the call you can both choose to connect.</p>
        <p><b>No harassment, hate, sexual content or pressure.</b> Leave any call at any time, and report anything that feels wrong.</p>
        <p><b>This isn’t a crisis line.</b> If you’re in danger or thinking about harming yourself, <button className="link-btn" onClick={() => push({ name: 'safety', crisis: true })}>get urgent help here</button>.</p>
        <p><b>Calls are recorded</b> on both phones, so there’s a record if someone reports a problem. {cloudEnabled
          ? <>Each phone uploads its recording to private storage that no user can open, not even you. They’re deleted after {KEEP_DAYS} days, unless the call is reported, when a moderator reviews them.</>
          : <>Recordings stay on the phone and are deleted after {KEEP_DAYS} days.</>}</p>
      </Card>
      <Toggle label="I am 18 or older" checked={adult} onChange={setAdult} />
      <Toggle label="I’ll follow these guidelines" checked={rules} onChange={setRules} />
      <Toggle label="I agree that calls are recorded on both phones" checked={recording} onChange={setRecording} />
      {adult === false && <p className="tiny faint">Calls with strangers are for adults only. Everything else in Bolder is open to you.</p>}
      <button className="btn btn-primary" disabled={!adult || !rules || !recording} onClick={() => updateSettings({ callsAgreed: new Date().toISOString() })}>Continue</button>
    </div>
  )
}

function ReportSheet({ open, onClose, onReported, partner, topic, topicId, callId }: {
  open: boolean; onClose: () => void; onReported: () => void; partner: string; topic: string; topicId: string; callId: string
}) {
  const [reasons, setReasons] = useState<string[]>([])
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const toServer = !!supabase && !isDemo()

  async function submit() {
    if (busy) return
    setError('')
    if (toServer && supabase) {
      setBusy(true)
      const { error: e } = await supabase.from('reports').insert({
        call_id: callId, partner_nickname: partner.slice(0, 40) || null, topic: topicId, reasons, details: details.trim().slice(0, 2000) || null,
      })
      setBusy(false)
      if (e) { setError('Your report couldn’t be sent. Check your connection and try again.'); return }
      toast('Report sent. Thank you for telling us.')
    } else {
      const body = [
        'Bolder practice call report', '',
        `When: ${new Date().toLocaleString()}`, `Topic: ${topic}`, `Their nickname: ${partner || 'unknown'}`,
        `Reasons: ${reasons.join(', ') || 'not given'}`, '', `What happened: ${details || '(not given)'}`, '',
        `Call reference: ${callId || 'none'}`,
      ].join('\n')
      if (REPORT_EMAIL) window.location.href = `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent('Bolder call report')}&body=${encodeURIComponent(body)}`
    }
    onReported()
  }
  return (
    <Sheet open={open} onClose={onClose} label="Report">
      <h2>Report {partner || 'this call'}</h2>
      <p className="small muted">{toServer
        ? 'Reporting ends the call. The recordings of this call are kept for a moderator to review, and your partner isn’t told who reported them.'
        : 'Reporting ends the call.'}</p>
      <div className="wrap">{REASONS.map((r) => <Chip key={r} selected={reasons.includes(r)} onClick={() => setReasons(reasons.includes(r) ? reasons.filter((x) => x !== r) : [...reasons, r])}>{r}</Chip>)}</div>
      <TextField label="What happened? (optional)" value={details} onChange={setDetails} placeholder="A few words is enough" />
      {!toServer && !REPORT_EMAIL && <p className="tiny faint">Sending reports isn’t set up on this server yet.</p>}
      {reasons.includes('Seemed in danger') && <button className="btn btn-secondary" onClick={() => push({ name: 'safety', crisis: true })}>See emergency numbers</button>}
      {error && <p className="small" role="alert" style={{ color: 'var(--intense)' }}>{error}</p>}
      <button className="btn btn-danger" onClick={submit} disabled={busy}>{busy ? 'Sending…' : `Report${!toServer && REPORT_EMAIL ? ' by email' : ''}`}</button>
    </Sheet>
  )
}

/** Card for the Practice tab. */
export function CallsEntryCard() {
  const calls = useData().peerCalls?.length ?? 0
  return (
    <button className="card card-pressable row" onClick={() => { haptic('tap'); push({ name: 'calls' }) }}>
      <span className="plan-icon" aria-hidden><Glyph e="🎧" /></span>
      <span className="grow">
        <span className="bold" style={{ display: 'block' }}>Practice partner</span>
        <span className="small muted">{calls ? `${calls} call${calls === 1 ? '' : 's'} so far · ` : ''}A short, anonymous call with someone working on the same thing</span>
      </span>
    </button>
  )
}

