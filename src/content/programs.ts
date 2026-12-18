// Guided programmes: pick one thing to work on and Bolder builds it up gradually over weeks.
//
// Each programme is a graded exposure hierarchy for one situation, split into stages of three
// small steps. This follows how CBT for social anxiety structures exposure: start where it's
// hard but doable, repeat each step (with variations) until it feels more manageable, then move
// up (Hope et al. 2010; Craske et al. 2014). The pace is set by practice, not the calendar.

import { sources, type Citation } from './citations'
import type { Domain, SafetyBehavior } from '../lib/types'

export interface ProgramStep {
  id: string
  title: string
  detail: string
  tip: string
  drop: SafetyBehavior[]
}

export interface ProgramStage {
  title: string
  focus: string
  lessonId: string
  steps: ProgramStep[]
}

export interface Program {
  id: string
  title: string
  icon: string
  summary: string
  target: string // the situation people rate at each check-in
  domain: Domain
  weeks: string
  stages: ProgramStage[]
  note?: string
  sources: Citation[]
}

type StepTuple = [title: string, detail: string, tip: string, drop: SafetyBehavior[]]
const stage = (id: string, title: string, focus: string, lessonId: string, steps: StepTuple[]): ProgramStage => ({
  title, focus, lessonId,
  steps: steps.map(([t, detail, tip, drop], i) => ({ id: `${id}${'abc'[i]}`, title: t, detail, tip, drop })),
})

const CORE = sources('hope2010', 'craske2014', 'clarkWells1995')

export const PROGRAMS: Program[] = [
  {
    id: 'speak-up', title: 'Speaking up in class or meetings', icon: '🙋', domain: 'work', weeks: '5–7 weeks',
    summary: 'From sitting a little closer to sharing your own view, one small step at a time.',
    target: 'Speaking up in class or a meeting',
    sources: CORE,
    stages: [
      stage('su1', 'Be present', 'Being seen and paying attention outward, without having to talk yet.', 'attention-outward', [
        ['Sit a row or two closer than usual', 'In one class or meeting, choose a seat nearer the front than you normally would.', 'Notice the room and the speaker rather than how you look.', ['nearExit']],
        ['Look at the speaker while they talk', 'Hold eye contact with whoever is speaking for a few seconds at a time.', 'Glancing away now and then is normal. Nobody stares nonstop.', ['avoidEyeContact']],
        ['React visibly once', 'Nod, smile or make a small sound of agreement when you agree with something.', 'It shows you’re listening, which people tend to like.', ['quiet']],
      ]),
      stage('su2', 'Small sounds', 'Using your voice in low-stakes moments around the class or meeting.', 'safety-behaviours', [
        ['Greet the person next to you', 'Say salaam or hi to whoever sits next to you before things start.', 'A greeting needs no follow-up. If they chat, great; if not, that’s fine.', ['phone']],
        ['Answer your name clearly', 'When attendance is taken or your name comes up, answer in a clear, audible voice.', 'Aim for normal volume, not perfect volume.', ['quiet']],
        ['Ask someone a quick question afterwards', 'Ask a classmate or colleague a small question about the topic once it’s over.', '“Did you get what she meant about…?” is enough.', ['rehearse']],
      ]),
      stage('su3', 'One sentence', 'Saying one short thing when others can hear.', 'spotlight', [
        ['Agree out loud with someone', 'When someone makes a point you agree with, say so in a few words.', '“Yes, I think that’s right” counts.', ['noOpinions']],
        ['Ask the teacher or manager one-to-one', 'After the session, go up and ask one question about the material.', 'They’re usually glad someone is interested.', ['keepShort']],
        ['Ask one short question during the session', 'Raise your hand or speak up once with a short question.', 'Predict first: what do you think will happen? Then compare.', ['rehearse']],
      ]),
      stage('su4', 'Your own view', 'Sharing an answer or opinion, not just a question.', 'negative-thinking', [
        ['Answer a question you’re fairly sure about', 'When a question is asked to the group, answer it.', 'Being fairly sure is enough. You don’t need certainty.', ['quiet']],
        ['Share an opinion in two sentences', 'Give your view or an example on something being discussed.', 'Notice the urge to keep it as short as possible, and say one sentence more.', ['keepShort', 'noOpinions']],
        ['Ask a “basic” question', 'Ask something you suspect others might think is obvious.', 'Often other people were wondering the same thing.', ['monitor']],
      ]),
      stage('su5', 'Imperfect on purpose', 'Speaking without the safety net, and finding out it’s survivable.', 'setbacks', [
        ['Speak without rehearsing first', 'Say something without silently practising the sentence beforehand.', 'If it comes out a bit messy, notice what people actually do.', ['rehearse']],
        ['Share an idea you’re unsure about', 'Start with “I might be wrong, but…” and share the idea anyway.', 'Being wrong in public is a powerful test of your predictions.', ['noOpinions']],
        ['Speak up twice in one session', 'Contribute two separate times in the same class or meeting.', 'The second time is often easier than the first.', ['quiet', 'monitor']],
      ]),
    ],
  },
  {
    id: 'new-people', title: 'Starting conversations', icon: '💬', domain: 'smallTalk', weeks: '5–7 weeks',
    summary: 'From greeting a shopkeeper to suggesting chai with someone new.',
    target: 'Starting a conversation with someone I don’t know well',
    sources: [...CORE, ...sources('boothby2018', 'sandstrom2014')],
    stages: [
      stage('np1', 'Warm-up', 'Tiny, friendly moments with strangers.', 'what-is-social-anxiety', [
        ['Greet a shopkeeper or guard', 'Smile and say salaam or hello to someone who works where you go.', 'Look up and say it audibly. That’s the whole step.', ['avoidEyeContact']],
        ['Thank someone properly', 'Thank a driver, waiter or cashier while looking at them.', 'Add a word: “Thanks, have a good day.”', ['keepShort']],
        ['Ask a stranger the time or directions', 'Ask someone a simple, practical question.', 'People usually like being asked for small help.', ['phone']],
      ]),
      stage('np2', 'Small exchanges', 'A few words back and forth with people you don’t know.', 'spotlight', [
        ['Comment on something you share', 'In a queue or waiting room, say something about the situation.', '“Busy today, isn’t it?” is plenty.', ['phone']],
        ['Ask a shopkeeper about a product', 'Ask what they’d recommend, or how two things differ.', 'Listen to the answer rather than planning your next line.', ['rehearse']],
        ['Give a genuine compliment', 'Compliment something about a stranger’s choice: a bag, a book, their stall.', 'Keep it about something they chose, not their body.', ['keepShort']],
      ]),
      stage('np3', 'People you half-know', 'Short conversations with classmates, colleagues or neighbours.', 'liking-gap', [
        ['Ask how their day or weekend went', 'Ask someone you know a little, and listen to the answer.', 'Research suggests people like us more than we think after chats.', ['monitor']],
        ['Ask one follow-up question', 'After they answer, ask something about what they said.', 'Curiosity takes attention off yourself.', ['rehearse']],
        ['Join a group chat in person', 'Stand with a group you know a bit and add one comment.', 'Joining at the edge with a nod first is fine.', ['quiet']],
      ]),
      stage('np4', 'Longer conversations', 'Keeping a conversation going for a few minutes.', 'attention-outward', [
        ['Introduce yourself to someone new', 'Say your name, what you do or study, and ask about them.', 'A simple introduction is enough. People rarely expect more.', ['rehearse']],
        ['Keep it going for three minutes', 'Use open questions (how, what, why) to keep a chat going.', 'Silences of a few seconds are normal.', ['keepShort']],
        ['Share something about yourself', 'Offer a small personal detail: a plan, a favourite food, a recent event.', 'Conversations deepen when both people share.', ['noOpinions']],
      ]),
      stage('np5', 'Making a connection', 'Turning a chat into something more.', 'values', [
        ['Suggest chai or lunch', 'Invite someone you’ve chatted with to grab chai or lunch.', 'If they’re busy, that’s information about their schedule, not about you.', ['keepShort']],
        ['Follow up with a message', 'Message someone you met recently to continue a conversation.', 'Reference something they told you.', ['rehearse']],
        ['Let a silence happen', 'In a conversation, let a pause sit for a few seconds without rushing to fill it.', 'Notice whether the other person seems bothered. Usually they don’t.', ['monitor']],
      ]),
    ],
  },
  {
    id: 'phone-calls', title: 'Phone calls', icon: '📞', domain: 'assertiveness', weeks: '4–5 weeks',
    summary: 'From voice notes to calls you used to avoid.',
    target: 'Making a phone call to someone I don’t know',
    sources: CORE,
    stages: [
      stage('pc1', 'Your voice', 'Getting used to hearing yourself.', 'avoidance-trap', [
        ['Send a voice note instead of a text', 'Send a short voice note to a friend or family member.', 'Send it without re-recording.', ['rehearse']],
        ['Call someone you’re comfortable with', 'Call a family member or friend instead of texting them.', 'Notice how quickly the call feels normal.', ['keepShort']],
        ['Listen back to your own voice note', 'Record a voice note and play it back once without deleting it.', 'Most people dislike their recorded voice. Others hear it as normal.', ['monitor']],
      ]),
      stage('pc2', 'Simple calls', 'Short, practical calls with a clear goal.', 'exposure', [
        ['Call a shop to ask opening hours', 'Ring a shop, pharmacy or restaurant and ask when they close.', 'It can be over in 20 seconds.', ['rehearse']],
        ['Call to check if something’s in stock', 'Ask a shop whether they have something you need.', 'Writing one keyword on paper is fine; a full script isn’t needed.', ['rehearse']],
        ['Answer a call you’re expecting', 'Pick up a delivery or work call instead of letting it go to voicemail.', 'You can always say “Let me call you back.”', ['phone']],
      ]),
      stage('pc3', 'Getting things done', 'Calls where you ask for something.', 'confidence-action', [
        ['Order food by phone', 'Order by calling instead of using an app.', 'If you need to repeat yourself, that’s normal on phone lines.', ['rehearse']],
        ['Book an appointment by phone', 'Call a doctor, barber or salon to book a time.', 'Have your diary open so you can focus on listening.', ['keepShort']],
        ['Call a classmate or colleague', 'Call about something practical instead of messaging.', 'A quick “Is now a good time?” helps.', ['keepShort']],
      ]),
      stage('pc4', 'Without the script', 'Calls that feel harder.', 'setbacks', [
        ['Make a call with no script', 'Make a practical call without writing out what to say.', 'Compare how it went with what you feared.', ['rehearse']],
        ['Call about a problem', 'Politely call about a wrong order, a refund or a fault.', 'Calm and clear is enough. You don’t need to be forceful.', ['keepShort']],
        ['Make a call with someone nearby', 'Make a call where someone else can hear you.', 'Notice the urge to lower your voice, and speak normally.', ['quiet']],
      ]),
    ],
  },
  {
    id: 'being-seen', title: 'Eating and being seen in public', icon: '🍽️', domain: 'presence', weeks: '4–5 weeks',
    summary: 'Feeling more at ease when people can see you.',
    target: 'Eating in front of other people',
    sources: [...CORE, ...sources('gilovich2000')],
    stages: [
      stage('bs1', 'Being around people', 'Being visible without having to do much.', 'spotlight', [
        ['Walk through a busy market at a normal pace', 'Walk somewhere busy without rushing or looking down.', 'Notice other people are mostly busy with themselves.', ['avoidEyeContact']],
        ['Sit in a café or canteen without your phone', 'Sit for 10 minutes with nothing to hide behind.', 'Look around. What are people actually doing?', ['phone']],
        ['Buy something at a busy counter', 'Queue and buy something where others are waiting.', 'Speak at normal volume when ordering.', ['quiet']],
      ]),
      stage('bs2', 'Small bites', 'Eating or drinking a little where others can see.', 'safety-behaviours', [
        ['Have chai at a café or dhaba', 'Order a drink and have it there instead of taking it away.', 'Hold the cup naturally rather than hiding your hands.', ['hideHands']],
        ['Eat a snack with a friend', 'Share a snack with someone you’re comfortable with, in a public place.', 'Focus on the conversation rather than on how you eat.', ['monitor']],
        ['Ask for something extra', 'Ask staff for water, napkins or the bill.', 'Catching someone’s eye or raising a hand both work.', ['quiet']],
      ]),
      stage('bs3', 'Proper meals', 'A full meal with others around.', 'negative-thinking', [
        ['Eat a full meal in a canteen', 'Eat a whole meal where other people are eating too.', 'Take your time instead of rushing to finish.', ['keepShort']],
        ['Eat with classmates or colleagues', 'Join others for a meal and stay until most people are done.', 'You don’t have to talk the whole time.', ['nearExit']],
        ['Choose the middle of the room', 'Sit at a table in the middle rather than in a corner.', 'Notice how much attention people actually pay.', ['nearExit']],
      ]),
      stage('bs4', 'Testing the fear', 'Doing the thing you dread, to see what really happens.', 'setbacks', [
        ['Eat alone at a restaurant', 'Have a meal alone at a sit-down place.', 'Plenty of people eat alone. Notice who else is.', ['phone']],
        ['Make a tiny mess on purpose', 'Drop a napkin or spill a few drops of water, then calmly deal with it.', 'Predict how people will react, then watch what really happens.', ['monitor']],
        ['Ask for a change politely', 'Ask for your food to be warmed up, or for a different table.', 'A polite request is a normal part of eating out.', ['quiet']],
      ]),
    ],
  },
  {
    id: 'saying-no', title: 'Saying no and asking for what you need', icon: '✋', domain: 'assertiveness', weeks: '5–7 weeks',
    summary: 'Being clear and respectful about your needs, including with family and elders.',
    target: 'Saying no or asking for what I need',
    note: 'Assertiveness here means clear and respectful, not rude. Choose low-stakes moments first, and keep family and cultural expectations in mind.',
    sources: [...CORE, ...sources('hofmann2007')],
    stages: [
      stage('sn1', 'Small asks', 'Asking for small, reasonable things.', 'assertiveness', [
        ['Ask for something small you need', 'Ask for a glass of water, to change seats, or to borrow a pen.', 'Asking is not imposing. People expect small requests.', ['keepShort']],
        ['Ask for a different size or colour', 'In a shop, ask whether they have another option.', 'It’s their job, and they’re used to it.', ['quiet']],
        ['Say “one moment, please”', 'When someone rushes you, take a moment instead of hurrying.', 'Notice what happens when you take your time.', ['keepShort']],
      ]),
      stage('sn2', 'Your preference', 'Saying what you’d like instead of “anything is fine”.', 'values', [
        ['Give your real preference', 'When friends ask where to eat or what to do, give an actual answer.', 'They asked because they want to know.', ['noOpinions']],
        ['Ask someone to repeat themselves', 'When you didn’t catch something, ask instead of nodding along.', '“Sorry, could you say that again?” is enough.', ['monitor']],
        ['Ask for help', 'Ask someone for help with something small you’re stuck on.', 'Many people like being asked for help.', ['keepShort']],
      ]),
      stage('sn3', 'Small no’s', 'Turning down small things politely.', 'self-compassion', [
        ['Say no to a small offer', 'Decline extra food, a sales pitch or a flyer, kindly and clearly.', '“No, thank you” needs no explanation.', ['keepShort']],
        ['Disagree about something small', 'Share a different view on a film, food or game.', '“I actually liked it” is a gentle way to disagree.', ['noOpinions']],
        ['Return or exchange an item', 'Take something back to a shop.', 'Keep it simple: what’s wrong, and what you’d like.', ['rehearse']],
      ]),
      stage('sn4', 'Bigger no’s', 'Protecting your time and energy.', 'negative-thinking', [
        ['Turn down a favour you can’t do', 'Say no to a request you don’t have time for, with one short reason.', 'One reason is enough. A long list of reasons can sound like guilt.', ['keepShort']],
        ['Ask for something back', 'Remind a friend to return something they borrowed.', 'Friendly and direct works well.', ['rehearse']],
        ['Set a small limit', 'Tell someone your limit up front: “I can stay until 9.”', 'Then actually leave at 9.', ['nearExit']],
      ]),
      stage('sn5', 'Respectful firmness', 'Harder conversations, handled kindly.', 'growth-mindset', [
        ['Ask a teacher or manager for a change', 'Request an extension, a different shift or some help.', 'Explain briefly and suggest what would help.', ['rehearse']],
        ['Say no without over-explaining', 'Decline something with a single sentence and stop there.', 'Notice the urge to keep justifying.', ['keepShort']],
        ['Share a different view with an elder', 'On a safe, low-stakes topic, respectfully share your own view with an older relative or senior.', 'Respect and honesty can go together. Choose your moment.', ['noOpinions']],
      ]),
    ],
  },
  {
    id: 'presenting', title: 'Presenting and speaking to a group', icon: '🎤', domain: 'performance', weeks: '5–8 weeks',
    summary: 'From a voice recording to presenting and taking questions.',
    target: 'Giving a presentation',
    sources: [...CORE, ...sources('savitsky2003')],
    stages: [
      stage('pr1', 'Hearing yourself', 'Getting used to your own voice and face.', 'spotlight', [
        ['Record yourself for one minute', 'Video yourself talking about your day, then watch it once.', 'Notice how much calmer you look than you felt.', ['monitor']],
        ['Read aloud to someone', 'Read a short paragraph out loud to a family member or friend.', 'Look up at least once.', ['avoidEyeContact']],
        ['Tell a short story to two friends', 'Tell a small story from your week.', 'It doesn’t have to be funny or interesting, just told.', ['keepShort']],
      ]),
      stage('pr2', 'Small audiences', 'Talking to two or three people at once.', 'attention-outward', [
        ['Talk for a minute about something you like', 'Explain a hobby, game or show to two or three people.', 'Focus on getting the idea across, not on how you sound.', ['monitor']],
        ['Explain something to a small group', 'Explain a topic or plan to a study group or a few colleagues.', 'Check they’ve understood rather than checking how you look.', ['rehearse']],
        ['Lead a small decision', 'Suggest the plan for a group (where to eat, how to split work) and get agreement.', 'Short pauses while people think are normal.', ['noOpinions']],
      ]),
      stage('pr3', 'Being in front', 'Being the one people are listening to.', 'negative-thinking', [
        ['Give a two-minute talk to friends or family', 'Prepare a short talk on any topic and give it.', 'Notes are fine. Look up between points.', ['avoidEyeContact']],
        ['Ask a question in a big group', 'Ask a question at a lecture, event or large meeting.', 'Predict the reaction first, then compare.', ['quiet']],
        ['Volunteer to read or explain in class', 'Offer to read something aloud or explain an answer.', 'Volunteering feels different from being picked. Notice how.', ['quiet']],
      ]),
      stage('pr4', 'Practice runs', 'Rehearsing the real thing, imperfectly.', 'safety-behaviours', [
        ['Practise your real talk for 2–3 people', 'Give a practice run and ask for one piece of feedback.', 'Ask what went well first, then one thing to change.', ['rehearse']],
        ['Pause for three seconds on purpose', 'During a practice talk, pause deliberately for a few seconds.', 'Pauses feel long to you and normal to listeners.', ['monitor']],
        ['Present without reading word for word', 'Use short bullet points instead of a full script.', 'Losing your place for a moment is survivable. Look at your notes and continue.', ['rehearse']],
      ]),
      stage('pr5', 'The real thing', 'Presenting to a real audience.', 'setbacks', [
        ['Give a presentation', 'Present to a class, team or group, or volunteer to.', 'Your goal is to do it, not to feel calm while doing it.', ['keepShort']],
        ['Make a small slip and carry on', 'During a talk, let a small mistake happen and continue without apologising.', 'Watch what the audience actually does.', ['monitor']],
        ['Take questions at the end', 'Invite questions and answer them.', '“Good question, I’m not sure, I’ll find out” is a fine answer.', ['nearExit']],
      ]),
    ],
  },
]

export const programById = (id: string) => PROGRAMS.find((p) => p.id === id)

export function findProgramStep(ref: string): { program: Program; stageIndex: number; step: ProgramStep } | null {
  const [programId, stepId] = ref.split('/')
  const program = programById(programId)
  if (!program) return null
  for (let i = 0; i < program.stages.length; i++) {
    const step = program.stages[i].steps.find((s) => s.id === stepId)
    if (step) return { program, stageIndex: i, step }
  }
  return null
}
