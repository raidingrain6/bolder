// Core domain types. Everything is plain JSON so it can live in localStorage and be exported.

export type Domain =
  | 'presence' | 'smallTalk' | 'conversation' | 'assertiveness' | 'groups'
  | 'performance' | 'work' | 'dating' | 'friendship'

export const DOMAINS: Record<Domain, { title: string; icon: string }> = {
  presence: { title: 'Being seen', icon: '👀' },
  smallTalk: { title: 'Small talk', icon: '💬' },
  conversation: { title: 'Conversation', icon: '🗣️' },
  assertiveness: { title: 'Assertiveness', icon: '✋' },
  groups: { title: 'Groups', icon: '👥' },
  performance: { title: 'Speaking up', icon: '🎤' },
  work: { title: 'Work & study', icon: '💼' },
  dating: { title: 'Dating', icon: '💗' },
  friendship: { title: 'Friendship', icon: '🤝' },
}

export type Goal =
  | 'strangers' | 'conversations' | 'judgment' | 'assertive' | 'friends'
  | 'speaking' | 'dating' | 'work' | 'bounceBack'

export const GOALS: Record<Goal, { title: string; icon: string; domains: Domain[] }> = {
  strangers: { title: 'Feel easier talking to strangers', icon: '👋', domains: ['presence', 'smallTalk'] },
  conversations: { title: 'Have better conversations', icon: '💬', domains: ['conversation', 'smallTalk'] },
  judgment: { title: 'Worry less about being judged', icon: '🙈', domains: ['presence', 'performance'] },
  assertive: { title: 'Speak up for myself', icon: '✋', domains: ['assertiveness'] },
  friends: { title: 'Make new friends', icon: '🤝', domains: ['friendship', 'groups'] },
  speaking: { title: 'Speak in front of groups', icon: '🎤', domains: ['performance', 'groups'] },
  dating: { title: 'Feel confident dating', icon: '💗', domains: ['dating', 'conversation'] },
  work: { title: 'Be more confident at work or university', icon: '💼', domains: ['work', 'performance'] },
  bounceBack: { title: 'Recover faster after awkward moments', icon: '↩️', domains: ['conversation', 'presence'] },
}

export type Distortion =
  | 'mindReading' | 'fortuneTelling' | 'catastrophizing' | 'allOrNothing' | 'overgeneralization'
  | 'labeling' | 'shouldStatements' | 'discountingPositives' | 'emotionalReasoning' | 'personalization'

export const DISTORTIONS: Record<Distortion, { title: string; explanation: string; question: string }> = {
  mindReading: { title: 'Mind reading', explanation: 'Assuming you know what others think of you, usually something negative.', question: 'What would I need to see or hear to know what they actually thought?' },
  fortuneTelling: { title: 'Fortune telling', explanation: 'Predicting that things will go badly, as if it were a fact.', question: 'How often have my predictions like this come true in the past?' },
  catastrophizing: { title: 'Catastrophising', explanation: 'Treating an uncomfortable outcome as a disaster you could not cope with.', question: 'If the worst did happen, how would I cope? How will it matter in a month?' },
  allOrNothing: { title: 'All-or-nothing thinking', explanation: 'Seeing things as total success or total failure, with nothing in between.', question: 'What would a 6 out of 10 version of this look like?' },
  overgeneralization: { title: 'Overgeneralising', explanation: 'Treating one event as a never-ending pattern (“always”, “never”).', question: 'Can I think of even one exception?' },
  labeling: { title: 'Labelling', explanation: 'Calling yourself a name (“I’m so awkward”) instead of describing what happened.', question: 'What actually happened, described like a neutral observer?' },
  shouldStatements: { title: '“Should” statements', explanation: 'Rigid rules about how you must act, which set you up to feel you’ve failed.', question: 'Would I hold a friend to this rule?' },
  discountingPositives: { title: 'Discounting the positive', explanation: 'Dismissing things that went well as luck or politeness.', question: 'If a friend did this, would I say it “didn’t count”?' },
  emotionalReasoning: { title: 'Emotional reasoning', explanation: 'Believing that because you feel awkward, you must look awkward.', question: 'Is the feeling evidence, or is it just a feeling?' },
  personalization: { title: 'Personalising', explanation: 'Assuming you caused something that has many possible causes.', question: 'What else could explain what happened?' },
}

export type Emotion = 'anxious' | 'nervous' | 'embarrassed' | 'ashamed' | 'sad' | 'lonely' | 'frustrated' | 'angry' | 'overwhelmed'
export const EMOTIONS: Emotion[] = ['anxious', 'nervous', 'embarrassed', 'ashamed', 'sad', 'lonely', 'frustrated', 'angry', 'overwhelmed']

export type SafetyBehavior =
  | 'avoidEyeContact' | 'rehearse' | 'phone' | 'quiet' | 'keepShort'
  | 'hideHands' | 'nearExit' | 'monitor' | 'bringSomeone' | 'noOpinions'

export const SAFETY_BEHAVIORS: Record<SafetyBehavior, string> = {
  avoidEyeContact: 'Avoiding eye contact',
  rehearse: 'Rehearsing sentences in my head',
  phone: 'Looking at my phone',
  quiet: 'Speaking quietly',
  keepShort: 'Keeping it as short as possible',
  hideHands: 'Hiding my hands or face',
  nearExit: 'Staying near the exit',
  monitor: 'Watching how I come across',
  bringSomeone: 'Bringing someone to do the talking',
  noOpinions: 'Not sharing my opinions',
}

export type EvidenceLevel = 'strong' | 'moderate' | 'clinical' | 'practical'

export const EVIDENCE: Record<EvidenceLevel, { label: string; short: string; description: string }> = {
  strong: { label: 'Strong evidence', short: 'Strong', description: 'Multiple randomised trials or meta-analyses, or a clinical guideline recommendation.' },
  moderate: { label: 'Some evidence', short: 'Some', description: 'Individual studies, or effects that are modest or mixed.' },
  clinical: { label: 'Clinical practice', short: 'Clinical', description: 'Widely used by clinicians, with limited direct research on this exact technique.' },
  practical: { label: 'Practical tip', short: 'Tip', description: 'Common-sense guidance that has not been formally studied.' },
}

export type Outcome = 'didNotHappen' | 'partly' | 'happened'
export const OUTCOMES: Record<Outcome, string> = {
  didNotHappen: 'It didn’t happen',
  partly: 'Partly happened',
  happened: 'It happened',
}

// ---------- Stored records ----------

export interface Profile {
  name: string
  goals: Goal[]
  baselineAnxiety: number // 0–10
  baselineConfidence: number // 0–10
  remindersEnabled: boolean
  reminderTime: string // "HH:MM"
  intention: string
  createdAt: string
  unlockedLevel: number
  lastCelebratedLevel: number
}

export interface ExposureLog {
  id: string
  date: string
  ref: string // "ladder:L3-1" | "fear:<id>"
  title: string
  domain: Domain
  level: number
  prediction: string
  predictionConfidence: number // 0–100
  anxietyBefore: number // 0–10
  completed: boolean
  peakAnxiety: number
  anxietyAfter: number
  confidenceAfter: number
  whatHappened: string
  outcome: Outcome
  droppedSafety: SafetyBehavior[]
  learned: string
  xp: number
}

export interface ThoughtRecord {
  id: string
  date: string
  situation: string
  thought: string
  beliefBefore: number // 0–100
  emotion: Emotion
  intensityBefore: number // 0–100
  distortions: Distortion[]
  evidenceFor: string
  evidenceAgainst: string
  balancedThought: string
  beliefAfter: number
  intensityAfter: number
  outcome: string
}

export interface Fear {
  id: string
  createdAt: string
  title: string
  notes: string
  domain: Domain
  initialSuds: number // 0–100
  currentSuds: number
  timesPracticed: number
  mastered: boolean
}

export type PlanItem = 'lesson' | 'challenge' | 'reflection' | 'exercise' | 'conversation'
export const PLAN_ITEMS: PlanItem[] = ['lesson', 'challenge', 'reflection', 'exercise', 'conversation']

export interface DailyPlan {
  dayKey: string
  lessonId: string
  challengeRef: string
  challengeLevel: number
  reflectionId: string
  exerciseId: string
  conversationId: string
  done: Record<PlanItem, boolean>
  reflectionText: string
}

export interface CoachMessage {
  id: string
  date: string
  role: 'user' | 'assistant'
  text: string
  safety?: boolean
  source?: 'local' | 'cloud'
  /** On-device coach only: where a guided conversation is up to. */
  flow?: { id: 'menu' | 'prep' | 'reflect' | 'step' | 'small'; step: number; notes: Record<string, string> }
}

export interface CalmSession {
  id: string
  date: string
  toolId: string
  before?: number
  after?: number
}

export type ThemeMode = 'system' | 'light' | 'dark'
export type CoachMode = 'local' | 'cloud'
export type CoachModel = 'claude-haiku-5-5' | 'claude-sonnet-5-5' | 'claude-opus-5-5'

export interface Settings {
  theme: ThemeMode
  accent: string
  haptics: boolean
  reduceCelebrations: boolean
  country: string // ISO code or 'auto'
  coachMode: CoachMode
  cloudConsent: boolean
  coachModel: CoachModel
  ownApiKey: string // advanced, optional; stored only on this device
  /** Confirmed 18 or over and agreed to the call guidelines. */
  callsAgreed?: string
}

export interface PeerCallLog {
  id: string
  date: string
  topic: string
  seconds: number
  before?: number // anxiety 0–10
  after?: number
  reported?: boolean
}

/** The guided programme someone is following (one at a time). */
export interface ProgramState {
  id: string
  startedAt: string
  stage: number
  stageStartedAt: string
  /** Fear rating (0–100) of the programme's target situation, at the start and at each stage change. */
  checkins: { date: string; suds: number; stage: number }[]
  finishedAt?: string
}

export interface AppData {
  version: 1
  /** When this data last changed, so sync can tell which copy is newer. */
  updatedAt?: string
  onboarded: boolean
  profile: Profile
  logs: ExposureLog[]
  records: ThoughtRecord[]
  fears: Fear[]
  plans: Record<string, DailyPlan>
  coach: CoachMessage[]
  lessonsRead: Record<string, string>
  calm: CalmSession[]
  /** Practice calls with another Bolder user. Only a summary: recordings live in IndexedDB, for 7 days. */
  peerCalls?: PeerCallLog[]
  achievements: Record<string, string>
  settings: Settings
  program?: ProgramState
  pastPrograms?: ProgramState[]
}
