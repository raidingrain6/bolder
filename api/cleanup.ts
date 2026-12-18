// GET /api/cleanup: deletes call recordings older than 7 days, except from reported calls.
// Runs once a day as a Vercel cron job (see vercel.json). Vercel sends "Authorization: Bearer
// <CRON_SECRET>" when the CRON_SECRET env var is set; anything else is refused.

import { BUCKET, accountsConfigured, admin, json } from './_lib/supabase.js'

const KEEP_DAYS = 7

export async function GET(req: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return json({ error: 'Not allowed.' }, 401)
  if (!accountsConfigured()) return json({ error: 'Accounts aren’t set up on this server.' }, 503)
  const db = admin()
  const cutoff = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString()
  let removed = 0

  // Work in batches so a big backlog can't time the function out in one go.
  for (let round = 0; round < 10; round++) {
    const { data: old, error } = await db.from('call_recordings').select('id, call_id, path').lt('created_at', cutoff).order('created_at').limit(500)
    if (error) return json({ error: error.message, removed }, 500)
    if (!old?.length) break
    const callIds = [...new Set(old.map((r) => r.call_id))]
    const { data: reported, error: repErr } = await db.from('reports').select('call_id').in('call_id', callIds)
    if (repErr) return json({ error: repErr.message, removed }, 500)
    const keep = new Set((reported ?? []).map((r) => r.call_id))
    const remove = old.filter((r) => !keep.has(r.call_id))
    if (!remove.length) break
    const { error: stErr } = await db.storage.from(BUCKET).remove(remove.map((r) => r.path))
    if (stErr) return json({ error: stErr.message, removed }, 500)
    await db.from('call_recordings').delete().in('id', remove.map((r) => r.id))
    removed += remove.length
    if (old.length < 500) break
  }
  return json({ ok: true, removed }, 200)
}
