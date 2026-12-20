import type { EvidenceLevel } from '../lib/types'
import { sources, type Citation } from './citations'

export interface Article { title: string; site: string; url: string }

export interface BreathPhase {
  label: string
  seconds: number
  scale: number // circle size at the end of this phase (0.55–1)
}

export interface CalmTool {
  id: string
  title: string
  subtitle: string
  icon: string
  kind: 'breath' | 'grounding' | 'steps'
  phases?: BreathPhase[]
  rounds?: number
  /** What the breathing looks like: a growing and shrinking orb, or a square traced side by side. */
  visual?: 'orb' | 'box'
  steps?: string[]
  science: string
  /** The same idea in everyday words, without study names. Shown first. */
  plain: string
  /** Articles for non-specialists. Research papers stay in `sources`. */
  articles: Article[]
  caution?: string
  evidence: EvidenceLevel
  sources: Citation[]
}

export const CALM_TOOLS: CalmTool[] = [
  {
    id: 'cyclic-sigh', title: 'Cyclic sighing', subtitle: 'Two in, one long out', icon: '🌬️', kind: 'breath',
    phases: [
      { label: 'Breathe in', seconds: 2.5, scale: 0.9 },
      { label: 'Sip in a little more', seconds: 1, scale: 1 },
      { label: 'Long breath out', seconds: 6, scale: 0.55 },
    ],
    rounds: 15,
    plain: 'A long, slow breath out seems to calm the body’s alarm system. In a month-long study, five minutes a day of this kind of breathing lifted people’s mood more than mindfulness alone. It’s one study, so think of it as promising, not proven.',
    articles: [{ title: '“Cyclic sighing” can help breathe away anxiety', site: 'Stanford Medicine', url: 'https://med.stanford.edu/news/insights/2023/02/cyclic-sighing-can-help-breathe-away-anxiety.html' }, { title: 'Breathing exercises for stress', site: 'NHS', url: 'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/' }],
    science: 'In a one-month trial comparing breathing practices, five minutes a day of cyclic sighing gave the biggest improvement in mood (Balban et al., 2023). It is one study in healthy adults, so treat it as promising rather than proven.',
    evidence: 'moderate', sources: sources('balban2023', 'zaccaro2018'),
  },
  {
    id: 'box-breathing', title: 'Box breathing', subtitle: '4 in, 4 hold, 4 out, 4 hold', icon: '⬜', kind: 'breath', visual: 'box',
    phases: [
      { label: 'Breathe in', seconds: 4, scale: 1 },
      { label: 'Hold', seconds: 4, scale: 1 },
      { label: 'Breathe out', seconds: 4, scale: 0.55 },
      { label: 'Hold', seconds: 4, scale: 0.55 },
    ],
    rounds: 6,
    plain: 'Slow, steady breathing is linked to a calmer body. Box breathing itself hasn’t been studied much, but counting gives an anxious mind something simple to hold on to, which is why it’s used so widely.',
    articles: [{ title: 'How box breathing can help you destress', site: 'Cleveland Clinic', url: 'https://health.clevelandclinic.org/box-breathing-benefits' }, { title: 'Breathing exercises for stress', site: 'NHS', url: 'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/' }],
    science: 'Slow breathing is linked to lower physiological arousal in general (Zaccaro et al., 2018). Box breathing itself has little direct research; it is widely used in clinical and high-stress settings because the counting gives your mind something to hold on to.',
    evidence: 'clinical', sources: sources('zaccaro2018'),
  },
  {
    id: 'grounding', title: '5-4-3-2-1 grounding', subtitle: 'Come back to your senses', icon: '✋', kind: 'grounding',
    steps: ['5 things you can see', '4 things you can feel', '3 things you can hear', '2 things you can smell', '1 thing you can taste'],
    plain: 'Anxiety pulls your attention into “what if” thoughts. Naming what your senses notice brings it back to the present. It’s widely used by therapists, though there’s little formal research on it.',
    articles: [{ title: '5-4-3-2-1 coping technique for anxiety', site: 'University of Rochester Medical Center', url: 'https://www.urmc.rochester.edu/behavioral-health-partners/bhp-blog/april-2018/5-4-3-2-1-coping-technique-for-anxiety' }],
    science: 'Grounding is a common clinical technique that moves attention from anxious thoughts to the present moment. It is widely used but has little controlled research behind it.',
    evidence: 'clinical', sources: [],
  },
  {
    id: 'defusion', title: 'Unhook from a thought', subtitle: 'ACT defusion', icon: '☁️', kind: 'steps',
    steps: [
      'Notice the thought that’s bothering you most. Say it in your head, e.g. “I’m going to embarrass myself.”',
      'Now add: “I’m having the thought that I’m going to embarrass myself.”',
      'Now add: “I notice I’m having the thought that…”',
      'Notice the small bit of distance. The thought is still there, but it’s words, not a command.',
      'Gently bring your attention back to what you’re doing.',
    ],
    plain: 'Thoughts feel like facts when we’re anxious. Putting a little distance between you and the thought (“I’m having the thought that…”) can make it feel less believable and less upsetting. It comes from Acceptance and Commitment Therapy (ACT).',
    articles: [{ title: 'Self-help CBT techniques', site: 'NHS Every Mind Matters', url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/' }],
    science: 'Defusion is a core ACT technique. In a small experiment, it reduced the believability and discomfort of negative self-relevant thoughts (Masuda et al., 2004). ACT overall has good evidence for anxiety (Hayes et al., 2006).',
    evidence: 'moderate', sources: sources('masuda2004', 'hayes2006'),
  },
  {
    id: 'leaves', title: 'Leaves on a stream', subtitle: 'Mindful noticing', icon: '🍃', kind: 'steps',
    steps: [
      'Close your eyes or soften your gaze. Imagine sitting beside a gentle stream.',
      'Leaves float past on the water.',
      'Each time a thought appears, place it on a leaf and watch it float away.',
      'If you get caught up in a thought, that’s okay. Notice, and put it on the next leaf.',
      'Continue for a minute or two, then open your eyes and notice the room.',
    ],
    plain: 'A mindfulness exercise for watching thoughts come and go without getting pulled along by them. Mindfulness practice has helped people with social anxiety handle their emotions better.',
    articles: [{ title: 'Mindfulness', site: 'NHS', url: 'https://www.nhs.uk/mental-health/self-help/tips-and-support/mindfulness/' }],
    science: 'A mindfulness and ACT exercise for watching thoughts without getting caught in them. Mindfulness-based programmes have improved emotion regulation in social anxiety (Goldin & Gross, 2010).',
    evidence: 'moderate', sources: sources('goldin2010', 'harris2009'),
  },
  {
    id: 'self-compassion', title: 'Self-compassion break', subtitle: 'Be on your own side', icon: '🤲', kind: 'steps',
    steps: [
      'Think of what’s hurting right now. Let yourself feel it a little.',
      'Say to yourself: “This is a moment of difficulty.” (mindfulness)',
      'Say: “Difficulty is part of life. Other people feel this too.” (common humanity)',
      'Put a hand on your chest or another comforting place.',
      'Say: “May I be kind to myself.” Or what you would say to a friend.',
    ],
    plain: 'Being kind to yourself when things are hard, instead of criticising yourself, is linked to less anxiety and better wellbeing. This short exercise comes from psychologist Kristin Neff.',
    articles: [{ title: 'Self-compassion break (guided exercise)', site: 'Self-Compassion Institute', url: 'https://self-compassion.org/exercises/exercise-2-self-compassion-break/' }],
    science: 'From Kristin Neff’s self-compassion research. The Mindful Self-Compassion programme improved self-compassion and wellbeing in a randomised trial (Neff & Germer, 2013).',
    evidence: 'moderate', sources: sources('neff2003', 'neffGermer2013'),
  },
  {
    id: 'ride-the-wave', title: 'Riding a wave of panic', subtitle: 'When anxiety spikes', icon: '🌊', kind: 'steps',
    steps: [
      'Name it: “This is anxiety. It is uncomfortable, and it is not dangerous.”',
      'Notice the sensations, like your heart, breath and heat, as if you were curious about them.',
      'Let them rise without fighting. Waves of anxiety peak and pass, often within minutes.',
      'Slow your breathing out, longer than your breath in.',
      'Stay where you are if you can. Leaving can teach your brain that you were in danger.',
    ],
    plain: 'Fighting panic or running away from it tends to make it stronger next time. Noticing the feelings, knowing they’re uncomfortable but not dangerous, and letting them pass is how CBT treats panic.',
    articles: [{ title: 'Panic disorder', site: 'NHS', url: 'https://www.nhs.uk/mental-health/conditions/panic-disorder/' }],
    science: 'Based on CBT approaches to panic: understanding sensations as harmless and not escaping. If you have chest pain, fainting or other worrying symptoms, or have never been checked by a doctor, seek medical help.',
    caution: 'If symptoms feel physically dangerous, or are new, get medical help.',
    evidence: 'clinical', sources: sources('craske2014'),
  },
  {
    id: 'cold-water', title: 'Cold water reset', subtitle: 'For very intense distress', icon: '💧', kind: 'steps',
    steps: [
      'Fill a bowl with cold water, or use a cold pack wrapped in a cloth.',
      'Hold your breath and put your face in the water, or hold the cold pack to your eyes and cheeks, for 15–30 seconds.',
      'Breathe normally afterwards. Repeat once if needed.',
    ],
    plain: 'Cold water on your face triggers a reflex that slows your heart rate, which can take the edge off very intense distress. It’s one of the crisis skills taught in Dialectical Behaviour Therapy (DBT).',
    articles: [{ title: 'Dialectical behavior therapy (DBT)', site: 'Cleveland Clinic', url: 'https://my.clevelandclinic.org/health/treatments/22838-dialectical-behavior-therapy-dbt' }],
    science: 'Part of the DBT “TIPP” skills (Linehan, 2015). Cold on the face activates the dive reflex, which slows the heart rate. It is a clinical skill with limited direct research.',
    caution: 'Don’t use this if you have a heart condition, low heart rate or an eating disorder, or without checking with a doctor if unsure.',
    evidence: 'clinical', sources: sources('linehan2015'),
  },
]

export const calmToolById = (id: string) => CALM_TOOLS.find((t) => t.id === id)
