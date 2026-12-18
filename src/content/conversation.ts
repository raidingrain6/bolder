import type { EvidenceLevel } from '../lib/types'
import { sources, type Citation } from './citations'

export interface ConversationTopic {
  id: string
  title: string
  icon: string
  summary: string
  tips: { text: string; evidence: EvidenceLevel }[]
  examples: string[]
  practice: string
  sources: Citation[]
}

export const TOPICS: ConversationTopic[] = [
  {
    id: 'starting', title: 'Starting conversations', icon: '👋',
    summary: 'Openers don’t need to be clever. They need to be friendly.',
    tips: [
      { text: 'Comment on something you share: the place, the event, the wait.', evidence: 'practical' },
      { text: 'People usually enjoy brief chats with strangers more than they expect to.', evidence: 'moderate' },
      { text: 'A smile and a simple question work better than a rehearsed line.', evidence: 'practical' },
    ],
    examples: ['“Is this the line for…?”', '“How do you know the host?”', '“Have you been to one of these before?”'],
    practice: 'Use one shared-situation opener today.',
    sources: sources('epley2014', 'sandstrom2014'),
  },
  {
    id: 'keeping-going', title: 'Keeping it going', icon: '🔄',
    summary: 'Follow the thread. Ask about what they just said.',
    tips: [
      { text: 'Follow-up questions are linked to being liked more.', evidence: 'moderate' },
      { text: 'Balance asking with sharing. Mutual disclosure builds closeness.', evidence: 'moderate' },
      { text: 'Silence for a few seconds is normal. You don’t have to fill it instantly.', evidence: 'practical' },
    ],
    examples: ['“Oh, how did you get into that?”', '“What was that like?”', '“That reminds me of…”'],
    practice: 'Ask two follow-up questions in a row in your next conversation.',
    sources: sources('huang2017', 'collins1994'),
  },
  {
    id: 'questions', title: 'Asking good questions', icon: '❓',
    summary: 'Open questions invite stories; closed ones invite one-word answers.',
    tips: [
      { text: 'Start with what, how or why instead of “do you”.', evidence: 'practical' },
      { text: 'Gradually deeper questions can build closeness (the “36 questions” study).', evidence: 'moderate' },
      { text: 'Ask about experiences and opinions, not just facts.', evidence: 'practical' },
    ],
    examples: ['“What’s keeping you busy these days?”', '“What do you enjoy most about it?”', '“How did you decide on that?”'],
    practice: 'Turn one closed question into an open one today.',
    sources: sources('huang2017', 'aron1997'),
  },
  {
    id: 'listening', title: 'Active listening', icon: '👂',
    summary: 'Listening well takes pressure off you and makes people feel understood.',
    tips: [
      { text: 'Paraphrase what they said before responding.', evidence: 'moderate' },
      { text: 'Turn attention outward to them, which also reduces your anxiety.', evidence: 'moderate' },
      { text: 'Ask about feelings, not just facts: “That sounds stressful.”', evidence: 'practical' },
    ],
    examples: ['“So it sounds like…”', '“That must have been…”', '“What happened next?”'],
    practice: 'Paraphrase once in your next conversation.',
    sources: sources('weger2014', 'wellsPapageorgiou1998'),
  },
  {
    id: 'small-talk', title: 'Small talk', icon: '☕',
    summary: 'Small talk is a warm-up, not a test.',
    tips: [
      { text: 'Small talk signals friendliness. Its job is connection, not information.', evidence: 'practical' },
      { text: 'Brief friendly exchanges are linked to a greater sense of belonging.', evidence: 'moderate' },
      { text: 'Have two or three go-to topics ready: plans, food, recent events.', evidence: 'practical' },
    ],
    examples: ['“Any plans for the weekend?”', '“Busy day today?”', '“Have you tried the new place nearby?”'],
    practice: 'Have one small-talk exchange with someone you usually ignore.',
    sources: sources('sandstrom2014'),
  },
  {
    id: 'eye-contact', title: 'Eye contact', icon: '👁️',
    summary: 'Natural eye contact comes and goes. It isn’t a staring contest.',
    tips: [
      { text: 'In one study, the average preferred eye-contact length was about 3 seconds, with a wide range between people.', evidence: 'moderate' },
      { text: 'Look away naturally when thinking, then return.', evidence: 'practical' },
      { text: 'Norms vary across cultures and between genders. Follow what feels respectful in context.', evidence: 'practical' },
    ],
    examples: ['Look at them when they start speaking.', 'Glance away while you think.', 'Look back when you make your point.'],
    practice: 'Hold eye contact at the start of each sentence you say today.',
    sources: sources('binetti2016'),
  },
  {
    id: 'body-language', title: 'Body language', icon: '🧍',
    summary: 'Open, relaxed posture helps, but there’s no magic pose.',
    tips: [
      { text: 'Face people, keep arms relaxed, and nod to show you’re listening.', evidence: 'practical' },
      { text: '“Power posing” was claimed to change hormones. That claim did not replicate. Small effects on how people feel are debated, so we don’t recommend it as a technique.', evidence: 'moderate' },
      { text: 'Your nervous body language is far less visible than it feels.', evidence: 'moderate' },
    ],
    examples: ['Uncross your arms.', 'Point your feet toward the person.', 'Nod while they talk.'],
    practice: 'Notice your posture once during a conversation and relax your shoulders.',
    sources: sources('ranehill2015', 'cuddy2018', 'gilovich1998'),
  },
  {
    id: 'storytelling', title: 'Telling a story', icon: '📖',
    summary: 'Short and real beats long and polished.',
    tips: [
      { text: 'Use a simple shape: situation, what happened, how it ended.', evidence: 'practical' },
      { text: 'Include a feeling: “I was so nervous…”', evidence: 'practical' },
      { text: 'Keep it under a minute, then hand the conversation back.', evidence: 'practical' },
    ],
    examples: ['“So this morning, the strangest thing happened…”', '“I tried something new last week…”'],
    practice: 'Tell one 30-second story about your week.',
    sources: [],
  },
  {
    id: 'humour', title: 'Humour', icon: '😄',
    summary: 'You don’t need to be funny. Being warm and appreciating humour is enough.',
    tips: [
      { text: 'Laugh at what you genuinely find funny. Shared laughter builds rapport.', evidence: 'practical' },
      { text: 'Light, observational humour is safer than jokes at someone’s expense.', evidence: 'practical' },
      { text: 'Gentle humour about yourself can work, but avoid putting yourself down.', evidence: 'practical' },
    ],
    examples: ['“Well, that didn’t go according to plan.”', 'Smiling at the absurd situation you share.'],
    practice: 'Notice and enjoy one funny moment today.',
    sources: [],
  },
  {
    id: 'groups', title: 'Group conversations', icon: '👥',
    summary: 'You don’t have to lead. One contribution counts.',
    tips: [
      { text: 'Join by listening first, then add to what’s being discussed.', evidence: 'practical' },
      { text: 'Ask a quieter person a question. It helps them and takes focus off you.', evidence: 'practical' },
      { text: 'Speak earlier rather than later. Waiting makes it harder.', evidence: 'clinical' },
    ],
    examples: ['“That’s interesting. Did that happen to anyone else?”', '“I had a similar experience…”'],
    practice: 'Make one contribution in the first five minutes of a group conversation.',
    sources: sources('hope2010'),
  },
  {
    id: 'networking', title: 'Networking', icon: '🤝',
    summary: 'Think “meeting interesting people”, not “selling yourself”.',
    tips: [
      { text: 'Prepare a one-line answer to “What do you do?”', evidence: 'practical' },
      { text: 'Ask what people are working on and what they find hard.', evidence: 'practical' },
      { text: 'Follow up within a few days with a short message.', evidence: 'practical' },
    ],
    examples: ['“What brought you here today?”', '“What are you working on at the moment?”'],
    practice: 'Write your one-line introduction and say it out loud three times.',
    sources: [],
  },
  {
    id: 'dating', title: 'Dating', icon: '💗',
    summary: 'Curiosity and respect matter more than lines.',
    tips: [
      { text: 'Ask about passions and plans, not just jobs.', evidence: 'practical' },
      { text: 'Rejection usually reflects fit or timing, not your worth.', evidence: 'practical' },
      { text: 'Always respect the other person’s comfort, boundaries and cultural context.', evidence: 'practical' },
    ],
    examples: ['“What’s something you’re excited about lately?”', '“What do you like doing when you have a free day?”'],
    practice: 'Think of two curious questions you’d genuinely like to ask someone.',
    sources: [],
  },
  {
    id: 'work', title: 'Work, class & meetings', icon: '💼',
    summary: 'Speak early, keep it short, and remember questions are useful.',
    tips: [
      { text: 'Say something in the first ten minutes of a meeting or class.', evidence: 'clinical' },
      { text: 'Use simple frames: “I have a question…”, “To add to that…”', evidence: 'practical' },
      { text: 'Asking questions is linked to being seen as more likeable, not less competent.', evidence: 'moderate' },
    ],
    examples: ['“Could you say more about…?”', '“One thing I noticed was…”'],
    practice: 'Ask one question in your next meeting or class.',
    sources: sources('huang2017', 'hope2010'),
  },
]

export const topicById = (id: string) => TOPICS.find((t) => t.id === id)
