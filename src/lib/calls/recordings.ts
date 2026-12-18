// Call recordings. They exist so that, if someone reports a call, there's a record of what happened.
//
// Each recording is saved on the phone first (IndexedDB), then, for signed-in accounts, uploaded to the
// private call-recordings bucket and removed from the phone. Users can upload but never read that bucket.
// The server deletes recordings after 7 days unless the call was reported (api/cleanup.ts). Anything
// that couldn't be uploaded is retried at the next start and dropped from the phone after 7 days.

import { supabase } from '../cloud/client'

export const KEEP_DAYS = 7
const DB = 'bolder-calls'
const STORE = 'recordings'

export interface Recording { id: string; accountId: string; date: string; topic: string; mime: string; blob: Blob; callId?: string }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const r = fn(db.transaction(STORE, mode).objectStore(STORE))
    r.onsuccess = () => { resolve(r.result); db.close() }
    r.onerror = () => { reject(r.error); db.close() }
  })
}

export const saveRecording = (r: Recording) => tx('readwrite', (s) => s.put(r))
export const deleteRecording = (id: string) => tx('readwrite', (s) => s.delete(id))
export const allRecordings = () => tx<Recording[]>('readonly', (s) => s.getAll() as IDBRequest<Recording[]>)

/** Delete recordings older than 7 days. Runs at start-up. */
export async function purgeOldRecordings(now = Date.now()): Promise<number> {
  if (typeof indexedDB === 'undefined') return 0
  const cutoff = now - KEEP_DAYS * 86_400_000
  const old = (await allRecordings()).filter((r) => new Date(r.date).getTime() < cutoff)
  await Promise.all(old.map((r) => deleteRecording(r.id)))
  return old.length
}

/** Upload one recording to the account's private folder. True when it's safely on the server. */
export async function uploadRecording(r: Recording): Promise<boolean> {
  if (!supabase || !r.callId) return false
  const { data } = await supabase.auth.getSession()
  const userId = data.session?.user.id
  if (!userId || userId !== r.accountId) return false
  const type = r.mime.split(';')[0] || 'audio/webm'
  const ext = type === 'audio/mp4' ? 'm4a' : type === 'audio/ogg' ? 'ogg' : 'webm'
  const path = `${userId}/${r.callId}-${r.id}.${ext}`
  const up = await supabase.storage.from('call-recordings').upload(path, r.blob, { contentType: type, upsert: false })
  // "Already exists" means an earlier try got the file up but not the row; carry on and add the row.
  if (up.error && !/exists|duplicate/i.test(up.error.message)) return false
  const row = await supabase.from('call_recordings').insert({ call_id: r.callId, user_id: userId, path, topic: r.topic })
  if (row.error && !/duplicate/i.test(row.error.message)) return false
  return true
}

/** At start-up: upload recordings still waiting on this phone, then drop any older than 7 days. */
export async function syncRecordings(now = Date.now()): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  for (const r of await allRecordings()) {
    if (r.callId && (await uploadRecording(r).catch(() => false))) await deleteRecording(r.id)
  }
  await purgeOldRecordings(now)
}

/** Mixes both sides of the call into one audio file. */
export function startRecording(ctx: AudioContext, local: MediaStream, remote: MediaStream): { stop(): Promise<{ blob: Blob; mime: string }> } {
  const dest = ctx.createMediaStreamDestination()
  ctx.createMediaStreamSource(local).connect(dest)
  ctx.createMediaStreamSource(remote).connect(dest)
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) ?? ''
  const rec = new MediaRecorder(dest.stream, mime ? { mimeType: mime } : undefined)
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
  rec.start(5000)
  return {
    stop: () => new Promise((resolve) => {
      rec.onstop = () => resolve({ blob: new Blob(chunks, { type: rec.mimeType }), mime: rec.mimeType })
      if (rec.state !== 'inactive') rec.stop(); else resolve({ blob: new Blob(chunks, { type: rec.mimeType }), mime: rec.mimeType })
    }),
  }
}
