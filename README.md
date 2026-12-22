# Bolder: build social confidence, one small step at a time

**Live: [getbolder.app](https://getbolder.app)**. Open it on a phone, or on a computer where it runs inside a phone frame. Tap **Just look around** to try it with sample data, no account needed.

Bolder is an installable phone app (PWA) for people with shyness, social anxiety and fear of judgment. It turns the methods with the strongest research behind them (CBT for social anxiety, graded exposure, ACT, self-compassion) into a short daily practice: one lesson, one real-world challenge, one reflection, one confidence exercise and one conversation prompt.

> **Bolder is a self-help tool, not therapy.** It can't diagnose or treat any condition, and it never promises that anxiety will disappear. If anxiety seriously affects your life, please talk to a doctor or psychologist. Individual CBT for social anxiety is a first-line treatment (NICE CG159).

> Built for the **Banao Express** hackathon, 17–20 December 2026.

## Why it exists

Many people with social anxiety never get treatment, and in Pakistan therapists are scarce and expensive. Bolder puts the core of CBT for social anxiety in a pocket-sized, private, free tool that works offline, with local crisis lines.

## Features

| Feature | What it does | Evidence base |
|---|---|---|
| **Daily Confidence Plan** | 5 parts every day. Difficulty follows your ladder level; it steps back a level if 2 of the last 3 attempts were very hard. | Graded exposure, behavioural activation |
| **Exposure Ladder** | 10 levels × 4 challenges (40 total, including “social mishap” tests). Level N+1 unlocks after 2 *different* completed challenges at level N. | Hope et al. 2010; Craske et al. 2014 (inhibitory learning) |
| **Exposure log** | Predict → do → compare. Logs anxiety before/peak/after, prediction vs reality, safety behaviours dropped. Drafts survive closing the app. | Clark & Wells 1995; McManus et al. 2008 |
| **Fear Hierarchy** | Add your own situations with SUDS (0–100). Bolder orders them, maps them to ladder levels, and alternates your active fear into the daily plan. Suggests “mastered” after 3+ practices at SUDS ≤ 30. | Standard CBT fear hierarchy (Wolpe; Hope et al.) |
| **CBT Thought Journal** | 8-step thought record with thinking-trap suggestions from your own words, and re-rating at the end. | Beck 1979; Clark 2006 |
| **Conversation Trainer** | 13 topics (starting, keeping it going, questions, listening, small talk, eye contact, body language, storytelling, humour, groups, networking, dating, work), each tip labelled by evidence strength. | Mixed: labelled per tip |
| **AI Coach** | Private on-device coach (rule-based CBT/ACT responses) or, with consent, Claude Haiku 5.5. No false reassurance; crisis language is always handled on the phone first. | Prompted to use only established methods |
| **Calm Mode** | Cyclic sighing, box breathing, 5-4-3-2-1 grounding, ACT defusion, leaves on a stream, self-compassion break, riding a wave of panic, cold water (with cautions). | Balban et al. 2023; Hayes; Neff |
| **Education Library** | 18 short lessons, including the 7 required ones, each with an evidence label and references. | Cited per lesson |
| **Progress** | Charts for anxiety before/peak/after, predictions vs reality, challenges per week, confidence vs baseline. | |
| **Gentle gamification** | XP for effort (partial attempts count), levels, 19 achievements, streaks that survive a 1-day gap, weekly missions, monthly milestones, unlockable colours. Nothing is taken away for missing a day. | Ryan & Deci (autonomy); avoids loss-framing |

## Practice partner calls

A short anonymous voice call with someone else who is practising, with role-play prompts for the topic (phone calls, small talk, speaking up, saying no, presenting).

- **Waiting room:** lists everyone online with their nickname and topic. Tap **Call**; the other person gets **Pick up / Decline**. Shared through a Supabase Realtime presence channel, which carries only the nickname, the topic and an anonymous call-line id.

- **18+ only**, with guidelines and recording consent before the first call.
- **Anonymous:** random nicknames; audio goes through a TURN relay (`iceTransportPolicy: 'relay'`), so neither phone sees the other's IP address. Optional voice changer (deeper/higher).
- **Recorded on both phones.** With accounts on, each phone uploads its recording to a private Supabase bucket that users can upload to but never read; `api/cleanup.ts` deletes them after 7 days unless the call was reported. Reports go to the `reports` table. (Without accounts, recordings stay on the phone and reports are emailed to `VITE_REPORT_EMAIL`.)
- **Connect afterwards** only if both people offer; until then nothing personal is exchanged.
- Call set-up messages go through PeerJS's free public signalling server; there's no Bolder server holding call data.

Setup: create a free app at metered.ca, then set `METERED_APP` and either `METERED_API_KEY` or a fixed `METERED_TURN_USERNAME` / `METERED_TURN_PASSWORD` (server only). Without the relay, calls stay switched off (dev builds can test on one computer without it).

## Accounts and sync (Supabase)

Email code, email + password, or Google sign-in. App data is saved on the phone first, then copied to the account (newest change wins), so it survives reinstalling or a new phone. Your own Anthropic key is never uploaded.

| Table / bucket | Who can do what (row-level security) |
|---|---|
| `user_data` | each user reads and writes only their own row |
| `call_recordings` | users can add rows for themselves; nobody but the server can read them |
| `reports` | users can file a report; nobody but the server can read them |
| `call-recordings` bucket | users upload into their own folder only; no reading, listing or deleting |

Setup:
1. Create a project at supabase.com.
2. SQL Editor → paste `supabase/schema.sql` → Run.
3. Authentication → URL Configuration: set the Site URL to your Vercel URL and add `http://localhost:5173/**` and your Vercel URL `/**` to Redirect URLs (used by confirmation and password-reset emails).
4. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (server only) and `CRON_SECRET` (any long random string).
5. Reviewing a report: Supabase → Table Editor → `reports`, then find the call's files via `call_recordings` (same `call_id`) in Storage → `call-recordings`.

Supabase's built-in email sender only allows a few emails an hour; for real users, add your own SMTP under Authentication → Emails.

Without the Supabase variables, Bolder falls back to profiles that live only on the phone.

## Safety

- “Not therapy” statements in onboarding, the coach, footers and the Help screen.
- **Crisis screening on the device** (English and Roman Urdu phrases) in the coach and journal. It shows local emergency numbers and never sends crisis messages to the cloud. The server screens again.
- **Local helplines**: detected from the phone's time zone or language, with a manual country picker. Pakistan: Rescue 1122, Police 15, Edhi 115, Umang 0311 7786264. Also India, US, UK, Ireland, Canada and Australia, with findahelpline.com for everywhere else. **Re-verify every number before release.**
- The cloud coach's system prompt forbids diagnosis, medication advice, false reassurance and invented research.

## Running it

```powershell
npm install
npm run dev        # http://localhost:5173 (the dev server also serves /api/coach)
npm test           # unit tests (vitest)
npm run build      # production build + service worker
```

To open it on your phone on the same Wi-Fi network: `npm run dev -- --host`, then open the Network URL it prints. Installing to the home screen needs HTTPS, so use the deployed version for that.

### The Claude coach

The phone never holds Bolder's API key. `api/coach.ts` is a Vercel serverless function. It:

- uses **Claude Haiku 5.5** (`claude-haiku-5-5`, effort `low`, cached system prompt) with the server's `ANTHROPIC_API_KEY`;
- in **Settings › AI coach › Advanced**, lets a user choose Sonnet 5.5 or Opus 5.5 and enter their own Anthropic API key. That key is stored only on their phone, sent per request in the `X-User-Api-Key` header, and never logged or exported. Sonnet and Opus require the user's own key, so the server's bill stays predictable. For those models, the API's server-side refusal fallback (`fallbacks: "default"`) is enabled;
- handles `stop_reason: "refusal"`, auth, rate-limit and network errors. The app falls back to the on-device coach if anything fails.

Local setup: put `ANTHROPIC_API_KEY=…` in `.env.local` (gitignored), or sign in with `ant auth login`.

### Deploying (Vercel)

1. Import the repo in Vercel. The Vite preset is detected automatically; `api/` becomes serverless functions.
2. Add the variables from `.env.example` under Project → Settings → Environment Variables. `vercel.json` schedules the daily recording cleanup.
3. Deploy, open the URL on your phone, then **Add to Home Screen** (iOS Safari: Share → Add to Home Screen).

## Architecture

```
src/
  content/      evidence-based content: ladder, lessons, prompts, conversation topics, calm tools, achievements, citations
  lib/
    types.ts    data model (AppData = profile, logs, records, fears, plans, coach, calm, settings)
    engines.ts  pure logic: plan generator, ladder unlocking, fear planner, XP/levels, streaks, missions, stats
    store.ts    offline-first store (localStorage + useSyncExternalStore), actions, celebrations, demo data
    safety.ts   crisis detection, country helplines
    coach.ts    on-device coach + cloud client
    nav.ts      tab + stack navigation tied to browser history (the Android back button works)
    reminders.ts, haptics.ts
    cloud/      Supabase client, accounts (email code, password, Google), sync
    calls/      waiting room (lobby.ts), peer calls (match.ts), voice changer, recordings
  components/ui.tsx   design-system components (Card, Ring, RatingSlider, Sheet, WhyThisWorks, EvidenceBadge…)
  screens/            Onboarding, Today, Practice, Journal, Learn, Coach, Calm, Progress, Settings
api/                  serverless functions: coach (Claude), turn (relay credentials), delete-account, cleanup (daily)
```

- **Offline-first:** data is saved on the device first and works without a connection; with a confirmed account it is backed up to Supabase. No ads, no analytics. Export to JSON or delete everything from Settings.
- **Deterministic:** each day's plan is seeded by the date, so it stays the same all day.
- **Design system:** CSS custom properties, light and dark themes, glass cards with a `prefers-reduced-transparency` fallback, `prefers-reduced-motion` support, 44 px+ touch targets, labelled form controls, and text descriptions for every chart.

## Testing

- `npm test`: 60 unit tests covering ladder unlocking, consolidation, the fear planner, XP and levels, gentle streaks, plan determinism, content integrity (every citation resolves, 7 required lessons, 13 topics), crisis detection (including false positives such as “this presentation is killing me”), local helplines and the coach's no-guarantee rule.
- Manual checks at phone size (375×812): onboarding, demo data, a challenge from start to save (XP, level-up, plan), coach (local and crisis), Calm Mode breathing, Progress charts, Settings in light mode.
- `/api/coach` guard paths: no server key → 503, Sonnet/Opus without a user key → 403, crisis → safe reply with no model call, invalid key → 401.

## App Store-style copy

**Name:** Bolder: Social Confidence
**Subtitle:** Small steps. Real courage.
**One-liner:** A daily CBT-based practice that helps shy and socially anxious people build confidence one small, real-world step at a time.

**Description:**
Feel more at ease with people, one small step at a time.

Bolder turns the most researched approaches for social anxiety (cognitive behavioural therapy, graded exposure, ACT and self-compassion) into a five-minute daily plan. Test your fears against reality, catch thinking traps, and climb a ladder of real-world challenges at your own pace.

• A daily plan that adapts to you, and steps back when things get hard
• 40 real-world challenges across 10 levels, plus your own fear ladder
• A CBT thought journal that spots thinking traps in your own words
• A conversation trainer with 13 practical topics
• A private AI practice coach that's honest with you, not just reassuring
• Calm Mode for anxious moments
• Charts that show what actually happened compared with what you feared
• No ads, no tracking. Your progress is backed up to a private account only you can open.

Bolder is a self-help tool, not a substitute for professional care. It can't promise anxiety will disappear, but practice often makes it smaller and less in charge.

## Sources

The full reference list (50+ sources) is in `src/content/citations.ts` and in the app under **Settings › The science behind Bolder**. Popular books (e.g. *Atomic Habits*) are cited as practical ideas, not evidence. Myths such as hormone changes from power posing and “21 days to form a habit” are explicitly not used.
