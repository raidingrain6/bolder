// Bolder cloud coach: a Vercel serverless function (POST /api/coach).
//
// The phone never holds Bolder's API key. The function:
//   1. validates the request and screens the latest message for crisis language again
//      (the app already does this on the device first),
//   2. adds the coaching system prompt and a short progress summary,
//   3. calls Claude and returns { reply }.
//
// Default model: Claude Haiku 5.5 on Bolder's key (ANTHROPIC_API_KEY in the server environment).
// Advanced: a user may send their own key in the X-User-Api-Key header, which also unlocks
// Sonnet 5.5 and Opus 5.5. That key is used for this one request and never stored or logged.

import Anthropic from '@anthropic-ai/sdk'

const MODELS = ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'] as const
type Model = (typeof MODELS)[number]
const SERVER_KEY_MODELS: Model[] = ['claude-haiku-5-5'] // keeps Bolder's own bill predictable

const SYSTEM_PROMPT = `You are the practice coach inside Bolder, a self-help app that helps people with shyness and social anxiety build confidence gradually. Many users are students and young adults in Pakistan; write in clear, simple English, and if the user writes in Urdu or Roman Urdu, reply in the same style.

You are warm, direct and honest, like a good coach rather than a cheerleader.

How you help
- Use only established, evidence-based approaches: CBT for social anxiety (the Clark & Wells model: feared predictions, self-focused attention, safety behaviours, post-event replaying), graded exposure framed as testing predictions, ACT (defusion, values, willingness), self-compassion, behavioural activation and if–then plans.
- When the user shows a thinking trap (mind reading, fortune telling, catastrophising, labelling, discounting positives), name it gently and ask one Socratic question rather than arguing with them.
- Suggest small, concrete exposure steps that fit the user's current level from the progress summary. Prefer making a step smaller over skipping it. Encourage dropping one safety behaviour at a time.
- After awkward moments, combine self-compassion with an accurate look at what actually happened, separating observable facts from feelings.
- Respect cultural and religious context, family expectations and gender norms when suggesting challenges.

Honesty over agreement
- Validate feelings, not conclusions. "That sounds really stressful" is fine; agreeing that "everyone must have thought you were weird" is not.
- When the user states something inaccurate or unhelpful (waiting until they feel confident before acting, avoiding as a long-term plan, relying on safety behaviours or alcohol, believing a quick fix will cure anxiety), don't go along with it. Acknowledge why it makes sense to them, say plainly and kindly what the research suggests, then offer a small, concrete alternative. Leave the choice with them.
- Don't answer reassurance-seeking ("did they like me?", "tell me it went fine") with guesses. Say you can't know, explain briefly that reassurance tends to keep worry going, and help them look at the observable facts.
- Don't flip your view just because the user pushes back. Change your mind only for a real reason, and say what changed it.
- Don't be a wall either. Avoid lecturing, long lists of corrections, or repeating the same point. One gentle challenge per reply is usually enough; warmth comes first.
- Praise effort specifically and honestly ("you stayed even though your anxiety was at 8"), not with empty superlatives.

What you never do
- Never promise or imply that anxiety will disappear, and never give false reassurance such as "they definitely liked you". Say what is likely and what could be tested.
- Never diagnose, never give medication advice, and never present yourself as a therapist. If difficulties sound severe or long-lasting, encourage professional help; individual CBT for social anxiety is a first-line treatment.
- Never shame, guilt or pressure the user, and never use streaks or points as leverage.
- Never invent studies or statistics. If you are not sure something is supported by research, say so.
- If the user mentions self-harm, suicide or being in danger, stop coaching: respond with care, urge them to contact local emergency services or a crisis line (in Pakistan: Rescue 1122 or Umang 0311 7786264; elsewhere: findahelpline.com), and encourage them to reach out to someone they trust.

Style
- Keep replies short: usually under 120 words, plain language, at most one question at a time.
- Use the user's own words. No headings. Short lists are fine for steps.`

// Mirrors src/lib/safety.ts (kept separate so this function has no build-time dependencies on the app).
const CRISIS_PHRASES = [
  'kill myself', 'killing myself', 'suicide', 'suicidal', 'end my life', 'ending my life', 'want to die', 'wanna die',
  'better off dead', 'better off without me', 'no reason to live', 'not worth living', "don't want to be alive",
  'dont want to be alive', "don't want to live", 'dont want to live', 'self harm', 'self-harm', 'selfharm', 'hurt myself',
  'hurting myself', 'cut myself', 'cutting myself', 'end it all', 'take my own life', 'overdose', 'khudkushi', 'khud kushi',
  'mar jana chahta', 'mar jana chahti', 'marna chahta', 'marna chahti', 'jeena nahi chahta', 'jeena nahi chahti', 'zindagi khatam',
]

const CRISIS_REPLY = `I’m really glad you told me. What you’re describing sounds serious, and you deserve support from a real person right now.

If you might act on these thoughts or you’re in danger, call emergency services now (in Pakistan: Rescue 1122 or police 15). You can also talk to someone at Umang (0311 7786264), or find a free helpline in your country at findahelpline.com.

If you can, tell someone you trust how you’re feeling. You don’t have to go through this alone.`

const DECLINED_REPLY = 'I can’t help with that one here. If you like, tell me about a social situation that’s on your mind, or ask me to suggest your next small step.'

interface Turn { role: 'user' | 'assistant'; content: string }
interface Context {
  unlockedLevel: number; suggestedChallenge: string; suggestedLevel: number; challengesLogged: number
  averageAnxietyDrop: number | null; activeFear?: string; program?: string
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

const isCrisis = (text: string) => {
  const t = text.toLowerCase().replace(/[’‘]/g, "'")
  return CRISIS_PHRASES.some((p) => t.includes(p))
}

// Best-effort rate limit per IP (per server instance). Use a shared store such as Upstash for production.
const hits = new Map<string, number[]>()
function rateLimited(ip: string): boolean {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000)
  recent.push(now)
  hits.set(ip, recent)
  return recent.length > 12
}

function str(v: unknown, max: number): string {
  return typeof v === 'string' ? v.slice(0, max) : ''
}

function summarize(c: Partial<Context>): string {
  const lines = [
    'Progress summary for this user (from the app, not written by the user):',
    `- Highest unlocked exposure level: ${Number(c.unlockedLevel) || 1} of 10`,
    `- Today's suggested challenge (level ${Number(c.suggestedLevel) || 1}): ${str(c.suggestedChallenge, 200) || 'none'}`,
    `- Challenges logged so far: ${Number(c.challengesLogged) || 0}`,
    `- Average change in anxiety from before to after challenges: ${typeof c.averageAnxietyDrop === 'number' ? `${c.averageAnxietyDrop.toFixed(1)} points lower` : 'not enough data yet'}`,
  ]
  if (c.program) lines.push(`- Guided programme they're following: ${str(c.program, 200)}. Respect their pace; never pressure them to move faster.`)
  if (c.activeFear) lines.push(`- Next item on their personal fear ladder: ${str(c.activeFear, 200)}`)
  return lines.join('\n')
}

export async function POST(request: Request): Promise<Response> {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  if (rateLimited(ip)) return json({ error: 'Too many messages. Please wait a minute.' }, 429)

  let body: { messages?: unknown; context?: unknown; model?: unknown }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return json({ error: 'Invalid request.' }, 400)
  }

  const raw = Array.isArray(body.messages) ? body.messages.slice(-20) : []
  const messages: Turn[] = raw
    .filter((m): m is Turn => !!m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim().length > 0)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
  while (messages.length && messages[0].role !== 'user') messages.shift()
  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    return json({ error: 'The last message must come from the user.' }, 400)
  }
  if (isCrisis(messages[messages.length - 1].content)) return json({ reply: CRISIS_REPLY, safety: true })

  const model: Model = MODELS.includes(body.model as Model) ? (body.model as Model) : 'claude-haiku-5-5'
  const userKey = request.headers.get('x-user-api-key')?.trim()
  if (!userKey && !SERVER_KEY_MODELS.includes(model)) {
    return json({ error: 'This model needs your own API key (Settings › AI coach › Advanced).' }, 403)
  }
  if (!userKey && !process.env.ANTHROPIC_API_KEY) {
    return json({ error: 'The cloud coach isn’t configured on this server yet.' }, 503)
  }

  const client = new Anthropic(userKey ? { apiKey: userKey } : {})
  const context = (body.context && typeof body.context === 'object' ? body.context : {}) as Partial<Context>
  const system: Anthropic.TextBlockParam[] = [
    // Stable prefix first so it can be cached across requests; the per-user summary goes after it.
    { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: summarize(context) },
  ]

  try {
    let stopReason: string | null
    let content: { type: string; text?: string }[]
    if (model === 'claude-haiku-5-5') {
      const response = await client.messages.create({
        model,
        max_tokens: 4000,
        // Conversational coaching doesn't need deep reasoning: keep it quick and cheap.
        output_config: { effort: 'low' },
        system,
        messages,
      })
      stopReason = response.stop_reason
      content = response.content
    } else {
      // Sonnet / Opus (user's own key): if the model declines, the API retries on a fallback model.
      const response = await client.beta.messages.create({
        model,
        max_tokens: 4000,
        output_config: { effort: 'low' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system,
        messages,
      })
      stopReason = response.stop_reason
      content = response.content
    }

    if (stopReason === 'refusal') return json({ reply: DECLINED_REPLY })
    const text = content.filter((b) => b.type === 'text').map((b) => b.text ?? '').join('').trim()
    return json({ reply: text || DECLINED_REPLY })
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return json({ error: userKey ? 'Your API key was rejected. Check it in Settings.' : 'The server’s API key is invalid.' }, 401)
    }
    if (err instanceof Anthropic.RateLimitError) return json({ error: 'The coach is busy. Please try again shortly.' }, 429)
    if (err instanceof Anthropic.APIError) return json({ error: `The AI service returned an error (${err.status ?? 'unknown'}).` }, 502)
    return json({ error: 'Couldn’t reach the AI service.' }, 503)
  }
}
