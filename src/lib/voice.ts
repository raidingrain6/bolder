// The Calm voice guide: short recorded clips (public/voice/<tool>/<clip>.mp3), played one at a time.
// The text of every clip is in src/content/voice.json; scripts/make-voice.py turns it into audio.

import { useState } from 'react'
import scripts from '../content/voice.json'

export interface VoiceStep { say: string; pause: number }
export interface VoiceScript { intro?: string; outro?: string; steps?: VoiceStep[]; cues?: Record<string, string> }

export function voiceScript(toolId: string): VoiceScript | undefined {
  return (scripts as unknown as Record<string, VoiceScript>)[toolId]
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const cueClip = (label: string) => `cue-${slug(label)}`

let el: HTMLAudioElement | null = null
let pending: ((ok: boolean) => void) | null = null
let cueTimer = 0
const audio = () => (el ??= new Audio())

/**
 * Phones only let a page start sound from a tap. Call this inside the tap that starts an exercise,
 * so the clips that follow can play on their own.
 */
export function unlockVoice(): void {
  const a = audio()
  if (a.dataset.unlocked) return
  a.muted = true
  a.src = '/voice/box-breathing/cue-hold.mp3'
  // If a real clip has already started on this element (it unmutes it), leave that one playing.
  a.play().then(() => { if (a.muted) { a.pause(); a.muted = false } a.dataset.unlocked = '1' }).catch(() => { a.muted = false })
}

/** Play one clip. Resolves true when it finishes, false if it was stopped or couldn't play. */
export function playClip(toolId: string, clip: string): Promise<boolean> {
  stopVoice()
  const a = audio()
  a.muted = false
  a.src = `/voice/${toolId}/${clip}.mp3`
  return new Promise((resolve) => {
    pending = resolve
    const done = (ok: boolean) => { if (pending === resolve) { pending = null; resolve(ok) } }
    a.onended = () => done(true)
    a.onerror = () => done(false)
    a.play().catch(() => done(false))
  })
}

export function stopVoice(): void {
  window.clearTimeout(cueTimer)
  if (el) { el.onended = null; el.onerror = null; el.pause() }
  const p = pending
  pending = null
  p?.(false)
}

/**
 * Whether the voice guide is on, remembered on this device. Breathing exercises have it on unless you
 * turn it off (the voice only counts the breaths); everything else has it off unless you turn it on.
 */
export function useVoicePref(breathing: boolean): [boolean, (on: boolean) => void] {
  const key = breathing ? 'bolder:voice-breathing' : 'bolder:voice-guided'
  const [on, setOn] = useState(() => {
    const v = localStorage.getItem(key)
    return v === null ? breathing : v === '1'
  })
  return [on, (v: boolean) => { localStorage.setItem(key, v ? '1' : '0'); setOn(v); if (!v) stopVoice() }]
}

/** For breathing cues: if the last cue is just finishing, let it finish instead of cutting it off. */
export function playCue(toolId: string, clip: string): void {
  const a = el
  const left = a && !a.paused && !a.ended && Number.isFinite(a.duration) ? a.duration - a.currentTime : 0
  window.clearTimeout(cueTimer)
  if (left > 0 && left < 0.6) cueTimer = window.setTimeout(() => { void playClip(toolId, clip) }, left * 1000)
  else void playClip(toolId, clip)
}
