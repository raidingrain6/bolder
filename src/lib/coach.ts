// The coach. Two engines behind one function:
//  • on-device: rule-based, private, offline. It recognises common situations and replies with
//    CBT/ACT-consistent moves (Socratic questions, prediction testing, self-compassion, smaller steps).
//  • cloud (opt-in): Claude via our /api/coach endpoint. Crisis screening always runs first, on device.

import { DISTORTIONS, type CoachModel, type Distortion } from './types'

// ---------------------------------------------------------------------------
// Thinking-trap suggestions (used by the Journal and the coach). Suggestions only:
// the user always decides whether a trap applies.
// ---------------------------------------------------------------------------

const PATTERNS: Record<Distortion, string[]> = {
  mindReading: ['they think', 'they thought', 'he thinks', 'she thinks', 'everyone thinks', 'they must think', 'probably thinks', 'probably thought', 'they could tell', 'judging me', "think i'm", "thinks i'm", 'thought i was', 'they noticed', 'everyone noticed', 'will think', "'ll think", 'gonna think', 'going to think', 'think i am', 'thinks i am', 'think im ', "'ll judge", 'will judge', 'will notice', "'ll notice", 'can tell i'],
  fortuneTelling: ['it will go', "it's going to go", "i'll mess", 'i will mess', "i'm going to embarrass", "they'll laugh", 'they will laugh', "won't like me", 'will reject', 'going to fail', "i'll freeze", "i'll blank", "it'll be awful", 'it will be awful', "i'm going to say something stupid"],
  catastrophizing: ['disaster', 'ruined', 'humiliat', 'the worst', 'never recover', 'end of the world', 'unbearable', "can't handle", 'cant handle', "can't cope", 'terrible'],
  allOrNothing: ['complete failure', 'total failure', 'totally', 'perfect', 'completely', 'nothing went right', 'ruined everything'],
  overgeneralization: ['always', 'never', 'every time', 'everyone', 'no one', 'nobody', 'everybody'],
  labeling: ["i'm such a", "i'm an idiot", "i'm a loser", "i'm stupid", "i'm weird", "i'm boring", "i'm awkward", "i'm pathetic", "i'm a failure", "i'm so awkward", "i'm useless", "i'm a freak", "i'm so weird"],
  shouldStatements: ['i should', "i shouldn't", 'i must', 'i have to be', 'i ought', "i'm supposed to"],
  discountingPositives: ["doesn't count", 'doesnt count', 'just luck', 'just being nice', 'just being polite', 'only because', 'anyone could', "wasn't a big deal"],
  emotionalReasoning: ['i feel stupid', 'i felt stupid', 'i felt like an idiot', 'i feel like an idiot', 'felt so awkward', 'i feel like they', 'i feel like everyone'],
  personalization: ['my fault', 'because of me', 'i made it awkward', 'i ruined', 'it was me'],
}

const normalize = (text: string) => ` ${text.toLowerCase().replace(/[’‘]/g, "'")} `

export function detectDistortions(text: string): Distortion[] {
  const t = normalize(text)
  return (Object.keys(PATTERNS) as Distortion[]).filter((d) => PATTERNS[d].some((p) => t.includes(p)))
}

// ---------------------------------------------------------------------------
// On-device coach
// ---------------------------------------------------------------------------

export interface CoachContext {
  unlockedLevel: number
  suggestedChallenge: string
  suggestedLevel: number
  challengesLogged: number
  averageAnxietyDrop: number | null
  activeFear?: string
  program?: string
}

// Beliefs that sound sensible but keep social anxiety going. The coach doesn't agree with them,
// and doesn't lecture either: it acknowledges the feeling, says what research suggests, and offers a next step.
interface Myth { id: string; triggers: string[]; reply: string }

export const MYTHS: Myth[] = [
  {
    id: 'reassurance',
    triggers: ['did they like me', 'do you think they liked', 'tell me it went', 'tell me they', 'was i weird', 'did i look stupid', 'did i embarrass', 'do you think they hate', 'are they mad at me', 'promise me it'],
    reply: 'I can’t know what they thought, and I don’t want to just say “they definitely liked you”. It might feel good for a minute, but looking for reassurance usually brings the worry straight back, and you’d keep needing more.\n\nWhat I can do is help you look at what actually happened. What did they say or do, and what happened next? Those are the facts we can work with.',
  },
  {
    id: 'waitUntilReady',
    triggers: ['until i feel ready', 'when i feel ready', 'when i feel confident', 'until i feel confident', 'until i’m confident', "until i'm confident", 'until the anxiety goes', 'once i’m less anxious', "once i'm less anxious", 'when i’m less anxious', "when i'm less anxious", 'wait until i'],
    reply: 'That makes sense as a feeling: it would be nice to feel ready first. But research on confidence suggests it usually comes after doing something, not before. Waiting until the anxiety goes away often means waiting a long time, because avoiding things keeps the anxiety strong.\n\nYou don’t have to do the big version. What’s a step small enough that you could do it while still feeling a bit nervous?',
  },
  {
    id: 'avoidance',
    triggers: ["i'll just not go", 'i’ll just not go', 'just skip it', 'i’ll just avoid', "i'll just avoid", 'easier to not go', 'cancel', 'make an excuse', 'pretend i’m sick', "pretend i'm sick", 'stay home instead'],
    reply: 'Cancelling would bring relief right now, and that relief is real. The catch is that avoiding something teaches your brain it was dangerous, so the next time feels harder. That’s the “avoidance trap” in the Learn tab.\n\nIt’s your call, and there’s no penalty either way. Is there a middle option? For example, going for 20 minutes instead of all evening, or bringing a friend.',
  },
  {
    id: 'safetyBehaviour',
    triggers: ['rehearse everything', 'script everything', 'plan every word', 'have a drink first', 'drink to relax', 'need a drink', 'stay on my phone', 'hide on my phone', 'stand at the back', 'keep my head down', 'just keep quiet so'],
    reply: 'That’s a really common way to feel safer. Researchers call these “safety behaviours”. The problem is they can make you more self-focused, and they stop you finding out you’d have been okay without them. Drinking to cope is especially worth watching, because it can quietly become something you depend on.\n\nYou don’t have to drop everything at once. Which one could you try doing a little less of next time, just as an experiment?',
  },
  {
    id: 'quickFix',
    triggers: ['power pose', 'one trick', 'quick fix', 'hack to stop', 'instantly confident', 'fake it till'],
    reply: 'I wish there were a single trick, but I want to be straight with you: the research doesn’t support quick fixes. Power posing, for example, doesn’t reliably change hormones or behaviour. It may help some people feel a little better in the moment.\n\nWhat does work for most people is slower: small, repeated steps where you test what you fear. Want me to suggest one for today?',
  },
]

const findMyth = (t: string) => MYTHS.find((m) => m.triggers.some((w) => t.includes(w)))

export type Intent =
  | { kind: 'myth'; id: string }
  | { kind: 'guarantee' } | { kind: 'trap'; trap: Distortion } | { kind: 'postEvent' } | { kind: 'success' }
  | { kind: 'preEvent' } | { kind: 'lowMotivation' } | { kind: 'wantsChallenge' } | { kind: 'general' }

const PRIORITY: Distortion[] = ['mindReading', 'fortuneTelling', 'catastrophizing', 'labeling', 'discountingPositives',
  'personalization', 'emotionalReasoning', 'allOrNothing', 'shouldStatements']

export function classify(text: string): Intent {
  const t = normalize(text)
  const has = (words: string[]) => words.some((w) => t.includes(w))
  const myth = findMyth(t)
  if (myth) return { kind: 'myth', id: myth.id }
  if (has(['go away', 'cure', 'be normal', 'get rid of', 'guarantee', 'ever stop', 'fixed forever', 'never feel anxious'])) return { kind: 'guarantee' }
  const found = detectDistortions(text)
  const trap = PRIORITY.find((d) => found.includes(d))
  if (trap) return { kind: 'trap', trap }
  if (has(['awkward', 'embarrass', 'cringe', 'replay', 'keep thinking about', 'went badly', 'said something stupid', 'made a fool'])) return { kind: 'postEvent' }
  if (has(['i did it', 'went well', 'managed to', 'i talked', 'i spoke', 'i asked', 'i said hi', 'i went'])) return { kind: 'success' }
  if (has(['nervous', 'anxious about', 'scared', 'terrified', 'worried', 'tomorrow', 'later today', 'about to', 'dreading'])) return { kind: 'preEvent' }
  if (has(['motivat', 'lazy', "can't be bothered", 'cant be bothered', "don't feel like", 'dont feel like', 'skip', 'give up', 'pointless', 'tired'])) return { kind: 'lowMotivation' }
  if (has(['challenge', 'what should i do', 'suggest', 'next step', 'idea', 'practice', 'practise'])) return { kind: 'wantsChallenge' }
  return { kind: 'general' }
}

export const GREETING = 'Hi, I’m your practice coach. I can help you prepare for a challenge, think through something that felt awkward, or pick your next step.\n\nWhat’s on your mind?'

/**
 * Where a guided conversation is up to. Stored on the coach's message, so the next reply
 * can carry on instead of starting over.
 */
export interface CoachFlow {
  id: 'menu' | 'prep' | 'reflect' | 'step' | 'small'
  step: number
  notes: Record<string, string>
}

export interface CoachTurn { text: string; flow?: CoachFlow }

const MENU = 'I can help in three ways:\n1. Prepare for something coming up\n2. Think through something that already happened\n3. Pick your next small step\n\nWhich would help most? You can just type the number.'

export const MENU_CHOICES = ['1. Prepare for something', '2. Think something through', '3. Next small step']

const flow = (id: CoachFlow['id'], step: number, notes: Record<string, string> = {}): CoachFlow => ({ id, step, notes })
const quote = (t: string, max = 90) => { const x = t.trim().replace(/\s+/g, ' '); return x.length > max ? `${x.slice(0, max - 1)}…` : x }

function trapNote(text: string): string {
  const trap = PRIORITY.find((d) => detectDistortions(text).includes(d))
  if (!trap) return ''
  const d = DISTORTIONS[trap]
  return `That sounds like it might be ${d.title.toLowerCase()}: ${d.explanation.toLowerCase()} Worth holding loosely.\n\n`
}

function startPrep(text: string, hasSituation: boolean): CoachTurn {
  if (!hasSituation) return { text: 'Let’s prepare. What’s the situation, and when is it?', flow: flow('prep', 0) }
  return {
    text: 'Feeling nervous beforehand is normal. It tells you this matters to you, not how it will go.\n\nWhat exactly are you afraid will happen? Try to say it as a prediction, like “I’ll go blank and they’ll think I’m stupid.”',
    flow: flow('prep', 1, { situation: text }),
  }
}

function continueFlow(text: string, f: CoachFlow, ctx: CoachContext): CoachTurn | null {
  const t = normalize(text)
  const has = (words: string[]) => words.some((w) => t.includes(w))
  const first = /^\s*(1|one|first)\b/.test(t)
  const second = /^\s*(2|two|second)\b/.test(t)
  const third = /^\s*(3|three|third)\b/.test(t)
  const notes = { ...f.notes }

  switch (f.id) {
    case 'menu':
      if (first || has(['prep', 'prepare', 'get ready', 'coming up', 'upcoming'])) return startPrep(text, false)
      if (second || has(['happened', 'think through', 'think it through', 'reflect', 'went'])) return { text: 'Okay. What happened? Describe it the way a camera would see it: who was there, what was said and done.', flow: flow('reflect', 0) }
      if (third || has(['next', 'step', 'suggest', 'challenge'])) return suggestStep(ctx)
      return null

    case 'prep':
      if (f.step === 0) return startPrep(text, true)
      if (f.step === 1) {
        notes.prediction = text
        return { text: `${trapNote(text)}How likely does it feel that this will happen, from 0 to 100%? There’s no right answer, just your gut feeling.`, flow: flow('prep', 2, notes) }
      }
      if (f.step === 2) {
        const n = text.match(/\d{1,3}/)?.[0]
        notes.likelihood = n ? `${Math.min(100, Number(n))}%` : quote(text, 30)
        const high = n && Number(n) >= 70 ? 'That feels very likely right now, which is how anxiety predicts. That’s exactly why it’s worth testing.\n\n' : ''
        return { text: `${high}What do you usually do to feel safer in situations like this? For example rehearsing every word, avoiding eye contact, staying on your phone, or keeping quiet. Say “nothing” if none.`, flow: flow('prep', 3, notes) }
      }
      {
        const none = /^\s*(nothing|none|no|nope|idk|not sure)\b/.test(t)
        const lines = [
          'Here’s your experiment:',
          '',
          `• Situation: ${quote(notes.situation ?? 'your situation')}`,
          `• Prediction: “${quote(notes.prediction ?? '')}”${notes.likelihood ? ` (${notes.likelihood} likely)` : ''}`,
          `• Try: ${none ? 'going in without extra safety behaviours and noticing what happens' : `doing a little less of “${quote(text, 60)}”, just as a test`}`,
          '',
          'You don’t need to feel calm for it to count. Afterwards, check: did the prediction happen, partly, or not at all? Logging it in Practice lets you compare fear with reality over time.',
          '',
          'Come back and tell me how it went, if you like.',
        ]
        return { text: lines.join('\n') }
      }

    case 'reflect':
      if (f.step === 0) {
        notes.event = text
        return { text: 'Thanks. That sounds uncomfortable. What went through your mind about it? For example, what were you afraid it meant about you, or what they thought?', flow: flow('reflect', 1, notes) }
      }
      if (f.step === 1) {
        notes.thought = text
        return { text: `${trapNote(text)}Let’s check it against the facts. What did the other person actually say or do, during or afterwards? Anything that doesn’t fit the worst version?`, flow: flow('reflect', 2, notes) }
      }
      if (f.step === 2) {
        notes.evidence = text
        return { text: 'If a close friend told you this exact story, what would you say to them?', flow: flow('reflect', 3, notes) }
      }
      return {
        text: `That’s a kinder way to see it, and often a more accurate one. Try saying it to yourself:\n\n“${quote(text, 160)}”\n\nThis isn’t about pretending it went perfectly. It’s about seeing it in proportion. Awkward moments usually matter much less to other people than to us (the “spotlight effect”).\n\nIf you want to keep this, write it up as a thought record in Practice › Journal.`,
      }

    case 'step':
      if (f.step === 0) {
        if (has(['too big', 'too hard', 'too much', 'scary', 'can’t', "can't", 'no way', 'not ready', 'big'])) {
          return { text: `Let’s make it smaller. Some ways to shrink any challenge:\n• do it for less time\n• do it with someone you trust nearby\n• pick a level ${Math.max(1, ctx.suggestedLevel - 1)} challenge from Practice › Ladder\n\nWhich smaller version could you do? And when?`, flow: flow('step', 1) }
        }
        if (has(['too small', 'too easy', 'easy', 'bigger', 'harder'])) {
          return { text: `Good sign. Try a level ${Math.min(10, ctx.suggestedLevel + 1)} challenge from Practice › Ladder, or the next step in your programme.\n\nWhen and where could you try it?`, flow: flow('step', 1) }
        }
        return { text: 'When and where will you do it? Being specific, like “after lunch, at the shop near my house”, makes people much more likely to follow through.', flow: flow('step', 1) }
      }
      return { text: `Got it: ${quote(text, 80)}.\n\nBefore you go, write down what you’re afraid will happen. Afterwards, log what actually happened in Practice. And if it doesn’t happen today, that’s fine too. No penalty, just try again another day.` }

    case 'small':
      return { text: 'That counts. Small steps are how this works. When could you do it?', flow: flow('step', 1) }
  }
}

function suggestStep(ctx: CoachContext): CoachTurn {
  let text = `Here’s a good next step for where you are (level ${ctx.suggestedLevel}):\n\n→ ${ctx.suggestedChallenge}`
  if (ctx.program) text += `\n\nIt fits your programme: ${ctx.program}.`
  else if (ctx.activeFear) text += `\n\nFrom your own fear ladder, the next one is: ${ctx.activeFear}.`
  text += '\n\nDoes that feel doable, too big, or too small?'
  return { text, flow: flow('step', 0) }
}

/** One turn of the on-device coach. `prev` is where the conversation was up to, if anywhere. */
export function coachTurn(text: string, ctx: CoachContext, prev: CoachFlow | undefined, variant: number): CoachTurn {
  const t = normalize(text)
  const pickOne = (options: string[]) => options[Math.abs(variant) % options.length]

  if (prev && /\b(stop|never mind|nevermind|something else|forget it|start over)\b/.test(t)) {
    return { text: `No problem. ${MENU}`, flow: flow('menu', 0) }
  }
  // Mid-conversation, keep going, unless the message is clearly one of the beliefs worth gently questioning.
  const myth = findMyth(t)
  if (prev && !myth) {
    const next = continueFlow(text, prev, ctx)
    if (next) return next
  }

  const intent = classify(text)
  switch (intent.kind) {
    case 'myth':
      return { text: MYTHS.find((m) => m.id === intent.id)!.reply }
    case 'guarantee':
      return { text: 'I want to be honest with you rather than just reassuring: no one can promise anxiety will disappear completely. Some anxiety is a normal part of being human.\n\nWhat research does show is that practising, by testing your predictions and dropping safety behaviours, helps many people feel anxiety less intensely and stop letting it make their decisions.\n\nWhat’s one thing you’d do more of if anxiety had less say?' }
    case 'trap': {
      const d = DISTORTIONS[intent.trap]
      return {
        text: `I noticed something that might be ${d.title.toLowerCase()}: ${d.explanation.toLowerCase()}\n\nIt’s a very common pattern, and noticing it is a skill in itself. Let’s test it:\n\n→ ${d.question}`,
        flow: flow('reflect', 3, { thought: text }),
      }
    }
    case 'postEvent':
      return {
        text: pickOne([
          'That sounds uncomfortable, and it makes sense it’s on your mind. Replaying awkward moments is something almost everyone does, and it usually makes the memory feel worse than the moment was.\n\nWhat went through your mind about it? What were you afraid it meant?',
          'Awkward moments feel huge from the inside. Research on the “spotlight effect” suggests other people notice and remember them far less than we think.\n\nWhat’s the thought that keeps coming back about it?',
        ]),
        flow: flow('reflect', 1, { event: text }),
      }
    case 'success': {
      const drop = ctx.averageAnxietyDrop
      const extra = drop !== null && drop > 0 ? `\n\nAcross your logged challenges, anxiety has been about ${drop.toFixed(1)} points lower afterwards than before. That’s your own evidence.` : ''
      return { text: `That’s worth noticing. You did something your anxiety didn’t want you to do.${extra}\n\nWhat did you learn? Was there a gap between what you predicted and what actually happened? Logging it in Practice helps the learning stick.` }
    }
    case 'preEvent':
      return startPrep(text, text.trim().split(/\s+/).length > 4)
    case 'lowMotivation':
      return {
        text: `Low-energy days happen, and that’s okay. There’s no penalty for resting.\n\nIf you’d like to do something, make it tiny: a smaller version of today’s challenge, or two minutes in Calm. Small steps still count.\n\nToday’s suggestion: ${ctx.suggestedChallenge}. What would the smallest version of that look like?`,
        flow: flow('small', 0),
      }
    case 'wantsChallenge':
      return suggestStep(ctx)
    case 'general':
      if (/\b(prep|prepare|get ready)\b/.test(t)) return startPrep(text, false)
      if (/^\s*(hi|hello|hey|yo|salam|assalam)/.test(t)) return { text: `Hi! ${MENU}`, flow: flow('menu', 0) }
      return { text: pickOne([`Thanks for telling me. ${MENU}`, `I’m listening. ${MENU}`]), flow: flow('menu', 0) }
  }
}

/** Stateless version (one message, no conversation so far). */
export function localReply(text: string, ctx: CoachContext, variant: number): string {
  return coachTurn(text, ctx, undefined, variant).text
}

// ---------------------------------------------------------------------------
// Cloud coach client (opt-in). Talks to our own /api/coach endpoint.
// ---------------------------------------------------------------------------

export interface CloudTurn { role: 'user' | 'assistant'; content: string }

export const MODEL_OPTIONS: { id: CoachModel; name: string; detail: string }[] = [
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', detail: 'Fast and light. The default.' },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', detail: 'More thoughtful. Needs your own API key.' },
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', detail: 'Most capable, slowest. Needs your own API key.' },
]

export async function cloudReply(
  history: CloudTurn[], ctx: CoachContext, model: CoachModel, apiKey: string, signal?: AbortSignal,
): Promise<string> {
  // Keep the last 20 turns and make sure the conversation starts with the user.
  let turns = history.slice(-20)
  while (turns.length && turns[0].role !== 'user') turns = turns.slice(1)
  const res = await fetch('/api/coach', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(apiKey ? { 'X-User-Api-Key': apiKey } : {}) },
    body: JSON.stringify({ messages: turns, context: ctx, model }),
    signal,
  })
  const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string }
  if (!res.ok || !data.reply) throw new Error(data.error ?? `The coach server returned an error (${res.status}).`)
  return data.reply
}
