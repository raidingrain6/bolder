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
/** How long to wait for a room that exists to answer. Connecting through the relay can take a while on a phone. */
const KNOCK_TIMEOUT_MS = 15000
/** While waiting in a room, how often to look for someone waiting in a lower room. */
const RECHECK_MS = 6000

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

/**
 * Knock on rooms of this topic (all of them, or only those below `below`). Resolves with a match, or null
 * if nobody is waiting. Empty rooms answer "peer-unavailable" at once; rooms with someone in them get the
 * full timeout, because setting up a connection through the relay can take several seconds.
 */
async function knock(o: FindOptions, below = ROOMS): Promise<Match | null> {
  if (below <= 0) return null
  const peer = await abortable(openPeer(undefined, o), o.signal, (p) => p.destroy())
  // Keep any audio call that arrives before the match is made (see wrap).
  const early: MediaConnection[] = []
  const keep = (c: MediaConnection) => { early.push(c) }
  peer.on('call', keep)
  return new Promise((resolve) => {
    let done = false
    const conns: DataConnection[] = []
    const pending = new Set<string>()
    let timer = 0
    const safely = (f: () => void) => { try { f() } catch { /* already closed by the server */ } }
    const finish = (m: Match | null) => {
      if (done) return
      done = true
      window.clearTimeout(timer)
      o.signal.removeEventListener('abort', onAbort)
      resolve(m) // first: tidying up below must never keep the search waiting
      conns.forEach((c) => safely(() => c.close()))
      if (!m) safely(() => peer.destroy())
    }
    const onAbort = () => finish(null)
    const gone = (id: string) => { pending.delete(id); if (!pending.size) finish(null) }
    // An empty room reports "Could not connect to peer <id>"; that's expected.
    peer.on('error', (e) => {
      const id = /peer (\S+)$/.exec(String((e as Error).message ?? ''))?.[1]
      if (id && pending.has(id)) gone(id)
    })
    for (let n = 0; n < below; n++) {
      const id = room(o.topic, n)
      pending.add(id)
      const c = peer.connect(id, { reliable: true })
      conns.push(c)
      c.on('open', () => c.send({ t: 'knock', name: o.name } satisfies CallMessage))
      c.on('data', (d) => {
        const m = d as CallMessage
        if (m.t === 'welcome' && !done) {
          done = true
          window.clearTimeout(timer)
          o.signal.removeEventListener('abort', onAbort)
          peer.off('call', keep)
          resolve(wrap(peer, c, m.name, false, String(m.callId ?? '').slice(0, 64), early))
          conns.forEach((x) => { if (x !== c) safely(() => x.close()) })
        } else if (m.t === 'busy') { safely(() => c.close()); gone(id) }
      })
      c.on('error', () => gone(id))
    }
    timer = window.setTimeout(() => finish(null), KNOCK_TIMEOUT_MS)
    o.signal.addEventListener('abort', onAbort)
  })
}

/**
 * Take the first free room and wait for someone to knock. While waiting, keep checking the rooms below
 * ours: if two people both ended up waiting (each missed the other), the one in the higher room joins the
 * lower one. Only higher rooms look downwards, so two waiting people never knock on each other at once.
 */
async function host(o: FindOptions): Promise<Match> {
  let peer: Peer | null = null
  let mine = -1
  for (let n = 0; n < ROOMS && !peer; n++) {
    if (o.signal.aborted) throw cancelled()
    try { peer = await abortable(openPeer(room(o.topic, n), o), o.signal, (p) => p.destroy()); mine = n } catch (e) {
      if ((e as { type?: string }).type !== 'unavailable-id') throw e
    }
  }
  if (!peer) throw new Error('Lots of people are practising this topic right now. Please try again in a minute.')
  const p = peer
  return new Promise((resolve, reject) => {
    let matched = false
    let recheck = 0
    const stop = () => { window.clearTimeout(recheck); o.signal.removeEventListener('abort', onAbort) }
    const onAbort = () => { if (!matched) { stop(); p.destroy(); reject(cancelled()) } }
    o.signal.addEventListener('abort', onAbort)
    if (o.signal.aborted) { onAbort(); return }
    const lookBelow = () => {
      if (matched || o.signal.aborted || mine === 0) return
      knock(o, mine).then((m) => {
        if (!m) { if (!matched) recheck = window.setTimeout(lookBelow, RECHECK_MS); return }
        if (matched) { m.close(); return }
        matched = true
        stop()
        p.destroy()
        resolve(m)
      }, () => { if (!matched && !o.signal.aborted) recheck = window.setTimeout(lookBelow, RECHECK_MS) })
    }
    recheck = window.setTimeout(lookBelow, RECHECK_MS)
    p.on('error', (e) => { if (!matched && (e as { type?: string }).type !== 'peer-unavailable') { stop(); p.destroy(); reject(e) } })
    p.on('connection', (c) => {
      c.on('data', (d) => {
        const m = d as CallMessage
        if (m.t !== 'knock') return
        if (matched) { c.send({ t: 'busy' } satisfies CallMessage); setTimeout(() => c.close(), 200); return }
        matched = true
        stop()
        const callId = crypto.randomUUID()
        c.send({ t: 'welcome', name: o.name, callId } satisfies CallMessage)
        resolve(wrap(p, c, m.name, true, callId))
      })
    })
  })
}

export async function findPartner(o: FindOptions): Promise<Match> {
  // Look once for someone waiting; if nobody is, wait in a room. Two people who start at the same moment
  // both end up waiting, and the one in the higher room then finds the other (see host).
  const found = await knock(o)
  if (found) return found
  if (o.signal.aborted) throw cancelled()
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

