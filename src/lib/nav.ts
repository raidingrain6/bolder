// Minimal stack navigation that works with the phone's back button/gesture.
// Tabs are the base layer; detail screens are pushed on top as full-screen overlays.

import { useSyncExternalStore } from 'react'

export type Tab = 'today' | 'practice' | 'calm' | 'coach' | 'learn'

export type Screen =
  | { name: 'lesson'; id: string; fromPlan?: boolean }
  | { name: 'challenge'; ref: string }
  | { name: 'log'; ref: string }
  | { name: 'fear'; id: string }
  | { name: 'fearEdit'; id?: string }
  | { name: 'record'; id: string }
  | { name: 'recordNew' }
  | { name: 'topic'; id: string }
  | { name: 'calm' }
  | { name: 'progress' }
  | { name: 'calls' }
  | { name: 'privacy' }
  | { name: 'calmTool'; id: string }
  | { name: 'settings' }
  | { name: 'safety'; crisis?: boolean }
  | { name: 'science' }
  | { name: 'achievements' }
  | { name: 'programs' }
  | { name: 'programIntro'; id: string }
  | { name: 'saveAccount' }

interface NavState { tab: Tab; stack: Screen[] }

let state: NavState = { tab: 'today', stack: [] }
const listeners = new Set<() => void>()
const set = (next: NavState) => { state = next; listeners.forEach((l) => l()) }

export function useNav(): NavState {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => state)
}

/** Close every overlay screen, back to the current tab. */
export function popAll(): void {
  const n = state.stack.length
  if (n > 0) history.go(-n)
}

export function resetNav(): void {
  set({ tab: 'today', stack: [] })
}

export function setTab(tab: Tab): void {
  set({ tab, stack: [] })
  window.scrollTo({ top: 0 })
}

export function push(screen: Screen): void {
  history.pushState({ depth: state.stack.length + 1 }, '')
  set({ ...state, stack: [...state.stack, screen] })
}

/** Go back one screen (through history, so the system back button stays in sync). */
export function pop(): void {
  if (state.stack.length === 0) return
  history.back()
}

/** Replace the top screen without adding a history entry. */
export function replace(screen: Screen): void {
  set({ ...state, stack: [...state.stack.slice(0, -1), screen] })
}

if (typeof window !== 'undefined') {
  // The history entry tells us how deep the stack should be, so history.go(-2) pops two screens.
  window.addEventListener('popstate', (e) => {
    const depth = typeof e.state?.depth === 'number' ? e.state.depth : 0
    if (depth < state.stack.length) set({ ...state, stack: state.stack.slice(0, depth) })
  })
}
