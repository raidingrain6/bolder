import type { Domain, SafetyBehavior } from '../lib/types'

// A graded exposure ladder (Hope, Heimberg & Turk, 2010), framed as prediction tests
// (Craske et al., 2014). Each step names a safety behaviour to experiment with dropping
// (Wells et al., 1995; McManus et al., 2008). Some higher steps are deliberate "social mishap"
// exposures (Fang et al., 2013): they test the feared cost of small mistakes directly.

export interface LadderChallenge {
  id: string
  level: number
  domain: Domain
  title: string
  detail: string
  tip: string
  drop: SafetyBehavior[]
  smaller?: string
  mishap?: boolean
}

export interface LadderLevel {
  level: number
  title: string
  summary: string
}

export const MAX_LEVEL = 10

export const LEVELS: LadderLevel[] = [
  { level: 1, title: 'Being seen', summary: 'Tiny moments of being noticed, with almost no talking.' },
  { level: 2, title: 'Brief hellos', summary: 'One-line greetings and thanks.' },
  { level: 3, title: 'Small asks', summary: 'Asking strangers simple questions.' },
  { level: 4, title: 'Short exchanges', summary: 'Two or three back-and-forths.' },
  { level: 5, title: 'Real conversations', summary: 'Keeping a conversation going for a few minutes.' },
  { level: 6, title: 'Being noticed on purpose', summary: 'Small, deliberate imperfections and opinions.' },
  { level: 7, title: 'Speaking up', summary: 'Your voice in groups, classes and meetings.' },
  { level: 8, title: 'Standing your ground', summary: 'Saying no, disagreeing and asking for what you need.' },
  { level: 9, title: 'Taking social risks', summary: 'Inviting, joining and being the one who reaches out.' },
  { level: 10, title: 'The spotlight', summary: 'Presenting, performing and bigger social stretches.' },
]

const ch = (
  id: string, level: number, domain: Domain, title: string, detail: string, tip: string,
  drop: SafetyBehavior[], smaller?: string, mishap?: boolean,
): LadderChallenge => ({ id, level, domain, title, detail, tip, drop, smaller, mishap })

export const CHALLENGES: LadderChallenge[] = [
  // Level 1
  ch('L1-1', 1, 'presence', 'Make eye contact and smile at one person', 'A cashier, a guard, someone you pass. Hold eye contact for about a second and smile.', 'Notice what their face actually does, rather than guessing what they think.', ['avoidEyeContact'], 'Just make eye contact, no smile needed.'),
  ch('L1-2', 1, 'presence', 'Sit in a café or canteen for 10 minutes without your phone', 'Choose a spot where people can see you. Let your attention rest on the room.', 'Most people are busy with their own thoughts. Check whether anyone is actually staring.', ['phone'], 'Five minutes, sitting near the edge.'),
  ch('L1-3', 1, 'presence', 'Walk through a busy place at a normal pace, head up', 'A market, a corridor, a mall. Look ahead, not at the ground.', 'Your nerves feel more visible than they are (the illusion of transparency).', ['avoidEyeContact', 'monitor'], 'A quieter street first.'),
  ch('L1-4', 1, 'presence', 'Nod hello to a neighbour or classmate', 'No words needed, just a small nod or wave.', 'A nod is a full social act. It counts.', ['avoidEyeContact'], 'Nod at someone you already know well.'),

  // Level 2
  ch('L2-1', 2, 'smallTalk', 'Say “thank you” clearly and look up', 'To a shopkeeper, a rickshaw or ride driver, or a waiter.', 'Say it at normal volume, not under your breath.', ['quiet', 'avoidEyeContact'], 'Say it while looking at their hands, then work up to their face.'),
  ch('L2-2', 2, 'smallTalk', 'Greet someone first', '“Assalam o alaikum” or “Good morning” to a guard, colleague or classmate before they greet you.', 'Your prediction might be “they’ll ignore me”. Write down what actually happens.', ['quiet'], 'Greet someone who usually greets you.'),
  ch('L2-3', 2, 'smallTalk', 'Ask a shopkeeper “How’s your day going?”', 'Add one short question to a normal purchase.', 'You don’t need a clever follow-up. Their answer is enough.', ['keepShort'], 'Just say “Have a good day” as you leave.'),
  ch('L2-4', 2, 'presence', 'Order out loud instead of pointing', 'At a counter or dhaba, say what you want in a full sentence.', 'If they ask you to repeat, that is normal. Repeating is not failing.', ['quiet', 'keepShort'], 'Order something with a simple name.'),

  // Level 3
  ch('L3-1', 3, 'smallTalk', 'Ask a stranger for the time or directions', '“Excuse me, do you know where the… is?” even if you already know.', 'Predict first: how likely is it they’ll be annoyed? Then compare.', ['rehearse', 'avoidEyeContact'], 'Ask someone whose job is helping, like a guard or staff member.'),
  ch('L3-2', 3, 'smallTalk', 'Ask a shop assistant for a recommendation', '“Which of these would you pick?”', 'People generally like being asked for their opinion.', ['keepShort'], 'Ask where an item is.'),
  ch('L3-3', 3, 'work', 'Ask one question in class or at work', 'A real question, out loud, in front of others or right after.', 'Questions are a normal part of learning. Notice how others react, not how you feel.', ['rehearse', 'quiet'], 'Ask the teacher or manager one-to-one afterwards.'),
  ch('L3-4', 3, 'assertiveness', 'Ask for something small you’d normally skip', 'Extra ketchup, a glass of water, a bag, a receipt.', 'Asking is not imposing. It is how services work.', ['keepShort']),

  // Level 4
  ch('L4-1', 4, 'smallTalk', 'Comment on something you share with a stranger', 'The weather, a queue, traffic, the cricket score. Then let them respond.', 'Shared surroundings make easy openers. You don’t need to be original.', ['keepShort', 'phone'], 'Do it with someone already smiling.'),
  ch('L4-2', 4, 'conversation', 'Give someone a genuine compliment', 'On something they chose: their bag, their work, a point they made.', 'Compliments are usually received more warmly than givers expect.', ['avoidEyeContact', 'keepShort']),
  ch('L4-3', 4, 'work', 'Ask a classmate or colleague about their weekend', 'Then ask one follow-up question about what they say.', 'Follow-up questions are linked to being liked more (Huang et al., 2017).', ['monitor', 'rehearse'], 'Message them the question instead, then try in person.'),
  ch('L4-4', 4, 'friendship', 'Call a friend or relative instead of texting', 'A short call, even two minutes, about anything.', 'A pause on a call feels longer to you than it does to them.', ['rehearse']),

  // Level 5
  ch('L5-1', 5, 'conversation', 'Keep a conversation going for 5 minutes', 'With anyone. Use follow-up questions and share one small thing about yourself.', 'Aim your attention at what they say, not at how you’re doing.', ['monitor', 'keepShort'], 'Aim for 2–3 minutes.'),
  ch('L5-2', 5, 'conversation', 'Share a small personal opinion', 'A film you liked, food you don’t like, a view on something light.', 'Mutual self-disclosure is how people get closer (Collins & Miller, 1994).', ['noOpinions']),
  ch('L5-3', 5, 'friendship', 'Start a chat with someone you see often but never talk to', 'A classmate, a gym regular, a neighbour.', 'Repeated light contact is how acquaintances become friends (Hall, 2019).', ['phone', 'nearExit']),
  ch('L5-4', 5, 'groups', 'Join a group conversation and say one thing', 'Stand with a group, listen, and add one comment or question.', 'You don’t have to lead. One contribution is the goal.', ['nearExit', 'quiet'], 'Join a group that includes one person you know.'),

  // Level 6
  ch('L6-1', 6, 'presence', 'Let a pause happen without filling it', 'In a conversation, let a silence last a few seconds before speaking.', 'Pauses are normal. Notice whether the other person even seems to mind.', ['monitor']),
  ch('L6-2', 6, 'performance', 'Speak a little louder than feels comfortable', 'In a café, class or meeting, use a clear, full voice for one sentence.', 'Test the prediction that people will stare.', ['quiet']),
  ch('L6-3', 6, 'presence', 'Make a small, harmless mistake on purpose', 'Ask a shop for something they obviously don’t sell, or mispronounce a menu item.', 'This tests the feared cost of looking silly. Watch what actually happens.', ['monitor', 'keepShort'], 'Ask a question you could easily have answered yourself.', true),
  ch('L6-4', 6, 'conversation', 'Admit you didn’t hear or understand', '“Sorry, could you say that again?” instead of nodding along.', 'Asking again is ordinary. Nodding along is the safety behaviour.', ['monitor']),

  // Level 7
  ch('L7-1', 7, 'work', 'Share an idea in a meeting or class discussion', 'Say it within the first ten minutes, before you talk yourself out of it.', 'The longer you wait, the harder it feels. Early is easier.', ['rehearse', 'noOpinions'], 'Write it in the meeting chat instead.'),
  ch('L7-2', 7, 'groups', 'Tell a short story to a group', 'Something that happened this week, to two or more people.', 'You don’t need a punchline. Ordinary stories are fine.', ['keepShort', 'monitor']),
  ch('L7-3', 7, 'performance', 'Answer a question out loud in front of a group', 'Volunteer an answer, even if you’re not certain.', 'Being wrong in public is usually forgotten fast (the spotlight effect).', ['rehearse']),
  ch('L7-4', 7, 'work', 'Introduce yourself to someone new at work or university', 'Name, what you do or study, and one question for them.', 'A simple introduction is enough. People rarely expect more.', ['rehearse', 'phone']),

  // Level 8
  ch('L8-1', 8, 'assertiveness', 'Say no to a small request', 'Decline something you don’t want to do, politely and without a long excuse.', 'A short “No, I can’t this time” is enough. Notice the relationship survives.', ['keepShort']),
  ch('L8-2', 8, 'assertiveness', 'Disagree politely with someone', '“I see it a bit differently…” and give your view.', 'Disagreement done kindly is normal and often respected.', ['noOpinions']),
  ch('L8-3', 8, 'assertiveness', 'Return or exchange something at a shop', 'Explain what you need clearly and calmly.', 'You’re allowed to take up a little space.', ['bringSomeone', 'keepShort'], 'Ask about the return policy first.'),
  ch('L8-4', 8, 'presence', 'Spill or drop something small and don’t over-apologise', 'Drop a pen or a napkin in public on purpose. Pick it up calmly.', 'A social-mishap test: does anyone care for more than a second?', ['monitor', 'hideHands'], undefined, true),

  // Level 9
  ch('L9-1', 9, 'friendship', 'Invite someone for chai or coffee', 'A classmate, colleague or acquaintance. Suggest a specific time.', 'A “no” usually means “not now”, not “never”. Record what actually happens.', ['rehearse']),
  ch('L9-2', 9, 'groups', 'Join a club, class or community event alone', 'A sports group, a study circle, a volunteering event.', 'Most people at new-member events feel exactly how you do.', ['bringSomeone', 'nearExit'], 'Go with a friend, then try the next one alone.'),
  ch('L9-3', 9, 'presence', 'Ask a question you know sounds a bit silly', 'Ask staff something obvious, like where the exit is when it is in plain view.', 'A deliberate social mishap. Predict the reaction, then compare.', ['monitor'], undefined, true),
  ch('L9-4', 9, 'dating', 'Start a conversation with someone you find interesting', 'A respectful opener about something you share, where it is appropriate and welcome.', 'Respect their response either way. The goal is the attempt, not the outcome.', ['rehearse', 'avoidEyeContact']),

  // Level 10
  ch('L10-1', 10, 'performance', 'Give a short talk or presentation', 'Even 2 minutes, to a class, team or friends.', 'Your nervousness is far less visible than it feels (Savitsky & Gilovich, 2003).', ['rehearse', 'hideHands'], 'Present to one or two friends first.'),
  ch('L10-2', 10, 'groups', 'Make a toast or say a few words at a gathering', 'A birthday, a farewell, a family event.', 'Warmth matters more than polish.', ['keepShort']),
  ch('L10-3', 10, 'performance', 'Record and share a short video of yourself talking', 'Share it with a friend group or post it somewhere small.', 'Watching yourself back usually looks better than it felt.', ['monitor']),
  ch('L10-4', 10, 'friendship', 'Organise a small get-together', 'Invite 2–4 people for food, a walk or a game.', 'Being the organiser is a social skill you can build like any other.', ['bringSomeone']),
]

export function challengeById(id: string): LadderChallenge | undefined {
  return CHALLENGES.find((c) => c.id === id)
}

export function challengesAtLevel(level: number): LadderChallenge[] {
  return CHALLENGES.filter((c) => c.level === level)
}

export function levelInfo(level: number): LadderLevel {
  return LEVELS[Math.min(Math.max(level, 1), MAX_LEVEL) - 1]
}
