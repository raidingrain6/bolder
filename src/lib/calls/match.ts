// Finding a practice partner and connecting a call.
//
// Signalling (the small messages that set up a call) goes through PeerJS's free public server.
// The audio itself goes through our TURN relay with iceTransportPolicy 'relay', so neither phone
// ever learns the other's IP address. Partners only know each other's random nickname.
//
// Matching without our own server: each topic has a few numbered "rooms" on the signalling server.
// Someone looking for a partner knocks on every room of their topic; if nobody answers, they take
// the first free room and wait for a knock.

import Peer, { type DataConnection, type MediaConnection, type PeerOptions } from 'peerjs'
import { authHeader } from '../cloud/client'

const PREFIX = 'bolder-practice-v1-'
const ROOMS = 6
const KNOCK_TIMEOUT_MS = 4000

export type CallMessage =
  | { t: 'knock'; name: string }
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

export interface FindOptions {
  topic: string
  name: string
  iceServers: RTCIceServer[]
  /** Only false in local testing on one computer, when no relay is set up. */
  relayOnly: boolean
  signal: AbortSignal
}

const room = (topic: string, n: number) => `${PREFIX}${topic}-${n}`
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function peerOptions(o: FindOptions): PeerOptions {
  return { debug: 0, config: { iceServers: o.iceServers, iceTransportPolicy: o.relayOnly ? 'relay' : 'all' } }
}

function openPeer(id: string | undefined, o: FindOptions): Promise<Peer> {
  return new Promise((resolve, reject) => {
    const p = id ? new Peer(id, peerOptions(o)) : new Peer(peerOptions(o))
    const fail = (e: unknown) => { p.destroy(); reject(e) }
    p.once('open', () => { p.off('error', fail); resolve(p) })
    p.once('error', fail)
  })
}

function wrap(peer: Peer, conn: DataConnection, partnerName: string, isHost: boolean, callId: string): Match {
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
      else peer.on('call', (c) => { if (c.peer === conn.peer) { c.answer(outgoing); take(c) } else c.close() })
    }),
    send: (m) => { if (conn.open) conn.send(m) },
    onMessage: (cb) => { handlers.push(cb) },
    onClose: (cb) => { closers.push(cb) },
    close,
  }
}

/** Knock on every room of this topic. Resolves with a match, or null if nobody is waiting. */
async function knock(o: FindOptions): Promise<Match | null> {
  const peer = await openPeer(undefined, o)
  return new Promise((resolve) => {
    let done = false
    const conns: DataConnection[] = []
    const finish = (m: Match | null) => {
      if (done) return
      done = true
      clearTimeout(timer)
      conns.forEach((c) => c.close())
      if (!m) peer.destroy()
      resolve(m)
    }
    peer.on('error', () => {}) // unanswered rooms report "peer-unavailable"; that's expected
    for (let n = 0; n < ROOMS; n++) {
      const c = peer.connect(room(o.topic, n), { reliable: true })
      conns.push(c)
      c.on('open', () => c.send({ t: 'knock', name: o.name } satisfies CallMessage))
      c.on('data', (d) => {
        const m = d as CallMessage
        if (m.t === 'welcome' && !done) {
          conns.forEach((x) => { if (x !== c) x.close() })
          done = true
          clearTimeout(timer)
          resolve(wrap(peer, c, m.name, false, String(m.callId ?? '').slice(0, 64)))
        } else c.close()
      })
    }
    const timer = setTimeout(() => finish(null), KNOCK_TIMEOUT_MS)
    o.signal.addEventListener('abort', () => finish(null))
  })
}

/** Take the first free room and wait for someone to knock. */
async function host(o: FindOptions): Promise<Match> {
  let peer: Peer | null = null
  for (let n = 0; n < ROOMS && !peer; n++) {
    try { peer = await openPeer(room(o.topic, n), o) } catch (e) {
      if ((e as { type?: string }).type !== 'unavailable-id') throw e
    }
  }
  if (!peer) throw new Error('Lots of people are practising this topic right now. Please try again in a minute.')
  const p = peer
  return new Promise((resolve, reject) => {
    let matched = false
    o.signal.addEventListener('abort', () => { if (!matched) { p.destroy(); reject(new DOMException('Cancelled', 'AbortError')) } })
    p.on('error', (e) => { if (!matched && (e as { type?: string }).type !== 'peer-unavailable') { p.destroy(); reject(e) } })
    p.on('connection', (c) => {
      c.on('data', (d) => {
        const m = d as CallMessage
        if (m.t !== 'knock') return
        if (matched) { c.send({ t: 'busy' } satisfies CallMessage); setTimeout(() => c.close(), 200); return }
        matched = true
        const callId = crypto.randomUUID()
        c.send({ t: 'welcome', name: o.name, callId } satisfies CallMessage)
        resolve(wrap(p, c, m.name, true, callId))
      })
    })
  })
}

export async function findPartner(o: FindOptions): Promise<Match> {
  const first = await knock(o)
  if (first) return first
  // A short random pause, then one more look, so two people searching at once still find each other.
  await wait(300 + Math.random() * 1500)
  if (o.signal.aborted) throw new DOMException('Cancelled', 'AbortError')
  const second = await knock(o)
  if (second) return second
  return host(o)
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
