import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Card, Chip } from '../components/ui'
import { ParticleHero } from '../components/Particles'
import { InstallButton } from '../components/Install'
import { createAccount, listAccounts } from '../lib/accounts'
import { confirmEmailCode, confirmSignUpCode, pendingEmail, resendSignUpCode, signInWithGoogleToken, sendEmailCode, sendPasswordReset, setNewPassword, signIn, signInWithGoogle, signUp } from '../lib/cloud/account'
import { haptic } from '../lib/haptics'
import { pop } from '../lib/nav'
import { googleEnabled } from '../lib/cloud/client'
import { googleClientId, loadGoogleId, makeNonce } from '../lib/cloud/googleId'
import { currentAccountId, getData, openAccount, startDemo } from '../lib/store'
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

  return <Welcome onSignIn={() => setMode('signin')} onPrivacy={() => setMode('privacy')} />
}

/** First screen anyone sees: the particle wordmark and the ways in. Starting needs no account. */
function Welcome({ onSignIn, onPrivacy }: { onSignIn: () => void; onPrivacy: () => void }) {
  const [error, setError] = useState('')
  const local = listAccounts().filter((a) => a.name.trim() && !a.demo)
  // The full, slow opening plays once per visit; coming back to this screen gets a quicker one.
  const [intro] = useState<'full' | 'quick'>(() => {
    const seen = sessionStorage.getItem('bolder:welcome-seen')
    sessionStorage.setItem('bolder:welcome-seen', '1')
    return seen ? 'quick' : 'full'
  })
  const startGuest = () => {
    haptic('tap')
    const a = createAccount('')
    openAccount(a.id)
  }
  return (
    <div className={`welcome welcome-${intro}`}>
      <ParticleHero y={0.25} intro={intro} />
      <InstallButton style={{ '--d': 5.6 } as React.CSSProperties} />
      <div className="welcome-body">
        <p className="welcome-kicker" style={{ '--d': 0 } as React.CSSProperties}>A self-help app for social confidence</p>
        <h1 className="welcome-title">
          <span className="welcome-line" style={{ '--d': 1 } as React.CSSProperties}>Feel a little <em>bolder</em>,</span>
          <span className="welcome-line" style={{ '--d': 2 } as React.CSSProperties}>one small step at a time.</span>
        </h1>
        <div className="stack-s welcome-actions" style={{ '--d': 3.4 } as React.CSSProperties}>
          <button className="btn btn-primary" onClick={startGuest} data-testid="get-started">Get started</button>
          <GoogleButton onError={setError} />
          <ErrorText text={error} />
        </div>
        <div className="welcome-links" style={{ '--d': 4.6 } as React.CSSProperties}>
          <button className="link-btn" onClick={() => { haptic('tap'); onSignIn() }} data-testid="sign-in">I have an account</button>
          <button className="link-btn" onClick={() => { haptic('tap'); startDemo() }} data-testid="demo">Just look around</button>
        </div>
        {local.length > 0 && (
          <div className="welcome-links" style={{ '--d': 5 } as React.CSSProperties}>
            {local.slice(0, 2).map((a) => <button key={a.id} className="link-btn" onClick={() => openAccount(a.id)}>Continue as {a.name}</button>)}
          </div>
        )}
        <p className="welcome-fine" style={{ '--d': 5.4 } as React.CSSProperties}>
          Built on CBT, exposure therapy, ACT and self-compassion. Not a replacement for therapy.{' '}
          <button className="link-btn" onClick={onPrivacy}>Privacy</button>
        </p>
      </div>
    </div>
  )
}

const GOOGLE_G = (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
)

/** "Continue with Google". Leaves for Google's sign-in page and comes back signed in. */
export function GoogleButton({ importFrom, onError, before, label = 'Continue with Google' }: {
  importFrom?: string; onError: (msg: string) => void; before?: () => void | Promise<void>; label?: string
}) {
  const [busy, setBusy] = useState(false)
  if (!googleEnabled) return null
  if (googleClientId) return <GoogleIdButton importFrom={importFrom} onError={onError} before={before} label={label} />
  return (
    <button type="button" className="btn btn-glass" disabled={busy} data-testid="google" onClick={async () => {
      haptic('tap'); setBusy(true); onError('')
      await before?.()
      const r = await signInWithGoogle(importFrom)
      if (r.error) { setBusy(false); onError(r.error) }
    }}>
      {GOOGLE_G} {busy ? 'Opening Google…' : label}
    </button>
  )
}

/**
 * Google's own button, drawn by Google. Its sign-in window names getbolder.app (not the
 * account provider's address), and nobody leaves the app: the result comes straight back.
 */
function GoogleIdButton({ importFrom, onError, before, label }: {
  importFrom?: string; onError: (msg: string) => void; before?: () => void | Promise<void>; label: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  // Kept current so Google's callback always sees the latest props.
  const props = useRef({ importFrom, onError, before })
  props.current = { importFrom, onError, before }

  useEffect(() => {
    let gone = false
    void (async () => {
      try {
        const [api, nonce] = await Promise.all([loadGoogleId(), makeNonce()])
        if (gone || !box.current) return
        api.initialize({
          client_id: googleClientId,
          nonce: nonce.hashed,
          ux_mode: 'popup',
          use_fedcm_for_button: true,
          callback: async ({ credential }) => {
            const p = props.current
            haptic('tap'); setBusy(true); p.onError('')
            await p.before?.()
            const r = await signInWithGoogleToken(credential, nonce.raw, p.importFrom)
            setBusy(false)
            if (r.error) p.onError(r.error)
          },
        })
        box.current.replaceChildren()
        api.renderButton(box.current, {
          type: 'standard', theme: 'filled_black', size: 'large', shape: 'pill',
          text: /start|continue/i.test(label) ? 'continue_with' : 'signin_with',
          width: Math.min(400, Math.round(box.current.getBoundingClientRect().width) || 320),
          logo_alignment: 'center',
        })
      } catch (e) {
        if (!gone) props.current.onError(e instanceof Error ? e.message : 'Google sign-in didn’t load.')
      }
    })()
    return () => { gone = true }
  }, [label])

  return (
    <div className="google-id" data-testid="google" aria-busy={busy}>
      <div ref={box} className="google-id-btn" />
      {busy && <p className="small faint" role="status" style={{ textAlign: 'center' }}>Signing you in…</p>}
    </div>
  )
}

/** For someone using Bolder without an account: keep this phone's progress in a new account. */
export function SaveAccountScreen() {
  const id = currentAccountId() ?? undefined
  const [email, setEmail] = useState(false)
  const [privacy, setPrivacy] = useState(false)
  const [error, setError] = useState('')
  if (privacy) return (
    <div className="overlay-screen"><div className="inner"><div className="onboarding">
      <div className="row-between"><button className="btn btn-ghost" onClick={() => setPrivacy(false)}>Back</button><span /></div>
      <div className="content"><PrivacyPolicy /></div>
    </div></div></div>
  )
  if (email) return <div className="overlay-screen"><div className="inner"><SignUp onBack={() => setEmail(false)} onSignIn={pop} onPrivacy={() => setPrivacy(true)} importFrom={id} /></div></div>
  return (
    <div className="overlay-screen" role="dialog" aria-label="Save your progress"><div className="inner"><div className="onboarding">
      <div className="row-between"><button className="btn btn-ghost" onClick={pop}>Back</button><span /></div>
      <div className="content">
        <h1>Keep your progress safe</h1>
        <p className="muted">Right now everything lives only on this phone. With an account it’s backed up, so it’s still here if you change phones or reinstall. Everything you’ve done so far comes with you.</p>
        <Card className="stack-s small">
          <p>• Your journal and logs stay private to you.</p>
          <p>• Practice-partner calls need an account, so they stay anonymous but accountable.</p>
        </Card>
      </div>
      <div className="stack-s">
        <GoogleButton importFrom={id} onError={setError} />
        <ErrorText text={error} />
        <button className="btn btn-primary" onClick={() => setEmail(true)}>Use email instead</button>
        <p className="small faint" style={{ textAlign: 'center' }}>By continuing you agree to the <button className="link-btn" onClick={() => setPrivacy(true)}>privacy policy</button>.</p>
      </div>
    </div></div></div>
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

/** Email codes are 6 to 10 digits, whatever length the server is set to. */
export const codeReady = (c: string) => c.length >= 6

/** The code from the email. Digits only; phones offer it from the message. */
export function CodeField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="field">
      <label>
        <span className="label" style={{ display: 'block', marginBottom: 6 }}>Code from the email</span>
        <input className="input code-input" inputMode="numeric" autoComplete="one-time-code" value={value} maxLength={10}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 10))} />
      </label>
    </div>
  )
}

/** Settings: confirm the email given when starting, which turns on backups and practice-partner calls. */
export function EmailConfirmCard() {
  const id = currentAccountId() ?? undefined
  const pending = pendingEmail(id)
  const [email, setEmail] = useState(pending?.email ?? '')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(!!pending?.sentAt)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  // The email given at the start is used as is until they choose a different one.
  const [fixed, setFixed] = useState(!!pending)
  function changeEmail() {
    setFixed(false); setSent(false); setCode(''); setNote(''); setError('')
    localStorage.removeItem('bolder:pending-email')
  }

  async function send() {
    if (!validEmail(email) || busy) return
    setBusy(true); setError(''); setNote('')
    const r = await sendEmailCode(email, { accountId: id, name: getData().profile.name })
    setBusy(false)
    if (r.error) setError(r.error)
    else { setSent(true); setNote(`Code sent to ${email.trim()}.`) }
  }
  async function confirm() {
    if (!codeReady(code) || busy) return
    setBusy(true); setError('')
    const r = await confirmEmailCode(email, code, id)
    setBusy(false)
    if (r.error) { haptic('soft'); setError(r.error) } else haptic('success')
  }

  return (
    <div className="stack-s">
      <span className="label">Confirm your email</span>
      <p className="small muted">
        {sent ? `Enter the code we emailed to ${email.trim()}. ` : fixed ? `Send a code to ${email.trim()} to confirm it. ` : 'Add your email and we’ll send you a code. '}
        Confirming backs up your progress and turns on practice-partner calls.
      </p>
      {!fixed && !sent && <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />}
      {sent && <CodeField value={code} onChange={setCode} />}
      <ErrorText text={error} />
      {note && !error && <p className="small" role="status" style={{ color: 'var(--success)' }}>{note}</p>}
      {sent ? (
        <>
          <button className="btn btn-primary" onClick={confirm} disabled={!codeReady(code) || busy}>{busy ? 'Checking…' : 'Confirm'}</button>
          <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
            <button className="link-btn" onClick={send} disabled={busy}>Send a new code</button>
            <button className="link-btn" onClick={changeEmail}>Use a different email</button>
          </div>
        </>
      ) : (
        <>
          <button className="btn btn-primary" onClick={send} disabled={!validEmail(email) || busy}>{busy ? 'Sending…' : 'Send me a code'}</button>
          {fixed && <button className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={changeEmail}>Use a different email</button>}
        </>
      )}
    </div>
  )
}

function ErrorText({ text }: { text: string }) {
  return text ? <p className="small" role="alert" style={{ color: 'var(--intense)' }}>{text}</p> : null
}

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

function SignIn({ onBack, onForgot, onSignUp }: { onBack: () => void; onForgot: () => void; onSignUp: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Accounts made from just an email have no password: they sign in with a code.
  const [withCode, setWithCode] = useState(false)
  const [codeSent, setCodeSent] = useState(false)
  const [code, setCode] = useState('')
  const ok = withCode ? validEmail(email) && (!codeSent || codeReady(code)) : validEmail(email) && password.length > 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ok || busy) return
    setBusy(true); setError('')
    const r = !withCode ? await signIn(email, password)
      : codeSent ? await confirmEmailCode(email, code)
      : await sendEmailCode(email, { newAccount: false })
    setBusy(false)
    if (r.error) { haptic('soft'); setError(r.error); return }
    if (withCode && !codeSent) { setCodeSent(true); return }
    haptic('success')
  }

  if (withCode) return (
    <form className="onboarding" onSubmit={submit}>
      <div className="row-between"><button type="button" className="btn btn-ghost" onClick={() => { setWithCode(false); setCodeSent(false); setCode(''); setError('') }}>Back</button><span /></div>
      <div className="content">
        <h1>Welcome back</h1>
        <p className="muted">{codeSent ? `Enter the code we emailed to ${email.trim()}.` : 'We’ll email you a code to sign in.'}</p>
        <Card className="stack">
          {codeSent ? <CodeField value={code} onChange={setCode} /> : <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />}
          <ErrorText text={error} />
        </Card>
        {codeSent && <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => { setCodeSent(false); setCode('') }}>Send a new code</button>}
      </div>
      <div className="stack-s">
        <button className="btn btn-primary" type="submit" disabled={!ok || busy}>{busy ? (codeSent ? 'Checking…' : 'Sending…') : codeSent ? 'Sign in' : 'Email me a code'}</button>
      </div>
    </form>
  )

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
        <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
          <button type="button" className="link-btn" onClick={() => { setWithCode(true); setError('') }}>Email me a code instead</button>
          <button type="button" className="link-btn" onClick={onForgot}>Forgot your password?</button>
        </div>
      </div>
      <div className="stack-s">
        <button className="btn btn-primary" type="submit" disabled={!ok || busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <GoogleButton onError={setError} />
        <button type="button" className="btn btn-ghost" onClick={onSignUp}>New here? Create an account</button>
      </div>
    </form>
  )
}

function SignUp({ onBack, onSignIn, onPrivacy, importFrom: preset }: { onBack: () => void; onSignIn: () => void; onPrivacy: () => void; importFrom?: string }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [importFrom, setImportFrom] = useState<string | undefined>(preset)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState('')
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const local = listAccounts().filter((a) => a.name.trim() && !a.demo)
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

  async function confirm(e: FormEvent) {
    e.preventDefault()
    if (!codeReady(code) || busy) return
    setBusy(true); setError(''); setNote('')
    const r = await confirmSignUpCode(sentTo, code)
    setBusy(false)
    if (r.error) { haptic('soft'); setError(r.error) } else haptic('success')
  }
  async function resend() {
    setBusy(true); setError(''); setNote('')
    const r = await resendSignUpCode(sentTo)
    setBusy(false)
    if (r.error) setError(r.error); else setNote('New code sent.')
  }

  if (sentTo) return (
    <form className="onboarding" onSubmit={confirm}>
      <div className="row-between"><button type="button" className="btn btn-ghost" onClick={() => { setSentTo(''); setCode(''); setError('') }}>Back</button><span /></div>
      <div className="content">
        <h1>Check your email</h1>
        <p className="muted">Enter the code we sent to <b>{sentTo}</b> to finish creating your account.</p>
        <Card className="stack">
          <CodeField value={code} onChange={setCode} />
          <ErrorText text={error} />
          {note && !error && <p className="small" role="status" style={{ color: 'var(--success)' }}>{note}</p>}
        </Card>
        <p className="small faint">Nothing there after a minute? Check your spam folder, or <button type="button" className="link-btn" onClick={resend} disabled={busy}>send a new code</button>.</p>
      </div>
      <button className="btn btn-primary" type="submit" disabled={!codeReady(code) || busy}>{busy ? 'Checking…' : 'Create my account'}</button>
    </form>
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
          {!preset && local.length > 0 && (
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
