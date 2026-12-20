import { Glyph } from '../components/Glyph'
import { useState } from 'react'
import { ACCENTS } from '../content/achievements'
import { ALL_SOURCES, formatCitation } from '../content/citations'
import { Card, Chip, EvidenceBadge, Page, Segmented, TextField, Toggle, toast } from '../components/ui'
import { MODEL_OPTIONS } from '../lib/coach'
import { push, resetNav } from '../lib/nav'
import { downloadCalendarReminder, requestNotificationPermission, scheduleReminderCheck } from '../lib/reminders'
import { COUNTRIES, detectCountry, helpFor, type HelpLine } from '../lib/safety'
import { getAccount, pinSupported, renameAccount, setPin } from '../lib/accounts'
import { closeAccount, deleteCurrentAccount, exportData, isDemo, updateProfile, updateSettings, useAccountId, useData } from '../lib/store'
import { deleteAccount, forceSignOut, sendPasswordReset, signOut as cloudSignOut } from '../lib/cloud/account'
import { syncError, useSyncStatus } from '../lib/cloud/sync'
import { cloudEnabled } from '../lib/cloud/client'
import { EmailConfirmCard } from './CloudAuth'
import { KEEP_DAYS } from '../lib/calls/recordings'
import { EVIDENCE, GOALS, type CoachModel, type EvidenceLevel, type Goal, type ThemeMode } from '../lib/types'

export function SettingsScreen() {
  const { profile, settings } = useData()
  const [notifState, setNotifState] = useState<string>(() => ('Notification' in window ? Notification.permission : 'unsupported'))
  const [showKey, setShowKey] = useState(false)
  const accountId = useAccountId()
  const account = accountId ? getAccount(accountId) : undefined
  const [pinEdit, setPinEdit] = useState<null | { pin: string; confirm: string }>(null)
  const [pinMsg, setPinMsg] = useState('')
  const [, forceRender] = useState(0)
  const demo = isDemo()
  const cloud = !!account?.cloud
  const sync = useSyncStatus()
  const [busy, setBusy] = useState(false)
  async function signOut() {
    resetNav()
    if (!cloud) { closeAccount(); return }
    setBusy(true)
    const r = await cloudSignOut()
    setBusy(false)
    if (r.unsynced && confirm('Some recent changes haven’t reached your account yet (you may be offline). Sign out anyway and lose them?')) await forceSignOut()
  }
  async function removeAccount() {
    if (!confirm('Delete your account? Your journal, progress and call recordings are erased from the server and this phone. This can’t be undone.')) return
    if (!confirm('Are you sure? There’s no way to get it back.')) return
    setBusy(true)
    const r = await deleteAccount()
    setBusy(false)
    if (r.error) toast(r.error); else resetNav()
  }
  async function changePassword() {
    if (!account?.email) return
    const r = await sendPasswordReset(account.email)
    toast(r.error ?? `Reset link sent to ${account.email}`)
  }

  async function savePin() {
    if (!accountId || !pinEdit || !/^\d{4,6}$/.test(pinEdit.pin) || pinEdit.pin !== pinEdit.confirm) return
    await setPin(accountId, pinEdit.pin)
    setPinEdit(null)
    setPinMsg('PIN saved. You’ll need it next time you open Bolder.')
    forceRender((n) => n + 1)
  }
  const accent = ACCENTS.find((a) => a.id === settings.accent) ?? ACCENTS[0]
  const needsKey = settings.coachModel !== 'claude-haiku-5-5' && !settings.ownApiKey.trim()

  function exportFile() {
    const url = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `bolder-export-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('Export downloaded')
  }

  return (
    <Page title="Settings">
      <section className="stack-s">
        <h2 className="section-title">Profile</h2>
        <Card className="stack">
          {demo ? (
            <p className="small">You’re exploring the <b>demo profile</b>. Nothing here is saved once you leave.</p>
          ) : (
            <>
              <TextField single label="Name" value={profile.name} onChange={(name) => { updateProfile({ name }); if (accountId) renameAccount(accountId, name) }} placeholder="Your name" />
              {cloud && (
                <div className="stack-s">
                  <span className="label">Account</span>
                  <p className="small">{account?.email}</p>
                  <p className="small muted row-inline" role="status"><span className={`sync-dot ${sync}`} aria-hidden />{
                    sync === 'saving' ? 'Saving to your account…' : sync === 'saved' ? 'Saved to your account' : sync === 'offline' ? 'Offline. Changes are saved on this phone and will upload when you’re back online.' : sync === 'error' ? `Couldn’t save to your account: ${syncError()}` : 'Your progress is saved to your account.'}</p>
                  <button className="btn btn-secondary" onClick={changePassword}>Change password</button>
                </div>
              )}
              {!cloud && pinSupported() && (
                <div className="stack-s">
                  <span className="label">PIN lock</span>
                  <p className="small muted">{account?.pin ? 'On. Bolder asks for your PIN each time you open it.' : 'Off. Anyone with this phone can open your profile.'}</p>
                  {pinEdit ? (
                    <div className="stack-s">
                      <input className="input pin-input" type="password" inputMode="numeric" maxLength={6} aria-label="New PIN, 4 to 6 digits" placeholder="New PIN"
                        value={pinEdit.pin} onChange={(e) => setPinEdit({ ...pinEdit, pin: e.target.value.replace(/\D/g, '') })} />
                      <input className="input pin-input" type="password" inputMode="numeric" maxLength={6} aria-label="Repeat new PIN" placeholder="Repeat PIN"
                        value={pinEdit.confirm} onChange={(e) => setPinEdit({ ...pinEdit, confirm: e.target.value.replace(/\D/g, '') })} />
                      <div className="row">
                        <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setPinEdit(null)}>Cancel</button>
                        <button className="btn btn-primary" style={{ flex: 1 }} disabled={!/^\d{4,6}$/.test(pinEdit.pin) || pinEdit.pin !== pinEdit.confirm} onClick={savePin}>Save PIN</button>
                      </div>
                    </div>
                  ) : (
                    <div className="row">
                      <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => { setPinMsg(''); setPinEdit({ pin: '', confirm: '' }) }}>{account?.pin ? 'Change PIN' : 'Set a PIN'}</button>
                      {account?.pin && <button className="btn btn-ghost" onClick={async () => { if (accountId) { await setPin(accountId, null); setPinMsg('PIN removed.'); forceRender((n) => n + 1) } }}>Remove</button>}
                    </div>
                  )}
                  {pinMsg && <p className="small" role="status" style={{ color: 'var(--success)' }}>{pinMsg}</p>}
                </div>
              )}
            </>
          )}
          {!demo && !cloud && cloudEnabled && (
            <div className="stack-s">
              <EmailConfirmCard />
              <button className="btn btn-ghost" onClick={() => push({ name: 'saveAccount' })}>Use Google or a password instead</button>
            </div>
          )}
          <button className="btn btn-secondary" onClick={signOut} disabled={busy} data-testid="sign-out">{demo ? 'Exit demo' : cloud ? 'Sign out' : 'Switch profile / sign out'}</button>
        </Card>
      </section>

      <section className="stack-s">
        <h2 className="section-title">Your goals</h2>
        <Card className="stack">
          <div className="field">
            <span className="label">Goals</span>
            <div className="wrap">
              {(Object.keys(GOALS) as Goal[]).map((g) => (
                <Chip key={g} selected={profile.goals.includes(g)} onClick={() => updateProfile({ goals: profile.goals.includes(g) ? profile.goals.filter((x) => x !== g) : [...profile.goals, g] })}>
                  <Glyph e={GOALS[g].icon} /> {GOALS[g].title}
                </Chip>
              ))}
            </div>
          </div>
          {profile.intention && <p className="small muted">Your plan: {profile.intention}</p>}
        </Card>
      </section>

      <section className="stack-s">
        <h2 className="section-title">Reminders</h2>
        <Card className="stack">
          <Toggle label="Daily reminder" detail="Gentle and skippable. Never guilt-tripping." checked={profile.remindersEnabled}
            onChange={async (on) => {
              updateProfile({ remindersEnabled: on })
              if (on) setNotifState((await requestNotificationPermission()) ? 'granted' : Notification.permission)
              scheduleReminderCheck()
            }} />
          {profile.remindersEnabled && (
            <>
              <div className="field">
                <label htmlFor="rtime">Time</label>
                <input id="rtime" type="time" className="input" value={profile.reminderTime} onChange={(e) => { updateProfile({ reminderTime: e.target.value }); scheduleReminderCheck() }} />
              </div>
              <button className="btn btn-secondary" onClick={() => downloadCalendarReminder(profile.reminderTime)}><Glyph e="📅" /> Add a daily reminder to my calendar</button>
              <p className="tiny faint">
                Web apps can only notify you while the app is open or in the background{notifState === 'denied' ? ', and notifications are blocked in your browser settings' : ''}.
                The calendar reminder works every day, even when Bolder is closed.
              </p>
            </>
          )}
        </Card>
      </section>

      <section className="stack-s">
        <h2 className="section-title">Look & feel</h2>
        <Card className="stack">
          <Segmented label="Appearance" value={settings.theme} onChange={(theme: ThemeMode) => updateSettings({ theme })}
            options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
          <button className="row-between btn-ghost btn" style={{ padding: 0, color: 'var(--text)' }} onClick={() => push({ name: 'achievements' })}>
            <span className="bold">Accent colour</span>
            <span className="row small"><span style={{ width: 18, height: 18, borderRadius: 9, background: 'var(--accent)' }} />{accent.name} ›</span>
          </button>
          <Toggle label="Haptics" detail="Gentle vibrations (Android)" checked={settings.haptics} onChange={(haptics) => updateSettings({ haptics })} />
          <Toggle label="Reduce celebrations" detail="Skip pop-up celebrations" checked={settings.reduceCelebrations} onChange={(reduceCelebrations) => updateSettings({ reduceCelebrations })} />
        </Card>
      </section>

      <section className="stack-s">
        <h2 className="section-title">AI coach</h2>
        <Card className="stack">
          <Segmented label="Coach mode" value={settings.coachMode} onChange={(coachMode) => updateSettings({ coachMode })}
            options={[{ value: 'local', label: 'On-device' }, { value: 'cloud', label: 'Claude AI' }]} />
          {settings.coachMode === 'local' ? (
            <p className="small muted">The on-device coach is private and works offline. It uses carefully written CBT-based responses rather than an AI model, so it’s simpler, but nothing leaves your phone.</p>
          ) : (
            <div className="stack">
              <p className="small">The Claude coach is smarter and more personal. When it’s on:</p>
              <ul className="small muted" style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <li>Your coach messages and a short progress summary (level, today’s challenge) are sent to Bolder’s server and to Anthropic to generate replies.</li>
                <li>Your journal, fears and logs are <b>not</b> sent.</li>
                <li>Crisis messages are always handled on your phone first and are never sent.</li>
                <li>Don’t share anything you wouldn’t want processed by an AI service.</li>
              </ul>
              <Toggle label="I understand and agree" checked={settings.cloudConsent} onChange={(cloudConsent) => updateSettings({ cloudConsent })} />
              {!settings.cloudConsent && <p className="tiny" style={{ color: 'var(--intense)' }}>Until you agree, the on-device coach answers.</p>}

              <details className="why">
                <summary><span><Glyph e="⚙️" /> Advanced</span></summary>
                <div className="stack" style={{ marginTop: 12 }}>
                  <div className="field">
                    <span className="label">Model</span>
                    {MODEL_OPTIONS.map((m) => (
                      <label key={m.id} className="row" style={{ minHeight: 44 }}>
                        <input type="radio" name="model" checked={settings.coachModel === m.id} onChange={() => updateSettings({ coachModel: m.id as CoachModel })} style={{ width: 20, height: 20, accentColor: 'var(--accent)' }} />
                        <span className="grow"><span className="bold" style={{ display: 'block' }}>{m.name}</span><span className="tiny muted">{m.detail}</span></span>
                      </label>
                    ))}
                  </div>
                  <div className="field">
                    <label htmlFor="apikey">Your own Anthropic API key (optional)</label>
                    <div className="row">
                      <input id="apikey" className="input" type={showKey ? 'text' : 'password'} autoComplete="off" spellCheck={false}
                        value={settings.ownApiKey} placeholder="sk-ant-…" onChange={(e) => updateSettings({ ownApiKey: e.target.value.trim() })} />
                      <button className="btn btn-ghost" onClick={() => setShowKey(!showKey)}>{showKey ? 'Hide' : 'Show'}</button>
                    </div>
                    <span className="hint">
                      Stored only on this phone. It’s sent with each coach request so the server can use your key instead of Bolder’s, and is never saved on the server or included in exports.
                      A Claude.ai subscription is separate from the API: keys come from the Claude Console and are billed to your Console account.
                    </span>
                  </div>
                  {needsKey && <p className="small" style={{ color: 'var(--intense)' }}>Sonnet and Opus need your own API key. Without one, replies will fail and the on-device coach will answer instead.</p>}
                </div>
              </details>
            </div>
          )}
        </Card>
      </section>

      <section className="stack-s">
        <h2 className="section-title">Safety & science</h2>
        <Card className="stack-s">
          <button className="btn btn-secondary" onClick={() => push({ name: 'safety' })}><Glyph e="❤️" /> Get help & crisis lines</button>
          <button className="btn btn-secondary" onClick={() => push({ name: 'science' })}><Glyph e="🔬" /> The science behind Bolder</button>
        </Card>
      </section>

      <section className="stack-s">
        <h2 className="section-title">Your data</h2>
        <Card className="stack-s">
          <p className="small muted">{cloud
            ? 'Your journal, plans and progress are saved on this phone and backed up to your private account, which only you can open.'
            : 'Your journal, plans and progress are saved only on this phone until you confirm your email or create an account.'}</p>
          <p className="small muted">Only two things leave your phone, and only if you use them:</p>
          <ul className="small muted" style={{ margin: 0, paddingLeft: 18 }}>
            <li>The Claude coach, once you agree to it: your messages and a short progress summary go to Anthropic. Crisis messages never do.</li>
            <li>Practice-partner calls: both phones record the call and upload it to private storage that no user can open. Recordings are deleted after {KEEP_DAYS} days, unless the call is reported.</li>
          </ul>
          <p className="small muted">No ads, no tracking, no selling your data.</p>
          <button className="btn btn-secondary" onClick={() => push({ name: 'privacy' })}>Privacy policy</button>
          <button className="btn btn-secondary" onClick={exportFile}>Export my data (JSON)</button>
          {cloud && <button className="btn btn-danger" disabled={busy} onClick={removeAccount}>Delete my account</button>}
          {!demo && !cloud && <button className="btn btn-danger" onClick={() => { if (confirm(`Delete ${profile.name || 'this'} profile and all its data from this phone? This can’t be undone.`)) { resetNav(); deleteCurrentAccount() } }}>Delete this profile</button>}
        </Card>
      </section>

      <p className="footnote">Bolder 1.0 · A self-help tool, not a medical device. It does not diagnose or treat any condition.</p>
    </Page>
  )
}

// ---------------------------------------------------------------------------
// Safety & support
// ---------------------------------------------------------------------------

function LineRow({ line }: { line: HelpLine }) {
  const href = line.phone ? `tel:${line.phone}` : line.url
  const inner = (
    <>
      <span className="grow">
        <span className="bold" style={{ display: 'block' }}>{line.name}{line.display && !line.name.includes(line.display) ? `: ${line.display}` : ''}</span>
        <span className="small muted">{line.detail}</span>
      </span>
      {href && <Glyph e={line.phone ? '📞' : '↗'} />}
    </>
  )
  return href
    ? <a className="card card-pressable row flat" href={href} target={line.url && !line.phone ? '_blank' : undefined} rel="noreferrer" style={{ textDecoration: 'none', color: 'inherit' }}>{inner}</a>
    : <div className="card row flat">{inner}</div>
}

export function SafetyScreen({ crisis }: { crisis?: boolean }) {
  const { settings } = useData()
  const help = helpFor(settings.country)
  return (
    <Page title="Get help">
      {crisis && (
        <Card className="stack-s" style={{ borderColor: 'var(--intense)', borderWidth: 2 }}>
          <p className="bold" style={{ color: 'var(--intense)' }}><Glyph e="⚠️" /> If you’re in immediate danger</p>
          <p>Call emergency services now, or go to the nearest hospital emergency department.</p>
        </Card>
      )}
      <div className="field">
        <label htmlFor="country">Showing help for</label>
        <select id="country" className="select" value={settings.country} onChange={(e) => updateSettings({ country: e.target.value })}>
          <option value="auto">Automatic ({COUNTRIES.find((c) => c.code === detectCountry())?.name ?? 'unknown'})</option>
          {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          <option value="OTHER">Another country</option>
        </select>
      </div>

      <h2 className="section-title">Emergency</h2>
      {help.emergency.map((l) => <LineRow key={l.name} line={l} />)}
      <h2 className="section-title">Talk to someone</h2>
      {help.support.map((l) => <LineRow key={l.name} line={l} />)}

      <Card className="stack-s">
        <h2 className="section-title">About this app</h2>
        <p className="small">Bolder is a self-help tool based on CBT, exposure, ACT and self-compassion research. It is not therapy, it can’t diagnose you, and it isn’t monitored by clinicians.</p>
        <p className="small">No app can guarantee anxiety will go away. Many people find practice makes anxiety less intense and less in charge of their choices, but progress varies.</p>
      </Card>

      <Card className="stack-s">
        <h2 className="section-title">Consider professional help if…</h2>
        {['Anxiety seriously affects your studies, work or relationships', 'You avoid many situations, or your world is getting smaller', 'You have frequent panic attacks', 'You feel low or hopeless most days', 'You rely on alcohol or drugs to cope socially', 'You have thoughts of harming yourself'].map((t) => <p key={t} className="small">• {t}</p>)}
      </Card>

      <Card className="stack-s">
        <h2 className="section-title">Effective help exists</h2>
        <p className="small">Clinical guidelines recommend individual CBT developed for social anxiety as a first-line treatment for adults. A doctor can talk through options with you, including whether medication might help.</p>
        <p className="tiny faint">NICE CG159 (2013); Mayo-Wilson et al. (2014)</p>
      </Card>
      {help.therapy.map((l) => <LineRow key={l.name} line={l} />)}
      <p className="tiny faint">Numbers can change. If one doesn’t connect, use findahelpline.com or your local emergency number.</p>
    </Page>
  )
}

// ---------------------------------------------------------------------------
// The science
// ---------------------------------------------------------------------------

export function ScienceScreen() {
  return (
    <Page title="The science">
      <Card className="stack-s">
        <h2 className="section-title">Our principles</h2>
        {[
          'Every technique comes from an established approach: CBT, exposure therapy, ACT, self-compassion research, behavioural activation and habit research.',
          'Every tip shows an honest evidence label. Where research is thin or mixed, we say so.',
          'We left out ideas that haven’t held up, such as claims that “power posing” changes hormones, and the “21 days to form a habit” myth.',
          'Popular books (Atomic Habits, Tiny Habits) are cited as practical ideas, not as scientific evidence.',
          'Gamification rewards effort, never outcomes, and never uses guilt or fear of losing a streak.',
        ].map((t) => <p key={t} className="small">• {t}</p>)}
      </Card>
      <Card className="stack-s">
        <h2 className="section-title">Evidence labels</h2>
        {(Object.keys(EVIDENCE) as EvidenceLevel[]).map((l) => (
          <div key={l} className="stack-s"><div><EvidenceBadge level={l} /></div><p className="small muted">{EVIDENCE[l].description}</p></div>
        ))}
      </Card>
      <Card className="stack-s">
        <h2 className="section-title">References ({ALL_SOURCES.length})</h2>
        {ALL_SOURCES.map((s) => <p key={s.id} className="tiny" style={{ userSelect: 'text' }}>{formatCitation(s)}</p>)}
      </Card>
    </Page>
  )
}
