// Server-side Supabase access for the /api functions. Uses the secret key, which bypasses row-level
// security, so it must only ever run here on the server and never be sent to a browser.
//
// Env: SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SECRET_KEY.

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = () => (process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? '').trim()
const secret = () => (process.env.SUPABASE_SECRET_KEY ?? '').trim()

export const accountsConfigured = () => !!(url() && secret())

export function admin(): SupabaseClient {
  return createClient(url(), secret(), { auth: { persistSession: false, autoRefreshToken: false } })
}

/** The signed-in user behind a request's "Authorization: Bearer <token>", or null. */
export async function userFrom(req: Request): Promise<{ id: string } | null> {
  if (!accountsConfigured()) return null
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim()
  if (!token) return null
  const { data, error } = await admin().auth.getUser(token)
  return error || !data.user ? null : { id: data.user.id }
}

export function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}

export const BUCKET = 'call-recordings'
