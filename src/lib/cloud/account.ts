// Signing up, in and out with email + password, and opening the matching profile on this phone.

import type { Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { createAccount, dataKey, getAccount, removeAccount } from '../accounts'
import { closeAccount, currentAccountId, getData, openAccount, readStoredData, updateProfile } from '../store'
import { authHeader, friendlyAuthError, supabase } from './client'
import { flush, pull, startSync } from './sync'

interface CloudState { ready: boolean; recovery: boolean; email: string | null }
let state: CloudState = { ready: !supabase, recovery: false, email: null }
const listeners = new Set<() => void>()
const set = (s: Partial<CloudState>) => { state = { ...state, ...s }; listeners.forEach((l) => l()) }
export function useCloudState(): CloudState {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => state)
}

const IMPORT_KEY = 'bolder:import-from'
const isCloudAccount = (id: string) => !!getAccount(id)?.cloud
const redirectTo = () => `${window.location.origin}/`

async function openFromSession(session: Session): Promise<void> {
  const user = session.user
  const meta = user.user_metadata ?? {}
  const fromGoogle = user.app_metadata?.provider === 'google'
  // Google gives a full name; Bolder greets people by first name only.
  const name = fromGoogle ? String(meta.full_name ?? meta.name ?? '').trim().split(/\s+/)[0] : String(meta.name ?? '').trim()
  if (!getAccount(user.id)) createAccount(name || 'Me', { id: user.id, cloud: true, email: user.email ?? undefined })
  set({ email: user.email ?? null })

  // Bring in a profile from this phone, if the person chose one while creating their account.
  const importFrom = localStorage.getItem(IMPORT_KEY)
  // The phone-only profile whose data just moved into the account: removed once the account is open.
  let leftover: string | null = null
  if (importFrom && !readStoredData(user.id)) {
    const raw = localStorage.getItem(dataKey(importFrom))
    if (raw) localStorage.setItem(dataKey(user.id), raw)
    localStorage.removeItem(IMPORT_KEY)
    const old = getAccount(importFrom)
    if (raw && old && !old.cloud && !old.demo && importFrom !== user.id) leftover = importFrom
  }

  if (readStoredData(user.id)) {
    // Open straight away from the phone's copy; sync quietly reconciles in the background.
    if (currentAccountId() !== user.id) openAccount(user.id)
    void pull(user.id)
  } else {
    // A new phone: wait for the account's data so the person doesn't land in onboarding again.
    await Promise.race([pull(user.id), new Promise((r) => setTimeout(r, 8000))])
    openAccount(user.id)
  }
  if (leftover) removeAccount(leftover)
  if (name && !getData().profile.name) updateProfile({ name })
}

/** Check for a saved sign-in, then follow sign-in changes. Call once at start-up. */
export function startCloud(): void {
  if (!supabase) return
  startSync(isCloudAccount)
  supabase.auth.onAuthStateChange((event, session) => {
    // Supabase asks us not to await other Supabase calls inside this callback, so defer the work.
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') set({ recovery: true })
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) void openFromSession(session).finally(() => set({ ready: true }))
      else if (event === 'INITIAL_SESSION') set({ ready: true })
      if (event === 'SIGNED_OUT') {
        const id = currentAccountId()
        if (id && isCloudAccount(id)) closeAccount()
        set({ email: null })
      }
    }, 0)
  })
}

export async function signUp(name: string, email: string, password: string, importFrom?: string): Promise<{ error?: string; needsConfirm?: boolean }> {
  if (!supabase) return { error: 'Accounts aren’t set up on this server.' }
  if (importFrom) localStorage.setItem(IMPORT_KEY, importFrom)
  else localStorage.removeItem(IMPORT_KEY)
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirectTo(), data: { name: name.trim() } } })
  if (error) return { error: friendlyAuthError(error.message) }
  // An email that already has an account gets no email and an empty user back, by design.
  if (data.user && !data.session && data.user.identities?.length === 0) {
    localStorage.removeItem(IMPORT_KEY)
    return { error: 'This email already has an account. Sign in with Google, or choose “Email me a code instead” on the sign-in screen.' }
  }
  return { needsConfirm: !data.session }
}

/** Finish a password sign-up with the code from its confirmation email. */
export async function confirmSignUpCode(email: string, code: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Accounts aren’t set up on this server.' }
  const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.replace(/\s/g, ''), type: 'signup' })
  return error ? { error: friendlyAuthError(error.message) } : {}
}

export async function resendSignUpCode(email: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Accounts aren’t set up on this server.' }
  const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: redirectTo() } })
  return error ? { error: friendlyAuthError(error.message) } : {}
}

// ---------------------------------------------------------------------------
// Email codes: an account from just an email. People give their email when they
// start; Bolder sends a code and they confirm it in Settings when they like.
// ---------------------------------------------------------------------------

const PENDING_KEY = 'bolder:pending-email'
export interface PendingEmail { email: string; accountId: string; sentAt?: string }

/** The email this phone-only profile gave at sign-up and hasn't confirmed yet. */
export function pendingEmail(accountId: string | null | undefined): PendingEmail | null {
  try {
    const p = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as PendingEmail | null
    return p && accountId && p.accountId === accountId ? p : null
  } catch {
    return null
  }
}

export function rememberEmail(email: string, accountId: string): void {
  localStorage.setItem(PENDING_KEY, JSON.stringify({ email: email.trim(), accountId }))
}

/** Email a sign-in code. `newAccount: false` only signs in people who already have one. */
export async function sendEmailCode(email: string, opts: { accountId?: string; name?: string; newAccount?: boolean } = {}): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Accounts aren’t set up on this server.' }
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { shouldCreateUser: opts.newAccount ?? true, emailRedirectTo: redirectTo(), data: opts.name?.trim() ? { name: opts.name.trim() } : undefined },
  })
  if (error) return { error: friendlyAuthError(error.message) }
  // The email also has a link: tapped on this phone, it brings this profile's progress along too.
  if (opts.accountId) localStorage.setItem(IMPORT_KEY, opts.accountId)
  if (opts.accountId) localStorage.setItem(PENDING_KEY, JSON.stringify({ email: email.trim(), accountId: opts.accountId, sentAt: new Date().toISOString() }))
  return {}
}

/** Check the code. Signed in, the profile from `importFrom` moves into the account. */
export async function confirmEmailCode(email: string, code: string, importFrom?: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Accounts aren’t set up on this server.' }
  if (importFrom) localStorage.setItem(IMPORT_KEY, importFrom)
  else localStorage.removeItem(IMPORT_KEY)
  const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.replace(/\s/g, ''), type: 'email' })
  if (error) {
    localStorage.removeItem(IMPORT_KEY)
    return { error: friendlyAuthError(error.message) }
  }
  localStorage.removeItem(PENDING_KEY)
  return {}
}

/**
 * Sign in or sign up with Google. The page leaves for Google and comes back signed in.
 * `importFrom` brings a profile already started on this phone into the account.
 */
export async function signInWithGoogle(importFrom?: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Accounts aren’t set up on this server.' }
  if (importFrom) localStorage.setItem(IMPORT_KEY, importFrom)
  else localStorage.removeItem(IMPORT_KEY)
  // Inside the desktop phone frame, Google's page can't open in the frame: the whole window goes there instead.
  const framed = window.top !== window.self
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo(), skipBrowserRedirect: framed } })
  if (!error && framed && data?.url) window.top!.location.href = data.url
  return error ? { error: friendlyAuthError(error.message) } : {}
}

/** Sign in with the ID token from Google's own button (see googleId.ts). */
export async function signInWithGoogleToken(token: string, nonce: string, importFrom?: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Accounts aren’t set up on this server.' }
  if (importFrom) localStorage.setItem(IMPORT_KEY, importFrom)
  else localStorage.removeItem(IMPORT_KEY)
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce })
  if (error) localStorage.removeItem(IMPORT_KEY)
  return error ? { error: friendlyAuthError(error.message) } : {}
}

export async function signIn(email: string, password: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Accounts aren’t set up on this server.' }
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  return error ? { error: friendlyAuthError(error.message) } : {}
}

export async function sendPasswordReset(email: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Accounts aren’t set up on this server.' }
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectTo() })
  return error ? { error: friendlyAuthError(error.message) } : {}
}

export async function setNewPassword(password: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Accounts aren’t set up on this server.' }
  const { error } = await supabase.auth.updateUser({ password })
  if (error) return { error: friendlyAuthError(error.message) }
  set({ recovery: false })
  return {}
}

/** Sign out and remove this account's copy from the phone (it's safe in the account). */
export async function signOut(): Promise<{ unsynced?: boolean }> {
  const synced = await flush()
  if (!synced) return { unsynced: true }
  await forceSignOut()
  return {}
}

export async function forceSignOut(): Promise<void> {
  const id = currentAccountId()
  await supabase?.auth.signOut()
  closeAccount()
  if (id && isCloudAccount(id)) removeAccount(id)
}

/** Permanently delete the account and its data on the server, then on this phone. */
export async function deleteAccount(): Promise<{ error?: string }> {
  const res = await fetch('/api/delete-account', { method: 'POST', headers: await authHeader() }).catch(() => null)
  if (!res?.ok) {
    const body = (await res?.json().catch(() => null)) as { error?: string } | null
    return { error: body?.error ?? 'Couldn’t reach the server. Check your connection and try again.' }
  }
  const id = currentAccountId()
  await supabase?.auth.signOut({ scope: 'local' })
  closeAccount()
  if (id) removeAccount(id)
  return {}
}
