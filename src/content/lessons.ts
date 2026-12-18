import type { EvidenceLevel } from '../lib/types'
import { sources, type Citation } from './citations'

export type LessonCategory = 'foundations' | 'mindset' | 'skills' | 'wellbeing'

export const CATEGORY_TITLES: Record<LessonCategory, string> = {
  foundations: 'Foundations',
  mindset: 'Mindset',
  skills: 'Skills',
  wellbeing: 'Wellbeing',
}

export interface Lesson {
  id: string
  category: LessonCategory
  title: string
  subtitle: string
  minutes: number
  icon: string
  sections: { heading: string; body: string }[]
  takeaway: string
  tryThis: string
  evidence: EvidenceLevel
  sources: Citation[]
}

export const LESSONS: Lesson[] = [
  {
    id: 'what-is-social-anxiety', category: 'foundations', icon: '🧭', minutes: 3,
    title: 'What social anxiety is (and isn’t)',
    subtitle: 'Common, understandable, and very workable',
    sections: [
      { heading: 'A very human fear', body: 'Social anxiety is a strong fear of being judged, embarrassed or rejected by other people. Almost everyone feels it sometimes. For some people it becomes intense enough to shape daily choices: skipping classes, staying quiet in meetings, avoiding calls. In large US surveys, around 12% of people met criteria for social anxiety disorder at some point in their lives, which makes it one of the most common anxiety problems.' },
      { heading: 'What keeps it going', body: 'The most widely used model (Clark & Wells, 1995) describes a loop. In a social situation you predict something bad (“they’ll think I’m boring”). Your attention turns inward to how you feel and how you might look. You use “safety behaviours” such as avoiding eye contact or rehearsing sentences. Afterwards you replay the moment looking for mistakes. Each step makes the fear feel more true, even when nothing bad happened.' },
      { heading: 'It is not a flaw in your character', body: 'Shyness and social anxiety are not weakness, rudeness or a lack of intelligence. They are learned patterns of prediction and protection, and patterns can change. CBT built on this model is the best-supported psychological treatment for social anxiety.' },
    ],
    takeaway: 'Social anxiety is a loop of predictions, self-focus, safety behaviours and replaying. Loops can be interrupted.',
    tryThis: 'Next time you feel socially anxious, name which part of the loop you notice first: a prediction, self-focus, a safety behaviour or replaying.',
    evidence: 'strong',
    sources: sources('clarkWells1995', 'kessler2005', 'stein2008', 'mayoWilson2014'),
  },
  {
    id: 'avoidance-trap', category: 'foundations', icon: '🔁', minutes: 3,
    title: 'Why avoidance makes anxiety worse',
    subtitle: 'The relief that keeps you stuck',
    sections: [
      { heading: 'Relief is a powerful teacher', body: 'When you avoid something scary, anxiety drops right away. That relief teaches your brain that avoiding worked, so next time the urge to avoid is stronger. Over months, the list of avoided situations can grow.' },
      { heading: 'Avoidance hides the evidence', body: 'If you never stay in the situation, you never find out what would actually have happened. The feared outcome stays untested, so the fear stays believable.' },
      { heading: 'Subtle avoidance counts too', body: 'Going but staying silent, looking at your phone, or leaving early are quieter forms of avoidance. Researchers call them safety behaviours. They make the moment feel safer but stop you learning that you were safe anyway.' },
    ],
    takeaway: 'Avoidance brings quick relief and long-term growth of fear. Small, planned approach steps reverse it.',
    tryThis: 'List two things you avoided this week, big or small. Pick the easier one as a future challenge.',
    evidence: 'strong',
    sources: sources('clarkWells1995', 'hofmann2007', 'wells1995'),
  },
  {
    id: 'exposure', category: 'foundations', icon: '🧪', minutes: 4,
    title: 'How exposure changes what your brain expects',
    subtitle: 'Small experiments, real learning',
    sections: [
      { heading: 'Exposure is an experiment', body: 'Exposure means gradually and deliberately facing situations you fear. Modern research describes it as new learning (Craske et al., 2014). The old fear memory isn’t erased. You build a new memory, “I did it and it was okay”, that competes with the old one. With practice, the new memory wins more often.' },
      { heading: 'Surprise drives learning', body: 'Learning is strongest when reality differs from what you predicted. That is why Bolder asks for a prediction before each challenge and what actually happened afterwards. You don’t need your anxiety to drop during a challenge for it to work. What matters is staying in the situation and noticing the gap between prediction and reality.' },
      { heading: 'Step by step', body: 'Exposure works best gradually: start where the challenge feels hard but doable, repeat it, then step up. Vary the situations, so the learning spreads beyond one place or person.' },
    ],
    takeaway: 'Each challenge is an experiment: predict, do it, compare. The comparison is where the learning happens.',
    tryThis: 'Before your next challenge, write down exactly what you fear will happen and how sure you are (0–100%).',
    evidence: 'strong',
    sources: sources('craske2014', 'hope2010', 'clark2006'),
  },
  {
    id: 'confidence-action', category: 'foundations', icon: '🌱', minutes: 3,
    title: 'Building confidence through action',
    subtitle: 'Confidence usually comes after the action, not before',
    sections: [
      { heading: 'Waiting to feel ready', body: 'Many people wait to feel confident before they act. In practice, confidence mostly grows from experience. Each time you act despite nerves, you collect evidence that you can cope.' },
      { heading: 'Willing, not fearless', body: 'Acceptance and Commitment Therapy (ACT) calls this willingness: making room for anxiety while you do what matters to you. You don’t need to get rid of the feeling first.' },
      { heading: 'Count the attempts', body: 'Bolder counts attempts, not outcomes, because attempts are the part you control. A conversation that felt clumsy still counts as practice.' },
    ],
    takeaway: 'Act first, and let confidence catch up. Anxiety can come along for the ride.',
    tryThis: 'Do one tiny thing today while saying to yourself: “I can feel nervous and still do this.”',
    evidence: 'moderate',
    sources: sources('hayes2006', 'harris2009', 'craske2014'),
  },
  {
    id: 'habits', category: 'foundations', icon: '🗓️', minutes: 3,
    title: 'How habits form',
    subtitle: 'Small, consistent and planned',
    sections: [
      { heading: 'It takes longer than 21 days', body: 'A popular myth says habits take 21 days. In one real-world study (Lally et al., 2010), the median time to reach automaticity was about 66 days, ranging from 18 to 254. Missing one day did not derail the process.' },
      { heading: 'If–then plans', body: '“If it’s 6 pm, then I’ll open Bolder and do my challenge” is called an implementation intention. Across nearly a hundred studies, if–then plans helped people follow through on their goals (Gollwitzer & Sheeran, 2006).' },
      { heading: 'Make it tiny', body: 'Practical habit writers (Fogg; Clear) suggest starting so small it feels almost too easy, and attaching the new behaviour to an existing routine. These are useful ideas from popular books rather than settled science, but they match the research on cues and repetition (Wood & Rünger, 2016).' },
    ],
    takeaway: 'Plan when and where, keep it small, and expect it to take weeks. Missing a day is normal.',
    tryThis: 'Finish this sentence: “After I ________, I will do my Bolder step.”',
    evidence: 'strong',
    sources: sources('lally2010', 'gollwitzer2006', 'woodRunger2016', 'fogg2019', 'clear2018'),
  },
  {
    id: 'negative-thinking', category: 'foundations', icon: '🧠', minutes: 4,
    title: 'Overcoming negative thinking',
    subtitle: 'Thoughts are guesses, not facts',
    sections: [
      { heading: 'Automatic thoughts', body: 'In social situations, quick thoughts pop up: “I’m boring”, “They noticed my hands shaking”. Cognitive therapy (Beck et al., 1979) calls them automatic thoughts. They feel true because they arrive fast and with emotion.' },
      { heading: 'Thinking traps', body: 'Some patterns show up a lot in social anxiety: mind reading (knowing what others think), fortune telling (predicting the worst), catastrophising, and labelling yourself. Naming the trap creates a little distance from it.' },
      { heading: 'Weigh the evidence', body: 'A thought record helps you look at a thought like a detective: what supports it, what doesn’t, and what a more balanced thought would be. The goal is accuracy, not forced positivity.' },
    ],
    takeaway: 'Catch the thought, name the trap, check the evidence, write a balanced version.',
    tryThis: 'Open the Journal and complete one thought record about a recent social moment.',
    evidence: 'strong',
    sources: sources('beck1979', 'burns1980', 'clarkWells1995'),
  },
  {
    id: 'overthinking', category: 'foundations', icon: '🌀', minutes: 3,
    title: 'How to stop overthinking social interactions',
    subtitle: 'Breaking the post-event replay',
    sections: [
      { heading: 'The replay', body: 'After a social event, many people replay it in detail, focusing on what went wrong. Researchers call this post-event processing. It is linked to keeping social anxiety going, because the memory gets more negative with each replay (Brozovich & Heimberg, 2008).' },
      { heading: 'Notice, name, move', body: 'When you catch yourself replaying, name it: “I’m replaying again.” Then move your attention to something in front of you. You can also schedule 10 minutes of “review time” and postpone the replay until then.' },
      { heading: 'Review with balance', body: 'If you do review, include the neutral and good parts, and what others probably noticed. They are often thinking about their own part of the conversation, not yours.' },
    ],
    takeaway: 'Replaying feels like problem-solving but usually feeds anxiety. Notice it, name it, and redirect.',
    tryThis: 'Next time you replay a conversation, write down three things that went fine.',
    evidence: 'moderate',
    sources: sources('brozovich2008', 'clarkWells1995', 'wellsPapageorgiou1998'),
  },
  {
    id: 'safety-behaviours', category: 'foundations', icon: '🛡️', minutes: 3,
    title: 'Safety behaviours: the hidden trap',
    subtitle: 'Why “playing it safe” keeps fear alive',
    sections: [
      { heading: 'What they are', body: 'Safety behaviours are things you do to prevent a feared outcome: rehearsing sentences, avoiding eye contact, holding a cup to hide shaking hands, staying quiet.' },
      { heading: 'Why they backfire', body: 'Experiments found that dropping safety behaviours reduced anxiety and negative beliefs more than exposure alone (Wells et al., 1995; McManus et al., 2008). Some safety behaviours, like over-rehearsing, can also make you seem less warm, which you then read as rejection.' },
      { heading: 'Drop one at a time', body: 'Each Bolder challenge suggests one safety behaviour to experiment with dropping. Try one, and notice what happens.' },
    ],
    takeaway: 'Safety behaviours steal credit for your safety. Drop them one at a time to see what is really true.',
    tryThis: 'Pick one safety behaviour you rely on and drop it once this week.',
    evidence: 'strong',
    sources: sources('wells1995', 'mcmanus2008', 'clarkWells1995'),
  },
  {
    id: 'spotlight', category: 'mindset', icon: '🔦', minutes: 2,
    title: 'The spotlight effect',
    subtitle: 'People notice you less than you think',
    sections: [
      { heading: 'The T-shirt study', body: 'In one experiment, students wore an embarrassing T-shirt into a room. They guessed about half the people would notice. In reality, about a quarter did (Gilovich et al., 2000).' },
      { heading: 'The illusion of transparency', body: 'We also overestimate how visible our nerves are. In one study, simply learning about this effect helped speakers feel and appear calmer (Savitsky & Gilovich, 2003).' },
    ],
    takeaway: 'You are the main character in your own story, and a background character in everyone else’s.',
    tryThis: 'In your next challenge, guess how many people will notice you. Then count.',
    evidence: 'moderate',
    sources: sources('gilovich2000', 'gilovich1998', 'savitsky2003'),
  },
  {
    id: 'liking-gap', category: 'mindset', icon: '💛', minutes: 2,
    title: 'The liking gap',
    subtitle: 'They probably liked you more than you think',
    sections: [
      { heading: 'Underestimating ourselves', body: 'After conversations between strangers, people consistently underestimated how much their partner liked them and enjoyed the conversation (Boothby et al., 2018). The gap was there even in longer conversations.' },
      { heading: 'Strangers are nicer than expected', body: 'People also predict that talking to strangers will be awkward and unpleasant, yet in studies they usually enjoyed it more than expected (Epley & Schroeder, 2014; Sandstrom & Dunn, 2014).' },
    ],
    takeaway: 'Your “that went badly” is a biased estimate. The other person likely enjoyed it more than you think.',
    tryThis: 'After your next conversation, rate how much you think they liked you, then add a point.',
    evidence: 'moderate',
    sources: sources('boothby2018', 'epley2014', 'sandstrom2014'),
  },
  {
    id: 'self-compassion', category: 'mindset', icon: '🤲', minutes: 3,
    title: 'Self-compassion, not self-criticism',
    subtitle: 'Kindness that keeps you going',
    sections: [
      { heading: 'Three parts', body: 'Kristin Neff describes self-compassion as mindfulness (noticing pain without exaggerating it), common humanity (remembering everyone struggles) and self-kindness (treating yourself like a friend).' },
      { heading: 'Not letting yourself off the hook', body: 'Self-compassion is not excuse-making. In experiments, people who responded to a failure with self-compassion were more motivated to improve than people who were simply reassured (Breines & Chen, 2012).' },
    ],
    takeaway: 'Talk to yourself after a hard moment the way you would talk to a friend.',
    tryThis: 'After your next awkward moment, put a hand on your chest and say: “That was hard. Everyone has moments like this.”',
    evidence: 'moderate',
    sources: sources('neff2003', 'neffGermer2013', 'breines2012'),
  },
  {
    id: 'defusion', category: 'mindset', icon: '☁️', minutes: 3,
    title: 'Thoughts are just thoughts',
    subtitle: 'Unhooking with ACT defusion',
    sections: [
      { heading: 'Fused vs defused', body: 'When you are “fused” with a thought like “I’m awkward”, it feels like a fact. Defusion techniques help you see it as words passing through your mind.' },
      { heading: 'Try it', body: 'Add “I’m having the thought that…” in front of it. Or say the thought slowly in a silly voice. In a small experiment, repeating a negative self-word rapidly for 30 seconds reduced its believability and discomfort (Masuda et al., 2004).' },
    ],
    takeaway: 'You don’t have to argue with every thought. You can just notice it and keep going.',
    tryThis: 'Today, catch one self-critical thought and add “I notice I’m having the thought that…”',
    evidence: 'moderate',
    sources: sources('hayes2006', 'masuda2004', 'harris2009'),
  },
  {
    id: 'attention-outward', category: 'skills', icon: '🎯', minutes: 2,
    title: 'Turn your attention outward',
    subtitle: 'Less self-monitoring, more curiosity',
    sections: [
      { heading: 'The self-focus trap', body: 'Socially anxious people tend to monitor themselves closely: their voice, face and words. This makes anxiety stronger and leaves less attention for the conversation.' },
      { heading: 'Get curious', body: 'In an experiment, focusing attention outward reduced anxiety and negative beliefs compared with self-focus (Wells & Papageorgiou, 1998). Try noticing their face, words and surroundings, and get curious about them.' },
    ],
    takeaway: 'Put your attention on the other person. It reduces anxiety and makes you a better listener.',
    tryThis: 'In your next conversation, try to notice three details about the other person.',
    evidence: 'moderate',
    sources: sources('wellsPapageorgiou1998', 'clarkWells1995'),
  },
  {
    id: 'values', category: 'mindset', icon: '🧭', minutes: 3,
    title: 'Your why: values',
    subtitle: 'Doing hard things for things that matter',
    sections: [
      { heading: 'Values, not goals', body: 'In ACT, values are directions you care about, like being a good friend, learning, or contributing. They give you a reason to do uncomfortable things.' },
      { heading: 'Values make discomfort meaningful', body: 'When a challenge connects to something you care about, the anxiety becomes the cost of something worthwhile instead of pointless suffering.' },
    ],
    takeaway: 'Connect each challenge to something you care about. It makes the discomfort worth it.',
    tryThis: 'Write one sentence: “Social confidence matters to me because…”',
    evidence: 'moderate',
    sources: sources('hayes2006', 'harris2009'),
  },
  {
    id: 'growth-mindset', category: 'mindset', icon: '📈', minutes: 2,
    title: 'Shyness can change',
    subtitle: 'An honest look at growth mindset',
    sections: [
      { heading: 'What the research says', body: 'People who believe shyness can change are more likely to approach social situations than those who see it as fixed (Beer, 2002). Your beliefs about change matter.' },
      { heading: 'An honest caveat', body: 'Broader growth-mindset interventions have smaller effects than popular books suggest. Meta-analyses found modest effects, mainly for some groups (Sisk et al., 2018; Yeager et al., 2019). Believing you can change helps, but the practice is what does the work.' },
    ],
    takeaway: 'Social skills are learnable. Belief helps you start; practice does the rest.',
    tryThis: 'Think of one skill you were once bad at and are now okay at. Social confidence can work the same way.',
    evidence: 'moderate',
    sources: sources('beer2002', 'sisk2018', 'yeager2019'),
  },
  {
    id: 'setbacks', category: 'skills', icon: '🪜', minutes: 2,
    title: 'Handling setbacks',
    subtitle: 'Progress is not a straight line',
    sections: [
      { heading: 'Expect ups and downs', body: 'Anxiety varies with sleep, stress and many other things. A hard week doesn’t erase earlier learning. The old fear can come back in new places, and that is normal (Craske et al., 2014).' },
      { heading: 'Step back, not out', body: 'If something feels too hard, take a smaller step at the same level rather than stopping. Bolder automatically suggests an easier step when your recent challenges have been very hard.' },
    ],
    takeaway: 'Setbacks are part of the process. Make the next step smaller, not zero.',
    tryThis: 'If today is hard, choose the “smaller step” version of your challenge.',
    evidence: 'strong',
    sources: sources('craske2014', 'hope2010'),
  },
  {
    id: 'assertiveness', category: 'skills', icon: '✋', minutes: 3,
    title: 'Assertiveness basics',
    subtitle: 'Clear, kind and direct',
    sections: [
      { heading: 'Between passive and aggressive', body: 'Assertiveness means expressing your needs and views directly while respecting others. It is a learnable skill and a long-standing CBT technique, although the modern research base is smaller than it should be (Speed et al., 2018).' },
      { heading: 'A simple script', body: 'Describe the situation, say how you feel, ask for what you want: “When meetings run late, I get stressed about my bus. Could we end on time?”' },
    ],
    takeaway: 'You can be kind and clear at the same time.',
    tryThis: 'Use the script once this week for something small.',
    evidence: 'moderate',
    sources: sources('speed2018', 'hope2010'),
  },
  {
    id: 'seek-help', category: 'wellbeing', icon: '🩺', minutes: 3,
    title: 'When to seek professional help',
    subtitle: 'Self-help has limits, and that’s okay',
    sections: [
      { heading: 'Signs to reach out', body: 'Consider professional help if anxiety seriously affects your studies, work or relationships, if you avoid many situations, if you have panic attacks, feel low most days, rely on alcohol or drugs to cope, or have thoughts of harming yourself.' },
      { heading: 'Effective treatment exists', body: 'Clinical guidelines recommend individual CBT developed for social anxiety as a first-line treatment (NICE, 2013). Guided online CBT also has good evidence (Andersson et al., 2014). A doctor can also talk through whether medication might help.' },
      { heading: 'Bolder’s role', body: 'Bolder is a practice tool. It can’t diagnose, it isn’t monitored by clinicians, and it can’t respond to emergencies. It works well alongside therapy, not instead of it.' },
    ],
    takeaway: 'Reaching out is a strength. Professional help works, and it can work alongside this app.',
    tryThis: 'Open Settings › Get help to see support options for your country.',
    evidence: 'strong',
    sources: sources('nice2013', 'mayoWilson2014', 'andersson2014'),
  },
]

/** Curriculum order for the daily plan: foundations first. */
export const LESSON_ORDER: string[] = [
  'what-is-social-anxiety', 'avoidance-trap', 'exposure', 'spotlight', 'negative-thinking',
  'safety-behaviours', 'liking-gap', 'confidence-action', 'overthinking', 'self-compassion',
  'habits', 'attention-outward', 'defusion', 'values', 'growth-mindset', 'setbacks',
  'assertiveness', 'seek-help',
]

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id)
}
