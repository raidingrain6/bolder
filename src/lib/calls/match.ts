// Connecting practice calls.
//
// Who is online, and what they want to practise, is shared through a Supabase Realtime presence
// channel (see lobby.ts). Calling someone goes peer to peer: the small set-up messages travel through
// PeerJS's free public signalling server, and the audio goes through our TURN relay with
// iceTransportPolicy 'relay', so neither phone ever learns the other's IP address. Partners only know
// each other's random nickname.

import Peer, { type DataConnection, type MediaConnection, type PeerOptions } from 'peerjs'
import { authHeader } from '../cloud/client'

/** How long a call rings before giving up. */
const RING_MS = 45_000

export type CallMessage =
  | { t: 'ring'; name: string; topic: string }
  | { t: 'cancel' } // the caller hung up before it was picked up
  | { t: 'welcome'; name: string; callId: string }
  | { t: 'busy' }
  | { t: 'connect'; share: string } // offer to swap contact details after the call
  | { t: 'decline' }
  | { t: 'bye' }

export interface Match {
  partnerName: string
  isHost: boolean
  /** Shared by both phones, so both recordings of a call can be found from one report. */
  callId: string
  /** Starts the audio call. Resolves with the partner's audio. */
  startAudio(outgoing: MediaStream): Promise<MediaStream>
  send(m: CallMessage): void
  onMessage(cb: (m: CallMessage) => void): void
  onClose(cb: () => void): void
  close(): void
}

export interface PhoneOptions {
  name: string
  iceServers: RTCIceServer[]
  /** Only false in local testing on one computer, when no relay is set up. */
  relayOnly: boolean
  signal: AbortSignal
}

const cancelled = () => new DOMException('Cancelled', 'AbortError')

/** Rejects as soon as the search is cancelled, so nothing waits on a slow server after Cancel. */
function abortable<T>(work: Promise<T>, signal: AbortSignal, cleanup?: (v: T) => void): Promise<T> {
  if (signal.aborted) { work.then((v) => cleanup?.(v), () => {}); return Promise.reject(cancelled()) }
  return new Promise((resolve, reject) => {
    const onAbort = () => { work.then((v) => cleanup?.(v), () => {}); reject(cancelled()) }
    signal.addEventListener('abort', onAbort, { once: true })
    work.then((v) => { signal.removeEventListener('abort', onAbort); if (signal.aborted) cleanup?.(v); else resolve(v) },
      (e) => { signal.removeEventListener('abort', onAbort); reject(signal.aborted ? cancelled() : e) })
  })
}

function peerOptions(o: PhoneOptions): PeerOptions {
  return { debug: 0, config: { iceServers: o.iceServers, iceTransportPolicy: o.relayOnly ? 'relay' : 'all' } }
}

function openPeer(o: PhoneOptions): Promise<Peer> {
  return new Promise((resolve, reject) => {
    const p = new Peer(peerOptions(o))
    const fail = (e: unknown) => { p.destroy(); reject(e) }
    p.once('open', () => { p.off('error', fail); resolve(p) })
    p.once('error', fail)
  })
}

/**
 * `early` holds audio calls that arrived before the match was made: the host starts the call over the
 * signalling server, which can beat its "welcome" message coming through the slower relay.
 */
function wrap(peer: Peer, conn: DataConnection, partnerName: string, isHost: boolean, callId: string, early: MediaConnection[] = []): Match {
  const handlers: ((m: CallMessage) => void)[] = []
  const closers: (() => void)[] = []
  let media: MediaConnection | null = null
  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    media?.close()
    conn.close()
    setTimeout(() => peer.destroy(), 300)
    closers.forEach((c) => c())
  }
  conn.on('data', (d) => handlers.forEach((h) => h(d as CallMessage)))
  conn.on('close', close)
  peer.on('disconnected', () => { if (!closed) peer.reconnect() })
  return {
    partnerName, isHost, callId,
    startAudio: (outgoing) => new Promise((resolve, reject) => {
      const take = (c: MediaConnection) => {
        media = c
        c.on('stream', resolve)
        c.on('error', reject)
        c.on('close', close)
      }
      if (isHost) take(peer.call(conn.peer, outgoing))
      else {
        let answered = false
        const answer = (c: MediaConnection) => {
          if (c.peer !== conn.peer || answered) { c.close(); return }
          answered = true
          c.answer(outgoing)
          take(c)
        }
        early.splice(0).forEach(answer)
        peer.on('call', answer)
      }
    }),
    send: (m) => { if (conn.open) conn.send(m) },
    onMessage: (cb) => { handlers.push(cb) },
    onClose: (cb) => { closers.push(cb) },
    close,
  }
}

const safely = (f: () => void) => { try { f() } catch { /* already closed */ } }

/** Someone calling you. */
export interface Incoming {
  from: string
  topic: string
  /** Pick up: returns the call. */
  accept(): Match
  decline(): void
  /** The caller hung up before you answered. */
  onGone(cb: () => void): void
}

/** Your line while you're in the waiting room. */
export interface Phone {
  id: string
  /** Ring someone in the waiting room. Resolves when they pick up. */
  call(targetId: string, topic: string, signal: AbortSignal): Promise<Match>
  onIncoming(cb: (call: Incoming) => void): void
  /** Answer anyone else who rings "busy" (true while ringing or in a call). */
  setBusy(busy: boolean): void
  close(): void
}

export async function openPhone(o: PhoneOptions): Promise<Phone> {
  const peer = await abortable(openPeer(o), o.signal, (p) => p.destroy())
  let busy = false
  let incoming: ((call: Incoming) => void) | null = null
  // Audio calls that arrive before "welcome" does (the signalling server can be faster than the relay).
  const early: MediaConnection[] = []
  peer.on('call', (c) => { early.push(c) })
  peer.on('error', () => {}) // reported per call below
  peer.on('disconnected', () => { if (!peer.destroyed) safely(() => peer.reconnect()) })

  peer.on('connection', (c) => {
    c.on('data', (d) => {
      const m = d as CallMessage
      if (m.t !== 'ring') return
      if (busy || !incoming) { c.send({ t: 'busy' } satisfies CallMessage); setTimeout(() => safely(() => c.close()), 300); return }
      busy = true
      const gone: (() => void)[] = []
      let answered = false
      c.on('data', (x) => { if ((x as CallMessage).t === 'cancel' && !answered) { busy = false; gone.forEach((g) => g()) } })
      c.on('close', () => { if (!answered) { busy = false; gone.forEach((g) => g()) } })
      incoming({
        from: String(m.name).slice(0, 40),
        topic: String(m.topic).slice(0, 40),
        accept: () => {
          answered = true
          const callId = crypto.randomUUID()
          c.send({ t: 'welcome', name: o.name, callId } satisfies CallMessage)
          return wrap(peer, c, String(m.name).slice(0, 40), true, callId)
        },
        decline: () => {
          answered = true
          busy = false
          c.send({ t: 'decline' } satisfies CallMessage)
          setTimeout(() => safely(() => c.close()), 300)
        },
        onGone: (cb) => { gone.push(cb) },
      })
    })
  })

  return {
    id: peer.id,
    call: (targetId, topic, signal) => new Promise<Match>((resolve, reject) => {
      if (signal.aborted) { reject(cancelled()); return }
      busy = true
      let settled = false
      const c = peer.connect(targetId, { reliable: true })
      const end = (e: Error) => {
        if (settled) return
        settled = true
        busy = false
        window.clearTimeout(timer)
        signal.removeEventListener('abort', onAbort)
        peer.off('error', onPeerError)
        reject(e)
        setTimeout(() => safely(() => c.close()), 300)
      }
      const onAbort = () => { if (c.open) safely(() => c.send({ t: 'cancel' } satisfies CallMessage)); end(cancelled()) }
      const onPeerError = (e: unknown) => {
        if (String((e as Error).message ?? '').endsWith(targetId)) end(new Error('They’ve just left the waiting room.'))
      }
      const timer = window.setTimeout(() => { if (c.open) safely(() => c.send({ t: 'cancel' } satisfies CallMessage)); end(new Error('No answer. They may have stepped away.')) }, RING_MS)
      signal.addEventListener('abort', onAbort)
      peer.on('error', onPeerError)
      c.on('open', () => c.send({ t: 'ring', name: o.name, topic } satisfies CallMessage))
      c.on('data', (d) => {
        const m = d as CallMessage
        if (settled) return
        if (m.t === 'welcome') {
          settled = true
          window.clearTimeout(timer)
          signal.removeEventListener('abort', onAbort)
          peer.off('error', onPeerError)
          resolve(wrap(peer, c, String(m.name).slice(0, 40), false, String(m.callId ?? '').slice(0, 64), early))
        } else if (m.t === 'decline') end(new Error('They said not right now. That’s okay: try someone else, or wait for a call.'))
        else if (m.t === 'busy') end(new Error('They’re in another call right now.'))
      })
      c.on('close', () => end(new Error('They’ve just left the waiting room.')))
    }),
    onIncoming: (cb) => { incoming = cb },
    setBusy: (b) => { busy = b },
    close: () => safely(() => peer.destroy()),
  }
}

/** Relay credentials from our server. Null when the relay isn't set up. */
export async function relayServers(): Promise<RTCIceServer[] | null> {
  try {
    const res = await fetch('/api/turn', { cache: 'no-store', headers: await authHeader() })
    if (!res.ok) return null
    const data = (await res.json()) as { iceServers?: RTCIceServer[] }
    return data.iceServers?.length ? data.iceServers : null
  } catch {
    return null
  }
}

const ADJECTIVES = ['Calm', 'Brave', 'Gentle', 'Steady', 'Quiet', 'Bright', 'Kind', 'Curious', 'Patient', 'Warm']
const ANIMALS = ['Otter', 'Heron', 'Panda', 'Fox', 'Owl', 'Deer', 'Koala', 'Robin', 'Turtle', 'Crane']
export function randomNickname(): string {
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
  return `${pick(ADJECTIVES)} ${pick(ANIMALS)}`
}

