import type { EvidenceLevel } from '../lib/types'

export interface Prompt {
  id: string
  title: string
  body: string
  evidence: EvidenceLevel
  basis?: string
}

/** Short end-of-day reflections. */
export const REFLECTIONS: Prompt[] = [
  { id: 'r1', title: 'Prediction vs reality', body: 'Think of one moment today when you expected something social to go badly. What actually happened?', evidence: 'strong', basis: 'Expectancy violation (Craske et al., 2014)' },
  { id: 'r2', title: 'Three good things', body: 'Write down three things that went well today, however small, and why they happened.', evidence: 'moderate', basis: 'Seligman et al., 2005 (replications are mixed)' },
  { id: 'r3', title: 'A moment of courage', body: 'When did you do something today even though part of you didn’t want to?', evidence: 'practical' },
  { id: 'r4', title: 'What did you avoid?', body: 'Was there something you avoided today? No judgment. What would a tiny first step toward it look like?', evidence: 'clinical', basis: 'Avoidance as a maintaining factor (Clark & Wells, 1995)' },
  { id: 'r5', title: 'Kind words', body: 'What would a kind friend say about how you handled today?', evidence: 'moderate', basis: 'Self-compassion (Neff, 2003)' },
  { id: 'r6', title: 'Noticing others', body: 'Describe one person you interacted with today. What did you notice about them?', evidence: 'moderate', basis: 'External attention (Wells & Papageorgiou, 1998)' },
  { id: 'r7', title: 'The replay check', body: 'Did you replay any conversation today? Write one neutral or positive part of it you skipped over.', evidence: 'moderate', basis: 'Post-event processing (Brozovich & Heimberg, 2008)' },
  { id: 'r8', title: 'Values in action', body: 'Which of your values did you act on today, even a little?', evidence: 'moderate', basis: 'ACT values (Hayes et al., 2006)' },
  { id: 'r9', title: 'A thought you noticed', body: 'What was the loudest anxious thought today? Write it as “I noticed the thought that…”', evidence: 'moderate', basis: 'Defusion (Masuda et al., 2004)' },
  { id: 'r10', title: 'Energy check', body: 'Which interaction today gave you energy, and which drained it? What was different?', evidence: 'practical' },
  { id: 'r11', title: 'Tomorrow’s step', body: 'What is one small social thing you could do tomorrow? When and where exactly?', evidence: 'strong', basis: 'Implementation intentions (Gollwitzer & Sheeran, 2006)' },
  { id: 'r12', title: 'Liking gap', body: 'Think of a conversation today. How much do you think they liked talking to you? Research suggests the real answer is probably higher.', evidence: 'moderate', basis: 'Boothby et al., 2018' },
]

/** Two-minute confidence exercises. */
export const EXERCISES: Prompt[] = [
  { id: 'e1', title: 'Cyclic sighing, 2 minutes', body: 'Breathe in through your nose, take a second short sip of air, then a long slow breath out through your mouth. Repeat for two minutes.', evidence: 'moderate', basis: 'Balban et al., 2023 (one trial)' },
  { id: 'e2', title: 'Name the thought', body: 'Catch one self-critical thought and say: “I’m having the thought that…” Notice whether it loosens its grip a little.', evidence: 'moderate', basis: 'ACT defusion (Masuda et al., 2004)' },
  { id: 'e3', title: 'Self-compassion break', body: 'Think of something hard. Say: “This is a moment of difficulty. Difficulty is part of life. May I be kind to myself.”', evidence: 'moderate', basis: 'Neff & Germer, 2013' },
  { id: 'e4', title: 'Values sentence', body: 'Complete: “I want to feel more confident socially so that I can…”', evidence: 'moderate', basis: 'ACT values (Hayes et al., 2006)' },
  { id: 'e5', title: 'If–then plan', body: 'Write one plan: “If [situation], then I will [small brave action].”', evidence: 'strong', basis: 'Gollwitzer & Sheeran, 2006' },
  { id: 'e6', title: 'Outward attention drill', body: 'For one minute, describe in detail what you can see and hear around you, as if narrating to someone else.', evidence: 'moderate', basis: 'Wells & Papageorgiou, 1998' },
  { id: 'e7', title: 'Evidence log', body: 'Write three times you handled a social situation better than you expected.', evidence: 'clinical', basis: 'Cognitive restructuring (Beck et al., 1979)' },
  { id: 'e8', title: 'Speak out loud', body: 'Read a paragraph aloud at a clear, full volume. Notice that your voice works fine.', evidence: 'practical' },
  { id: 'e9', title: 'Plan something nice', body: 'Schedule one enjoyable activity with another person this week, even a short one.', evidence: 'strong', basis: 'Behavioural activation (Dimidjian et al., 2006; extrapolated here)' },
  { id: 'e10', title: 'Rewrite a label', body: 'Take a label you use about yourself (“awkward”) and rewrite it as a description of a moment (“I paused before answering”).', evidence: 'clinical', basis: 'Cognitive restructuring' },
  { id: 'e11', title: 'Willingness practice', body: 'Notice where you feel anxiety in your body. Breathe into it and say: “I can make room for this.”', evidence: 'moderate', basis: 'ACT acceptance (Hayes et al., 2006)' },
  { id: 'e12', title: 'Smallest step', body: 'Think of a social goal. What is the smallest possible first step? Make it so small it feels almost silly.', evidence: 'practical', basis: 'Fogg, 2019 (popular book)' },
]

/** Conversation prompts: something to try saying today. */
export const CONVERSATION_PROMPTS: Prompt[] = [
  { id: 'c1', title: 'The follow-up', body: 'When someone tells you something, ask one more question about it: “What made you choose that?”', evidence: 'moderate', basis: 'Huang et al., 2017' },
  { id: 'c2', title: 'The shared moment', body: 'Comment on something you both see: “This queue is moving fast today.”', evidence: 'practical' },
  { id: 'c3', title: 'The recommendation', body: 'Ask someone: “Have you watched, read or eaten anything good lately?”', evidence: 'practical' },
  { id: 'c4', title: 'The genuine compliment', body: 'Compliment a choice someone made: “That was a really clear explanation.”', evidence: 'practical' },
  { id: 'c5', title: 'The callback', body: 'Mention something a person told you before: “How did your exam go?”', evidence: 'practical' },
  { id: 'c6', title: 'Share a small thing', body: 'Offer one small detail about your day or week without being asked.', evidence: 'moderate', basis: 'Collins & Miller, 1994' },
  { id: 'c7', title: 'Reflect back', body: 'Summarise what someone said before replying: “So you’re saying…”', evidence: 'moderate', basis: 'Weger et al., 2014' },
  { id: 'c8', title: 'The open question', body: 'Ask a question that can’t be answered with yes or no: “What was the best part of your weekend?”', evidence: 'practical' },
  { id: 'c9', title: 'The opinion', body: 'Share a light opinion: “I think chai is better in winter than coffee.”', evidence: 'practical' },
  { id: 'c10', title: 'The ask for advice', body: 'Ask someone for advice on something small they know about.', evidence: 'practical' },
  { id: 'c11', title: 'The warm exit', body: 'End a conversation kindly: “It was really nice talking to you. See you next week.”', evidence: 'practical' },
  { id: 'c12', title: 'The name', body: 'Use someone’s name once in a conversation.', evidence: 'practical' },
  { id: 'c13', title: 'The deeper question', body: 'Try one slightly deeper question: “What are you looking forward to this month?”', evidence: 'moderate', basis: 'Aron et al., 1997' },
  { id: 'c14', title: 'The invitation', body: 'Suggest doing something small together: “Want to grab chai after class?”', evidence: 'practical' },
]

export const promptById = (list: Prompt[], id: string) => list.find((p) => p.id === id)
