// Supabase connection. Accounts, sync, call recordings and reports go through here.
//
// The publishable key is meant to be in the app: it can only do what the row-level-security rules in
// supabase/schema.sql allow (each person reaches only their own data). The secret key never comes
// near the browser; it lives in the server functions under /api.
//
// When the two VITE_SUPABASE_* values aren't set, cloudEnabled is false and Bolder falls back to
// profiles that live only on this device, as before.

import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim()

export const cloudEnabled = !!(url && key)
/** Google sign-in shows only once it's switched on in Supabase (Authentication → Providers → Google). */
export const googleEnabled = cloudEnabled && import.meta.env.VITE_GOOGLE_AUTH === '1'

export const supabase: SupabaseClient | null = cloudEnabled
  ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'bolder:auth' } })
  : null

export async function currentSession(): Promise<Session | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session
}

/** Authorization header for our own /api functions, when signed in. */
export async function authHeader(): Promise<Record<string, string>> {
  const s = await currentSession()
  return s ? { Authorization: `Bearer ${s.access_token}` } : {}
}

/** Turns Supabase's error messages into plain words for people. */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return 'That email and password don’t match an account.'
  if (m.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox for the link.'
  if (m.includes('already registered') || m.includes('already been registered')) return 'There’s already an account with that email. Try signing in.'
  if (m.includes('password should be') || m.includes('weak')) return 'Please choose a longer password (at least 8 characters).'
  if (m.includes('token has expired') || m.includes('otp') || m.includes('invalid token')) return 'That code didn’t work. Check it, or send yourself a new one.'
  if (m.includes('signups not allowed') || m.includes('user not found')) return 'There’s no account with that email yet.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many tries. Please wait a few minutes and try again.'
  if (m.includes('fetch') || m.includes('network')) return 'Couldn’t reach the server. Check your connection and try again.'
  return message
}
