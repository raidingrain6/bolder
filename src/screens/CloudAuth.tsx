import { useState, type FormEvent } from 'react'
import { Glyph } from '../components/Glyph'
import { Card, Chip, Icon } from '../components/ui'
import { listAccounts } from '../lib/accounts'
import { sendPasswordReset, setNewPassword, signIn, signUp } from '../lib/cloud/account'
import { haptic } from '../lib/haptics'
import { startDemo } from '../lib/store'
import { PrivacyPolicy } from './Privacy'

type Mode = 'welcome' | 'signin' | 'signup' | 'forgot' | 'privacy'

/** Sign-in screens when accounts are switched on: welcome, sign in, create account, forgot password. */
export function CloudAuthScreen() {
  const [mode, setMode] = useState<Mode>('welcome')
  const back = () => setMode('welcome')
  if (mode === 'signin') return <SignIn onBack={back} onForgot={() => setMode('forgot')} onSignUp={() => setMode('signup')} />
  if (mode === 'signup') return <SignUp onBack={back} onSignIn={() => setMode('signin')} onPrivacy={() => setMode('privacy')} />
  if (mode === 'forgot') return <Forgot onBack={() => setMode('signin')} />
  if (mode === 'privacy') return (
    <div className="onboarding">
      <div className="row-between"><button className="btn btn-ghost" onClick={() => setMode('signup')}>Back</button><span /></div>
      <div className="content"><PrivacyPolicy /></div>
    </div>
  )

  return (
    <div className="onboarding">
      <div className="content">
        <div className="hero-icon" aria-hidden><Glyph e="🌱" /></div>
        <h1 style={{ textAlign: 'center' }}>Bolder</h1>
        <p className="muted" style={{ textAlign: 'center', fontSize: 18 }}>
          Build social confidence one small, doable step at a time, using methods from cognitive behavioural therapy.
        </p>
        <Card className="stack-s">
          {[['🪜', 'A gentle programme that builds up over weeks'], ['🧪', 'Test your fears against what actually happens'], ['📝', 'A thought journal to catch thinking traps'], ['🌿', 'Calm tools for anxious moments']].map(([icon, text]) => (
            <div key={text} className="row"><span className="feature-icon" aria-hidden><Glyph e={icon} size={20} /></span><span>{text}</span></div>
          ))}
        </Card>
      </div>
      <div className="stack-s">
        <button className="btn btn-primary" onClick={() => { haptic('tap'); setMode('signup') }} data-testid="create-account">Create an account</button>
        <button className="btn btn-secondary" onClick={() => { haptic('tap'); setMode('signin') }} data-testid="sign-in">I already have an account</button>
        <button className="btn btn-ghost" onClick={() => { haptic('tap'); startDemo() }} data-testid="demo">Explore with demo data</button>
      </div>
    </div>
  )
}

function Field({ label, type = 'text', value, onChange, autoComplete, hint }: {
  label: string; type?: string; value: string; onChange: (v: string) => void; autoComplete: string; hint?: string
}) {
  return (
    <div className="field">
      <label>
        <span className="label" style={{ display: 'block', marginBottom: 6 }}>{label}</span>
        <input className="input" type={type} value={value} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)}
          autoCapitalize={type === 'email' || type === 'password' ? 'none' : undefined} spellCheck={false} />
      </label>
      {hint && <span className="hint">{hint}</span>}
    </div>
  )
}

function ErrorText({ text }: { text: string }) {
  return text ? <p className="small" role="alert" style={{ color: 'var(--intense)' }}>{text}</p> : null
}

const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

function SignIn({ onBack, onForgot, onSignUp }: { onBack: () => void; onForgot: () => void; onSignUp: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const ok = validEmail(email) && password.length > 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ok || busy) return
    setBusy(true); setError('')
    const r = await signIn(email, password)
    setBusy(false)
    if (r.error) { haptic('soft'); setError(r.error) } else haptic('success')
  }

  return (
    <form className="onboarding" onSubmit={submit}>
      <div className="row-between"><button type="button" className="btn btn-ghost" onClick={onBack}>Back</button><span /></div>
      <div className="content">
        <h1>Welcome back</h1>
        <Card className="stack">
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
          <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
          <ErrorText text={error} />
        </Card>
        <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={onForgot}>Forgot your password?</button>
      </div>
      <div className="stack-s">
        <button className="btn btn-primary" type="submit" disabled={!ok || busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <button type="button" className="btn btn-ghost" onClick={onSignUp}>New here? Create an account</button>
      </div>
    </form>
  )
}

function SignUp({ onBack, onSignIn, onPrivacy }: { onBack: () => void; onSignIn: () => void; onPrivacy: () => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [importFrom, setImportFrom] = useState<string | undefined>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState('')
  const local = listAccounts()
  const ok = name.trim() && validEmail(email) && password.length >= 8 && agreed

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ok || busy) return
    setBusy(true); setError('')
    const r = await signUp(name, email, password, importFrom)
    setBusy(false)
    if (r.error) { haptic('soft'); setError(r.error); return }
    haptic('success')
    if (r.needsConfirm) setSentTo(email.trim())
  }

  if (sentTo) return (
    <div className="onboarding">
      <div className="content" style={{ textAlign: 'center' }}>
        <span className="icon-tile xl" style={{ margin: '0 auto' }} aria-hidden><Icon name="check" size={32} /></span>
        <h1>Check your email</h1>
        <p className="muted">We sent a link to <b>{sentTo}</b>. Open it on this device to finish creating your account.</p>
        <p className="small faint">Nothing there after a few minutes? Check your spam folder.</p>
      </div>
      <button className="btn btn-secondary" onClick={onSignIn}>I’ve confirmed, sign in</button>
    </div>
  )

  return (
    <form className="onboarding" onSubmit={submit}>
      <div className="row-between"><button type="button" className="btn btn-ghost" onClick={onBack}>Back</button><span /></div>
      <div className="content">
        <h1>Create your account</h1>
        <p className="muted">Your progress is saved to your account, so it’s still here if you change phones or reinstall.</p>
        <Card className="stack">
          <Field label="What should we call you?" value={name} onChange={setName} autoComplete="given-name" hint="A first name or nickname. Practice partners never see it." />
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
          <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="new-password" hint="At least 8 characters." />
          {local.length > 0 && (
            <div className="stack-s">
              <span className="label">Bring in a profile from this phone?</span>
              <div className="wrap">
                <Chip selected={!importFrom} onClick={() => setImportFrom(undefined)}>Start fresh</Chip>
                {local.map((a) => <Chip key={a.id} selected={importFrom === a.id} onClick={() => setImportFrom(a.id)}>{a.name}</Chip>)}
              </div>
            </div>
          )}
          <label className="row" style={{ alignItems: 'flex-start' }}>
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} style={{ width: 22, height: 22, accentColor: 'var(--accent)', marginTop: 2 }} />
            <span className="small">I’ve read the <button type="button" className="link-btn" onClick={onPrivacy}>privacy policy</button> and agree to my data being stored as it describes.</span>
          </label>
          <ErrorText text={error} />
        </Card>
      </div>
      <div className="stack-s">
        <button className="btn btn-primary" type="submit" disabled={!ok || busy} data-testid="signup-submit">{busy ? 'Creating…' : 'Create account'}</button>
        <button type="button" className="btn btn-ghost" onClick={onSignIn}>Already have an account? Sign in</button>
      </div>
    </form>
  )
}

function Forgot({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!validEmail(email) || busy) return
    setBusy(true); setError('')
    const r = await sendPasswordReset(email)
    setBusy(false)
    if (r.error) setError(r.error); else setSent(true)
  }

  return (
    <form className="onboarding" onSubmit={submit}>
      <div className="row-between"><button type="button" className="btn btn-ghost" onClick={onBack}>Back</button><span /></div>
      <div className="content">
        <h1>Reset your password</h1>
        {sent ? (
          <p className="muted" role="status">If there’s an account for <b>{email.trim()}</b>, a reset link is on its way. Open it on this device.</p>
        ) : (
          <>
            <p className="muted">We’ll email you a link to choose a new password.</p>
            <Card className="stack">
              <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
              <ErrorText text={error} />
            </Card>
          </>
        )}
      </div>
      {!sent && <button className="btn btn-primary" type="submit" disabled={!validEmail(email) || busy}>{busy ? 'Sending…' : 'Send reset link'}</button>}
    </form>
  )
}

/** Shown after following a password-reset link. */
export function NewPasswordScreen() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8 || busy) return
    setBusy(true); setError('')
    const r = await setNewPassword(password)
    setBusy(false)
    if (r.error) setError(r.error)
  }

  return (
    <form className="onboarding" onSubmit={submit}>
      <div className="content">
        <h1>Choose a new password</h1>
        <Card className="stack">
          <Field label="New password" type="password" value={password} onChange={setPassword} autoComplete="new-password" hint="At least 8 characters." />
          <ErrorText text={error} />
        </Card>
      </div>
      <button className="btn btn-primary" type="submit" disabled={password.length < 8 || busy}>{busy ? 'Saving…' : 'Save password'}</button>
    </form>
  )
}
