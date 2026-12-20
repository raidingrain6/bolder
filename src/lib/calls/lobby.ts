// The waiting room: who is online for a practice call, and what they want to practise.
//
// Shared through a Supabase Realtime presence channel. Each person shares only their random nickname,
// their topic and the id of their call line (a PeerJS id), never their account, name or email.

import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../cloud/client'

export interface Waiting {
  /** Their call line (PeerJS id). Also the presence key, so each person appears once. */
  peerId: string
  name: string
  topic: string
  /** When they came online (ms), to list the longest-waiting first. */
  since: number
}

export interface Lobby {
  /** Show or hide yourself in the list (hidden while you're in a call). */
  setVisible(on: boolean): void
  leave(): void
}

const CHANNEL = 'bolder-call-lobby'

/** Join the waiting room. `onChange` gets everyone else who is waiting, and `onStatus` whether the list is live. */
export function joinLobby(me: Waiting, onChange: (others: Waiting[]) => void, onStatus: (live: boolean) => void): Lobby {
  if (!supabase) { onStatus(false); return { setVisible() {}, leave() {} } }
  const client = supabase
  let visible = true
  let joined = false
  const channel: RealtimeChannel = client.channel(CHANNEL, { config: { presence: { key: me.peerId } } })

  channel.on('presence', { event: 'sync' }, () => {
    const seen = new Map<string, Waiting>()
    for (const entries of Object.values(channel.presenceState<Waiting>())) {
      for (const w of entries) {
        if (!w || typeof w.peerId !== 'string' || w.peerId === me.peerId) continue
        seen.set(w.peerId, { peerId: w.peerId, name: String(w.name ?? '').slice(0, 40), topic: String(w.topic ?? ''), since: Number(w.since) || 0 })
      }
    }
    onChange([...seen.values()].sort((a, b) => a.since - b.since))
  })

  channel.subscribe((status) => {
    joined = status === 'SUBSCRIBED'
    onStatus(joined)
    if (joined && visible) void channel.track(me)
  })

  return {
    setVisible(on) {
      visible = on
      if (!joined) return
      void (on ? channel.track(me) : channel.untrack())
    },
    leave() {
      void channel.untrack().catch(() => {})
      void client.removeChannel(channel)
    },
  }
}
