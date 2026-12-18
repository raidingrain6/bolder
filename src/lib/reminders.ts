// Gentle reminders.
//
// Honest limits of the web: a page can't reliably wake itself up at a set time when it's closed
// without a push server. So Bolder offers two things:
//  1. A daily calendar reminder (.ics) the user adds to their phone's calendar. This always works.
//  2. While the app is open or in the background, a local notification at the chosen time if
//     today's plan isn't finished. Never guilt-tripping, and never more than one a day.

import { planDoneCount } from './engines'
import { getData, scopedKey } from './store'
import { dayKey } from './util'

const MESSAGES = [
  'Your small step for today is ready whenever you are.',
  'Five minutes of practice today? Trying counts.',
  'A tiny bit of courage today adds up. Your plan is waiting.',
  'No pressure. If you have a moment, today’s step is a small one.',
  'Ready for one small experiment today?',
]

let timer: number | undefined

export function scheduleReminderCheck(): void {
  window.clearTimeout(timer)
  const { profile } = getData()
  if (!profile.remindersEnabled) return
  const [h, m] = profile.reminderTime.split(':').map(Number)
  const now = new Date()
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m)
  if (target <= now) target.setDate(target.getDate() + 1)
  timer = window.setTimeout(async () => {
    await maybeNotify()
    scheduleReminderCheck()
  }, Math.min(target.getTime() - now.getTime(), 2 ** 31 - 1))
}

async function maybeNotify(): Promise<void> {
  const d = getData()
  const key = dayKey()
  const lastKey = localStorage.getItem(scopedKey('lastReminder'))
  if (lastKey === key) return
  const plan = d.plans[key]
  if (plan && planDoneCount(plan) >= 2) return
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  localStorage.setItem(scopedKey('lastReminder'), key)
  const body = MESSAGES[new Date().getDate() % MESSAGES.length]
  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg) await reg.showNotification('Bolder', { body, icon: '/icons/icon-192.png', tag: 'daily' })
  else new Notification('Bolder', { body })
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  return (await Notification.requestPermission()) === 'granted'
}

/** A repeating daily calendar event at the chosen time. Works on every phone. */
export function downloadCalendarReminder(time: string): void {
  const [h, m] = time.split(':')
  const now = new Date()
  const start = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}T${h.padStart(2, '0')}${m.padStart(2, '0')}00`
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bolder//Daily practice//EN', 'BEGIN:VEVENT',
    `UID:bolder-daily-${Date.now()}@bolder.app`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
    `DTSTART:${start}`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY', 'SUMMARY:Bolder: one small step',
    `DESCRIPTION:${location.origin}`, 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Bolder: one small step', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'bolder-reminder.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
