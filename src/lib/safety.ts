// Crisis screening and country-specific help lines.
//
// RELEASE NOTE: crisis numbers change. Re-verify every number below before each release.
// The screener is simple phrase matching: it will miss some messages and flag some harmless ones.
// That is why the app never presents itself as a crisis service and help is always one tap away.

export const CRISIS_PHRASES = [
  'kill myself', 'killing myself', 'suicide', 'suicidal', 'end my life', 'ending my life',
  'want to die', 'wanna die', 'better off dead', 'better off without me', 'no reason to live',
  'not worth living', "don't want to be alive", 'dont want to be alive', "don't want to live",
  'dont want to live', 'self harm', 'self-harm', 'selfharm', 'hurt myself', 'hurting myself',
  'cut myself', 'cutting myself', 'end it all', 'take my own life', 'overdose',
  // Roman Urdu, as commonly typed in Pakistan
  'khudkushi', 'khud kushi', 'mar jana chahta', 'mar jana chahti', 'marna chahta', 'marna chahti',
  'jeena nahi chahta', 'jeena nahi chahti', 'zindagi khatam',
]

export function isCrisis(text: string): boolean {
  const t = text.toLowerCase().replace(/[’‘]/g, "'")
  return CRISIS_PHRASES.some((p) => t.includes(p))
}

export interface HelpLine {
  name: string
  detail: string
  phone?: string // dialable
  display?: string
  url?: string
}

export interface CountryHelp {
  code: string
  name: string
  emergency: HelpLine[]
  support: HelpLine[]
  therapy: HelpLine[]
}

const FIND_A_HELPLINE: HelpLine = { name: 'Find a Helpline', detail: 'Free, confidential helplines in your country', url: 'https://findahelpline.com' }

export const COUNTRIES: CountryHelp[] = [
  {
    code: 'PK', name: 'Pakistan',
    emergency: [
      { name: 'Rescue 1122', detail: 'Emergency rescue and ambulance (most provinces)', phone: '1122', display: '1122' },
      { name: 'Police', detail: 'Police emergency', phone: '15', display: '15' },
      { name: 'Edhi Ambulance', detail: 'Ambulance service', phone: '115', display: '115' },
    ],
    support: [
      { name: 'Umang Pakistan', detail: 'Mental health helpline (check hours before relying on it)', phone: '+923117786264', display: '0311 7786264' },
      FIND_A_HELPLINE,
    ],
    therapy: [
      { name: 'Your doctor or a psychiatry department', detail: 'Many public and teaching hospitals have psychiatry and psychology services. Ask for CBT for social anxiety.' },
    ],
  },
  {
    code: 'IN', name: 'India',
    emergency: [{ name: 'Emergency', detail: 'National emergency number', phone: '112', display: '112' }],
    support: [{ name: 'Tele-MANAS', detail: 'Government mental health helpline, 24/7', phone: '14416', display: '14416' }, FIND_A_HELPLINE],
    therapy: [],
  },
  {
    code: 'US', name: 'United States',
    emergency: [{ name: 'Emergency', detail: 'Police, fire, ambulance', phone: '911', display: '911' }],
    support: [
      { name: '988 Suicide & Crisis Lifeline', detail: 'Call or text 988, 24/7', phone: '988', display: '988', url: 'https://988lifeline.org' },
      FIND_A_HELPLINE,
    ],
    therapy: [
      { name: 'Find a CBT therapist', detail: 'Association for Behavioral and Cognitive Therapies', url: 'https://www.findcbt.org' },
      { name: 'ADAA: Find help', detail: 'Anxiety & Depression Association of America', url: 'https://adaa.org/find-help' },
    ],
  },
  {
    code: 'GB', name: 'United Kingdom',
    emergency: [{ name: 'Emergency', detail: 'Police, fire, ambulance', phone: '999', display: '999' }],
    support: [
      { name: 'Samaritans', detail: 'Free, 24/7', phone: '116123', display: '116 123', url: 'https://www.samaritans.org' },
      FIND_A_HELPLINE,
    ],
    therapy: [
      { name: 'NHS Talking Therapies', detail: 'Free CBT in England; you can refer yourself', url: 'https://www.nhs.uk/mental-health/talking-therapies-medicine-treatments/talking-therapies-and-counselling/nhs-talking-therapies/' },
    ],
  },
  {
    code: 'IE', name: 'Ireland',
    emergency: [{ name: 'Emergency', detail: 'Police, fire, ambulance', phone: '112', display: '112 or 999' }],
    support: [{ name: 'Samaritans', detail: 'Free, 24/7', phone: '116123', display: '116 123' }, FIND_A_HELPLINE],
    therapy: [],
  },
  {
    code: 'CA', name: 'Canada',
    emergency: [{ name: 'Emergency', detail: 'Police, fire, ambulance', phone: '911', display: '911' }],
    support: [{ name: '9-8-8 Suicide Crisis Helpline', detail: 'Call or text 988, 24/7', phone: '988', display: '988' }, FIND_A_HELPLINE],
    therapy: [],
  },
  {
    code: 'AU', name: 'Australia',
    emergency: [{ name: 'Emergency', detail: 'Police, fire, ambulance', phone: '000', display: '000' }],
    support: [{ name: 'Lifeline', detail: '24/7 crisis support', phone: '131114', display: '13 11 14' }, FIND_A_HELPLINE],
    therapy: [],
  },
]

export const OTHER_COUNTRY: CountryHelp = {
  code: 'OTHER', name: 'Another country',
  emergency: [{ name: 'Your local emergency number', detail: 'For example 112 across Europe and on most mobile phones' }],
  support: [FIND_A_HELPLINE],
  therapy: [],
}

const TIMEZONES: Record<string, string> = {
  'Asia/Karachi': 'PK', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Europe/London': 'GB', 'Europe/Dublin': 'IE',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA',
  'America/Halifax': 'CA', 'America/St_Johns': 'CA', 'America/Regina': 'CA',
}

/** Best guess from the device's time zone, then its language region. Users can change it in Settings. */
export function detectCountry(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (TIMEZONES[tz]) return TIMEZONES[tz]
    if (tz.startsWith('Australia/')) return 'AU'
    if (tz.startsWith('America/') || tz.startsWith('US/')) return 'US'
  } catch { /* ignore */ }
  const region = (navigator.language.split('-')[1] ?? '').toUpperCase()
  return COUNTRIES.some((c) => c.code === region) ? region : 'OTHER'
}

export function helpFor(setting: string): CountryHelp {
  const code = setting === 'auto' ? detectCountry() : setting
  return COUNTRIES.find((c) => c.code === code) ?? OTHER_COUNTRY
}

export function crisisMessage(country: CountryHelp): string {
  const label = (l: HelpLine) => (!l.display || l.name.includes(l.display) ? l.name : `${l.name}: ${l.display}`)
  const emergency = country.emergency.map(label).join(', ')
  const support = country.support.filter((s) => s.display).map(label).join(', ')
  return [
    'I’m really glad you told me. What you’re describing sounds serious, and you deserve support from a real person right now. This app can’t keep you safe on its own.',
    `If you might act on these thoughts or you’re in danger, call emergency services now (${emergency}).`,
    support ? `You can also talk to someone at ${support}.` : 'findahelpline.com lists free, confidential helplines in your country.',
    'If you can, tell someone you trust how you’re feeling. You don’t have to go through this alone.',
  ].join('\n\n')
}
