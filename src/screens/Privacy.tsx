import { useEffect } from 'react'
import { Page } from '../components/ui'
import { KEEP_DAYS } from '../lib/calls/recordings'

const CONTACT = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() || 'hello@getbolder.app'
export const POLICY_DATE = '20 December 2026'

/**
 * The privacy policy. Every statement here describes what the code actually does; if the code
 * changes, this must change with it. It is a plain description, not legal advice.
 */
export function PrivacyPolicy() {
  return (
    <article className="stack prose">
      <h1>Privacy policy</h1>
      <p className="small faint">Last updated {POLICY_DATE}</p>
      <p>Bolder helps you practise social confidence. What you write here can be personal, so we keep as little as possible and protect what we keep. This page explains exactly what is stored, where, and for how long.</p>

      <h2>Your account</h2>
      <p>To create an account we store your email address and, if you give one, a name or nickname. If you choose a password, it is stored only as a secure hash by our account provider, Supabase; nobody at Bolder can read it. You can also sign in with a one-time code we email you, with no password at all.</p>
      <p>Sign-in and confirmation codes are emailed from noreply@getbolder.app through our email provider, Resend, which sees your email address and the message it delivers. We only email you codes and links you asked for: no newsletters or marketing.</p>
      <p>If you sign in with Google instead, Google shares your name, email address and profile picture link with us, and no password is stored. The app shows only your first name. We don’t receive anything else from your Google account.</p>

      <h2>Your app data</h2>
      <p>Your journal entries, fear ladder, challenge logs, ratings, programme progress, tree, coach conversation and settings are saved on your phone first, then copied to your account so they survive reinstalling or changing phones.</p>
      <p>They are stored in a Supabase database with rules that let only your own signed-in account read or change them. Data is encrypted in transit (HTTPS) and at rest by Supabase. If you added your own Anthropic API key, it stays on your phone and is never uploaded.</p>

      <h2>Practice partner calls</h2>
      <ul>
        <li>Your partner sees only a random nickname and hears your voice (changed, if you choose). They never see your name, email or location.</li>
        <li>Audio is passed through a relay run by Metered so that neither phone learns the other’s network address. The relay forwards the audio; it does not store it.</li>
        <li>To find a partner, the app uses PeerJS’s public matching server, which sees only a random connection code, not who you are.</li>
        <li>Every call is recorded on both phones, as both people are told before the call. Each phone uploads its recording to a private storage area that no user can open, including you. Recordings are deleted automatically after {KEEP_DAYS} days.</li>
        <li>If a call is reported, its recordings are kept until the report is reviewed, and only a Bolder moderator can listen to them.</li>
      </ul>

      <h2>Reports</h2>
      <p>A report stores the call it’s about, the reasons you picked, anything you wrote, and your account, so we can follow up. The person you report is not told who reported them.</p>

      <h2>The AI coach</h2>
      <p>The on-device coach runs on your phone and sends nothing. If you switch on the Claude coach, your messages and a short summary of your progress are sent to Anthropic to generate replies. Crisis messages are never sent; they’re handled on your phone.</p>

      <h2>What we don’t do</h2>
      <ul>
        <li>No advertising, no selling or sharing your data, no tracking across other apps or websites.</li>
        <li>No analytics on what you write.</li>
      </ul>

      <h2>Deleting your data</h2>
      <p>Settings → Account → Delete my account removes your account, your app data and your call recordings straight away. The only exception is a recording from a call that was reported: it is kept until the report is reviewed, without your account attached.</p>

      <h2>Age</h2>
      <p>Practice partner calls are for adults (18+) only.</p>

      <h2>Not a medical service</h2>
      <p>Bolder is a self-help tool, not therapy or medical care. If you’re struggling, please reach out to a professional or a crisis line (Settings → Get help).</p>

      <h2>Contact</h2>
      <p>{CONTACT ? <>Questions or requests: <a href={`mailto:${CONTACT}`}>{CONTACT}</a></> : 'Contact details for privacy questions will be added here.'}</p>
    </article>
  )
}

export function PrivacyScreen() {
  return <Page title="Privacy"><PrivacyPolicy /></Page>
}

/** The policy on its own public page (getbolder.app/privacy), for links from outside the app. */
export function PublicPrivacyPage() {
  useEffect(() => { document.title = 'Privacy policy · Bolder' }, [])
  return (
    <main className="screen public-page">
      <PrivacyPolicy />
      <p><a href="/">Open Bolder</a></p>
    </main>
  )
}
