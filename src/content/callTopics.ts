// What two practice partners can rehearse together. Role-play ("behavioural rehearsal") is a
// standard part of CBT for social anxiety, especially in groups. Prompts give both people
// something concrete to do, so nobody has to invent small talk with a stranger.

export interface CallTopic { id: string; title: string; icon: string; summary: string; prompts: string[] }

export const CALL_TOPICS: CallTopic[] = [
  {
    id: 'phone', title: 'Phone calls', icon: '📞', summary: 'Rehearse calls you’ve been putting off.',
    prompts: [
      'One of you calls a pizza place and orders. The other plays the restaurant. Then swap.',
      'Call a clinic to book an appointment. The receptionist asks for a time that doesn’t suit you.',
      'Call a shop to ask whether something is in stock. The shop assistant doesn’t understand at first.',
      'Leave a short voicemail for a teacher or manager. The other person listens and says what came across.',
      'Talk about your own phone fears for two minutes each: what you predict will happen, and what usually happens.',
    ],
  },
  {
    id: 'smalltalk', title: 'Small talk', icon: '💬', summary: 'Practise keeping a light conversation going.',
    prompts: [
      'Introduce yourselves with your nicknames. Ask one open question each (“What’s something you enjoyed this week?”).',
      'Talk about a film, game or book you like. The listener asks two follow-up questions.',
      'Pretend you’ve just met at a wedding or family event. Keep it going for three minutes.',
      'Each share one small thing that went well today.',
      'Practise ending a conversation politely: “It was nice talking, I’m going to get some food.”',
    ],
  },
  {
    id: 'speakup', title: 'Speaking up', icon: '🙋', summary: 'Asking questions and giving your view.',
    prompts: [
      'One of you is the teacher explaining something. The other interrupts politely to ask a question.',
      'Each give a one-minute opinion on something simple (best food, best season). The other just listens.',
      'Practise disagreeing kindly: “I see it a bit differently…”',
      'Ask for clarification: “Sorry, could you explain that part again?”',
    ],
  },
  {
    id: 'sayingno', title: 'Saying no', icon: '✋', summary: 'Polite, clear refusals and requests.',
    prompts: [
      'A friend asks to borrow money. Say no kindly without a long excuse.',
      'Someone asks you to do extra work this weekend. Practise “I can’t this time.”',
      'Return something to a shop and ask for a refund.',
      'Ask someone to repeat their name because you didn’t catch it.',
    ],
  },
  {
    id: 'presenting', title: 'Presenting', icon: '🎤', summary: 'Short talks to a friendly listener.',
    prompts: [
      'Each give a 60-second talk about your favourite place. The listener says one thing they liked.',
      'Explain how to make your favourite tea or snack, step by step.',
      'Practise the first 30 seconds of a real presentation you have coming up.',
    ],
  },
]

export const callTopicById = (id: string) => CALL_TOPICS.find((t) => t.id === id)
