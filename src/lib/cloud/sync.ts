// Keeps a signed-in person's app data in their account, so it survives reinstalling or a new phone.
//
// The app stays offline-first: every change is saved on the phone straight away, then copied to the
// account a moment later (or when the connection comes back). When two copies differ, the one changed
// most recently wins. The row is protected by row-level security: only its owner can read it.
//
// Never uploaded: the person's own Anthropic API key (Settings → Advanced). It stays on the device.

import { useSyncExternalStore } from 'react'
import { dataKey } from '../accounts'
import { currentAccountId, onSaved, readStoredData, reloadAccount } from '../store'
import type { AppData } from '../types'
import { supabase } from './client'

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'error'

let status: SyncStatus = 'idle'
let lastError = ''
const listeners = new Set<() => void>()
const setStatus = (s: SyncStatus, err = '') => { status = s; lastError = err; listeners.forEach((l) => l()) }
export const syncStatus = () => status
export const syncError = () => lastError
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => status)
}

/** What gets uploaded: everything except secrets that should never leave the phone. */
export function forUpload(d: AppData): AppData {
  return { ...d, settings: { ...d.settings, ownApiKey: '' } }
}

/** Merge a downloaded copy with the one on this phone. Newest wins; device-only secrets are kept. */
export function chooseNewer(local: AppData | null, remote: AppData | null): { data: AppData | null; from: 'local' | 'remote' | 'none' } {
  if (!remote) return { data: local, from: local ? 'local' : 'none' }
  if (!local) return { data: remote, from: 'remote' }
  const l = local.updatedAt ?? ''
  const r = remote.updatedAt ?? ''
  if (r > l) return { data: { ...remote, settings: { ...remote.settings, ownApiKey: local.settings.ownApiKey } }, from: 'remote' }
  return { data: local, from: 'local' }
}

/**
 * Download the account's data and reconcile it with this phone's copy, before (or right after) the
 * profile opens. Returns false if the server couldn't be reached; the phone's copy is used meanwhile.
 */
export async function pull(userId: string): Promise<boolean> {
  if (!supabase) return false
  const { data: row, error } = await supabase.from('user_data').select('data').eq('user_id', userId).maybeSingle()
  if (error) { setStatus(navigator.onLine ? 'error' : 'offline', error.message); return false }
  const local = readStoredData(userId)
  const { data, from } = chooseNewer(local, (row?.data as AppData | undefined) ?? null)
  if (from === 'remote' && data) {
    localStorage.setItem(dataKey(userId), JSON.stringify(data))
    if (currentAccountId() === userId) reloadAccount()
    setStatus('saved')
  } else if (from === 'local' && data) {
    await push(userId, data)
  }
  return true
}

let timer: ReturnType<typeof setTimeout> | undefined
let pending: { id: string; data: AppData } | null = null

export async function push(userId: string, data: AppData): Promise<boolean> {
  if (!supabase) return false
  setStatus('saving')
  const { error } = await supabase.from('user_data').upsert({ user_id: userId, data: forUpload(data), updated_at: new Date().toISOString() })
  if (error) { setStatus(navigator.onLine ? 'error' : 'offline', error.message); return false }
  setStatus('saved')
  return true
}

/** Upload anything waiting right now (before signing out, for example). */
export async function flush(): Promise<boolean> {
  clearTimeout(timer)
  if (!pending) return status !== 'error' && status !== 'offline'
  const p = pending
  pending = null
  const ok = await push(p.id, p.data)
  if (!ok) pending = p
  return ok
}

/** Start copying saves of signed-in accounts to the server. Call once at start-up. */
export function startSync(isCloudAccount: (id: string) => boolean): () => void {
  const off = onSaved((id, data) => {
    if (!isCloudAccount(id)) return
    pending = { id, data }
    clearTimeout(timer)
    timer = setTimeout(() => { void flush() }, 1500)
  })
  const online = () => { void flush() }
  const hidden = () => { if (document.visibilityState === 'hidden') void flush() }
  window.addEventListener('online', online)
  document.addEventListener('visibilitychange', hidden)
  return () => { off(); window.removeEventListener('online', online); document.removeEventListener('visibilitychange', hidden) }
}
