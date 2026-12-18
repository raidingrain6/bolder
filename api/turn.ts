// Call relay credentials: a Vercel serverless function (GET /api/turn).
//
// Peer calls are routed through a TURN relay so neither person ever sees the other's IP address.
// The relay is Metered (metered.ca). Its API key stays here on the server; phones only get
// short-lived credentials. Set METERED_APP (the app name in <app>.metered.live) and METERED_API_KEY.

export async function GET(): Promise<Response> {
  const app = process.env.METERED_APP
  const key = process.env.METERED_API_KEY
  if (!app || !key) return json({ error: 'The call relay isn’t set up on this server yet.' }, 503)
  if (!/^[a-z0-9-]+$/i.test(app)) return json({ error: 'METERED_APP should be just the app name.' }, 500)
  try {
    const res = await fetch(`https://${app}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(key)}`)
    if (!res.ok) return json({ error: 'The call relay refused the request.' }, 502)
    const iceServers = (await res.json()) as unknown
    if (!Array.isArray(iceServers)) return json({ error: 'Unexpected answer from the call relay.' }, 502)
    return json({ iceServers }, 200)
  } catch {
    return json({ error: 'Couldn’t reach the call relay.' }, 503)
  }
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}
