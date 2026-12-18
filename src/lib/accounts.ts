// Profiles ("accounts") on this device. Each profile's data lives under its own storage key, so a
// shared family phone can hold more than one person, and the demo never mixes with real data.
//
// The optional PIN is a privacy lock: it stops someone casually opening your journal. It is not
// encryption. The PIN is never stored, only a salted PBKDF2 hash of it.

export interface Account {
  id: string
  name: string
  createdAt: string
  demo?: boolean
  /** Backed by a signed-in Bolder account (id = the account's user id). */
  cloud?: boolean
  email?: string
  pin?: { salt: string; hash: string; iterations: number }
}

interface AccountIndex { accounts: Account[]; lastActive?: string }

const INDEX_KEY = 'bolder:accounts'
const SESSION_KEY = 'bolder:session'
export const dataKey = (id: string) => `bolder:data:${id}`

export function readIndex(): AccountIndex {
  try {
    const raw = localStorage.getItem(INDEX_KEY)
    return raw ? (JSON.parse(raw) as AccountIndex) : { accounts: [] }
  } catch {
    return { accounts: [] }
  }
}

function writeIndex(index: AccountIndex): void {
  localStorage.setItem(INDEX_KEY, JSON.stringify(index))
}

export function listAccounts(): Account[] {
  return readIndex().accounts.filter((a) => !a.demo && !a.cloud)
}

export function getAccount(id: string): Account | undefined {
  return readIndex().accounts.find((a) => a.id === id)
}

export function createAccount(name: string, opts: { demo?: boolean; id?: string; cloud?: boolean; email?: string } = {}): Account {
  const index = readIndex()
  const account: Account = { id: opts.id ?? crypto.randomUUID(), name: name.trim() || 'Me', createdAt: new Date().toISOString(), demo: opts.demo, cloud: opts.cloud, email: opts.email }
  index.accounts = [...index.accounts.filter((a) => a.id !== account.id), account]
  writeIndex(index)
  return account
}

export function renameAccount(id: string, name: string): void {
  const index = readIndex()
  const a = index.accounts.find((x) => x.id === id)
  if (a && name.trim()) { a.name = name.trim(); writeIndex(index) }
}

export function removeAccount(id: string): void {
  const index = readIndex()
  index.accounts = index.accounts.filter((a) => a.id !== id)
  if (index.lastActive === id) delete index.lastActive
  writeIndex(index)
  localStorage.removeItem(dataKey(id))
  for (const k of Object.keys(localStorage)) if (k.endsWith(`:${id}`)) localStorage.removeItem(k)
}

// ---------------------------------------------------------------------------
// Session: which profile is open in this tab. Survives a reload, not a fresh app launch.
// ---------------------------------------------------------------------------

export function sessionAccountId(): string | null {
  const id = sessionStorage.getItem(SESSION_KEY)
  return id && getAccount(id) ? id : null
}

export function setSession(id: string | null): void {
  if (id) {
    sessionStorage.setItem(SESSION_KEY, id)
    const index = readIndex()
    if (!getAccount(id)?.demo) { index.lastActive = id; writeIndex(index) }
  } else {
    sessionStorage.removeItem(SESSION_KEY)
  }
}

/** A profile without a PIN reopens straight away on the next launch. */
export function autoOpenAccountId(): string | null {
  const current = sessionAccountId()
  if (current) return current
  const { lastActive } = readIndex()
  const a = lastActive ? getAccount(lastActive) : undefined
  // Signed-in accounts are reopened by the sign-in check instead, once the session is confirmed.
  return a && !a.pin && !a.demo && !a.cloud ? a.id : null
}

// ---------------------------------------------------------------------------
// PIN (privacy lock)
// ---------------------------------------------------------------------------

export const pinSupported = () => typeof crypto !== 'undefined' && !!crypto.subtle

const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const fromHex = (hex: string) => new Uint8Array(hex.match(/../g)!.map((h) => parseInt(h, 16)))

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256)
  return toHex(bits)
}

export async function setPin(id: string, pin: string | null): Promise<void> {
  const index = readIndex()
  const a = index.accounts.find((x) => x.id === id)
  if (!a) return
  if (pin === null) {
    delete a.pin
  } else {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const iterations = 150_000
    a.pin = { salt: toHex(salt.buffer), hash: await derive(pin, salt, iterations), iterations }
  }
  writeIndex(index)
}

export async function checkPin(id: string, pin: string): Promise<boolean> {
  const a = getAccount(id)
  if (!a?.pin) return true
  const hash = await derive(pin, fromHex(a.pin.salt), a.pin.iterations)
  // Constant-time-ish comparison; the threat here is a person with the phone, not a timing attack.
  let diff = 0
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ a.pin.hash.charCodeAt(i)
  return diff === 0 && hash.length === a.pin.hash.length
}

// Gentle brute-force brake: after 5 wrong tries, wait 30 seconds (per profile, per tab).
const failures = new Map<string, { count: number; until: number }>()
export function lockoutSeconds(id: string): number {
  const f = failures.get(id)
  return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0
}
export function recordPinResult(id: string, ok: boolean): void {
  if (ok) { failures.delete(id); return }
  const f = failures.get(id) ?? { count: 0, until: 0 }
  f.count++
  if (f.count >= 5) { f.until = Date.now() + 30_000; f.count = 0 }
  failures.set(id, f)
}

// ---------------------------------------------------------------------------
// One-time migration from the single-user version (key "bolder:v1").
// ---------------------------------------------------------------------------

export function migrateLegacy(): void {
  const legacy = localStorage.getItem('bolder:v1')
  if (!legacy || readIndex().accounts.length > 0) return
  try {
    const parsed = JSON.parse(legacy) as { profile?: { name?: string } }
    const account = createAccount(parsed.profile?.name || 'Me')
    localStorage.setItem(dataKey(account.id), legacy)
    const index = readIndex()
    index.lastActive = account.id
    writeIndex(index)
  } finally {
    localStorage.removeItem('bolder:v1')
  }
}
