// POST /api/delete-account: permanently deletes the signed-in person's account.
//
// Removes their app data, their call recordings (except ones from a reported call, which are kept
// without the account attached until reviewed) and finally the account itself.

import { BUCKET, accountsConfigured, admin, json, userFrom } from './_lib/supabase.js'

export async function POST(req: Request): Promise<Response> {
  if (!accountsConfigured()) return json({ error: 'Accounts aren’t set up on this server.' }, 503)
  const user = await userFrom(req)
  if (!user) return json({ error: 'Please sign in again, then try once more.' }, 401)
  const db = admin()

  const { data: recs, error: recErr } = await db.from('call_recordings').select('id, call_id, path').eq('user_id', user.id)
  if (recErr) return json({ error: 'Couldn’t delete your account right now. Please try again.' }, 500)
  const callIds = [...new Set((recs ?? []).map((r) => r.call_id))]
  const { data: reported } = callIds.length
    ? await db.from('reports').select('call_id').in('call_id', callIds)
    : { data: [] as { call_id: string }[] }
  const keep = new Set((reported ?? []).map((r) => r.call_id))
  const remove = (recs ?? []).filter((r) => !keep.has(r.call_id))
  if (remove.length) {
    const { error } = await db.storage.from(BUCKET).remove(remove.map((r) => r.path))
    if (error) return json({ error: 'Couldn’t delete your recordings right now. Please try again.' }, 500)
    await db.from('call_recordings').delete().in('id', remove.map((r) => r.id))
  }

  // Deleting the user cascades to user_data and detaches (sets null) recordings and reports.
  const { error } = await db.auth.admin.deleteUser(user.id)
  if (error) return json({ error: 'Couldn’t delete your account right now. Please try again.' }, 500)
  return json({ ok: true }, 200)
}
