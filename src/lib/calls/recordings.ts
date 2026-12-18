// Call recordings, kept only on this device (IndexedDB) and deleted after 7 days.
// They exist so that, if someone reports a call, there is a record of what happened.
// Nothing here is uploaded anywhere.

export const KEEP_DAYS = 7
const DB = 'bolder-calls'
const STORE = 'recordings'

export interface Recording { id: string; accountId: string; date: string; topic: string; mime: string; blob: Blob }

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
