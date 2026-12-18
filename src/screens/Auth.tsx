import { Glyph } from '../components/Glyph'
import { useEffect, useState } from 'react'
import { Card, Icon, TextField, Toggle } from '../components/ui'
import {
  checkPin, createAccount, listAccounts, lockoutSeconds, pinSupported, recordPinResult, removeAccount, setPin, type Account,
} from '../lib/accounts'
import { haptic } from '../lib/haptics'
import { openAccount, startDemo, updateProfile } from '../lib/store'

type Mode = { kind: 'home' } | { kind: 'create' } | { kind: 'pin'; account: Account }

/** Shown when no profile is open: first-run welcome, profile picker, new profile, PIN unlock. */
export function AuthScreen() {
  const [mode, setMode] = useState<Mode>({ kind: 'home' })
  const [accounts, setAccounts] = useState(listAccounts)
  const refresh = () => setAccounts(listAccounts())

  if (mode.kind === 'create') return <CreateProfile onBack={() => setMode({ kind: 'home' })} />
  if (mode.kind === 'pin') return <Unlock account={mode.account} onBack={() => { refresh(); setMode({ kind: 'home' }) }} />

  const open = (a: Account) => {
    haptic('tap')
    if (a.pin) setMode({ kind: 'pin', account: a })
    else openAccount(a.id)
  }

  return (
    <div className="onboarding">
      <div className="content">
        <div className="hero-icon" aria-hidden><Glyph e="🌱" /></div>
        <h1 style={{ fontSize: 34, textAlign: 'center' }}>{accounts.length ? 'Welcome back' : 'Bolder'}</h1>
        <p className="muted" style={{ textAlign: 'center', fontSize: 18 }}>
          {accounts.length
            ? 'Who’s practising today?'
            : 'Build social confidence one small, doable step at a time, using methods from cognitive behavioural therapy.'}
        </p>

        {accounts.length > 0 ? (
          <div className="stack-s">
            {accounts.map((a) => (
              <button key={a.id} className="card card-pressable row" onClick={() => open(a)} data-testid="profile">
                <span className="avatar" aria-hidden>{a.name.slice(0, 1).toUpperCase()}</span>
                <span className="grow bold" style={{ fontSize: 18 }}>{a.name}</span>
                {a.pin ? <span aria-label="PIN protected"><Icon name="lock" size={18} /></span> : <Icon name="chevron" size={18} />}
              </button>
            ))}
          </div>
        ) : (
          <Card className="stack-s">
            {[['🪜', 'A gentle programme that builds up over weeks'], ['🧪', 'Test your fears against what actually happens'], ['📝', 'A thought journal to catch thinking traps'], ['🌿', 'Calm tools for anxious moments']].map(([icon, text]) => (
              <div key={text} className="row"><span className="feature-icon" aria-hidden><Glyph e={icon} size={20} /></span><span>{text}</span></div>
            ))}
          </Card>
        )}
      </div>
      <div className="stack-s">
        <button className="btn btn-primary" onClick={() => setMode({ kind: 'create' })} data-testid="create-profile">
          {accounts.length ? <><Icon name="plus" /> Add a profile</> : 'Get started'}
        </button>
        <button className="btn btn-ghost" onClick={() => { haptic('tap'); startDemo() }} data-testid="demo">Explore with demo data</button>
        <p className="tiny faint" style={{ textAlign: 'center' }}>No email or password needed. Everything stays on this phone.</p>
      </div>
    </div>
  )
}

function CreateProfile({ onBack }: { onBack: () => void }) {
  const [name, setName] = useState('')
  const [usePin, setUsePin] = useState(false)
  const [pin, setPinValue] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const pinOk = !usePin || (/^\d{4,6}$/.test(pin) && pin === confirm)

  async function create() {
    if (!name.trim() || !pinOk || busy) return
    setBusy(true)
    const account = createAccount(name)
    if (usePin) await setPin(account.id, pin)
    openAccount(account.id)
    updateProfile({ name: name.trim() })
  }

  return (
    <div className="onboarding">
      <div className="row-between"><button className="btn btn-ghost" onClick={onBack}>Back</button><span /></div>
      <div className="content">
        <h1>Create your profile</h1>
        <p className="muted">Your profile and everything you write stay on this phone. No email, no password, no tracking.</p>
        <Card className="stack">
          <TextField single label="What should we call you?" value={name} onChange={setName} placeholder="First name or a nickname" />
          {pinSupported() ? (
            <>
              <Toggle label="Lock with a PIN" detail="Good for a shared phone. Keeps your journal private." checked={usePin} onChange={setUsePin} />
              {usePin && (
                <>
                  <PinField label="Choose a 4–6 digit PIN" value={pin} onChange={setPinValue} />
                  <PinField label="Type it again" value={confirm} onChange={setConfirm} />
                  {confirm.length >= 4 && pin !== confirm && <p className="small" style={{ color: 'var(--intense)' }}>The PINs don’t match.</p>}
                  <p className="tiny faint">If you forget it, the only way back in is to delete this profile. There’s no recovery, because nothing is stored online.</p>
                </>
              )}
            </>
          ) : (
            <p className="tiny faint">A PIN lock is available in the installed app (it needs a secure connection).</p>
          )}
        </Card>
      </div>
      <button className="btn btn-primary" disabled={!name.trim() || !pinOk || busy} onClick={create} data-testid="create-submit">Continue</button>
    </div>
  )
}

function PinField({ label, value, onChange, autoFocus }: { label: string; value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <div className="field">
      <label>
        <span className="label" style={{ display: 'block', marginBottom: 6 }}>{label}</span>
        <input aria-label={label} className="input pin-input" type="password" inputMode="numeric" pattern="[0-9]*" autoComplete="off" maxLength={6}
          autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))} />
      </label>
    </div>
  )
}

function Unlock({ account, onBack }: { account: Account; onBack: () => void }) {
  const [pin, setPinValue] = useState('')
  const [error, setError] = useState('')
  const [wait, setWait] = useState(lockoutSeconds(account.id))
  const [forgot, setForgot] = useState(false)

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(lockoutSeconds(account.id)), 1000)
    return () => clearTimeout(t)
  }, [wait, account.id])

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    if (pin.length < 4 || wait > 0) return
    const ok = await checkPin(account.id, pin)
    recordPinResult(account.id, ok)
    if (ok) { haptic('success'); openAccount(account.id); return }
    haptic('soft')
    setPinValue('')
    setError('That PIN isn’t right.')
    setWait(lockoutSeconds(account.id))
  }

  return (
    <div className="onboarding">
      <div className="row-between"><button className="btn btn-ghost" onClick={onBack}>Back</button><span /></div>
      <form className="content" onSubmit={submit}>
        <span className="avatar large" aria-hidden style={{ alignSelf: 'center' }}>{account.name.slice(0, 1).toUpperCase()}</span>
        <h1 style={{ fontSize: 28, textAlign: 'center' }}>Hi, {account.name}</h1>
        <PinField label="Enter your PIN" value={pin} onChange={(v) => { setPinValue(v); setError('') }} autoFocus />
        {error && <p className="small" role="alert" style={{ color: 'var(--intense)' }}>{error}</p>}
        {wait > 0 && <p className="small muted" role="status">Too many tries. Try again in {wait}s.</p>}
        <button className="btn btn-primary" type="submit" disabled={pin.length < 4 || wait > 0}>Unlock</button>
        <button type="button" className="btn btn-ghost" onClick={() => setForgot(!forgot)}>Forgot PIN?</button>
        {forgot && (
          <Card className="stack-s">
            <p className="small">Your data is only on this phone and the PIN isn’t stored anywhere, so it can’t be recovered. You can delete this profile and start again.</p>
            <button type="button" className="btn btn-danger" onClick={() => {
              if (confirm(`Delete ${account.name}’s profile and all its data? This can’t be undone.`)) { removeAccount(account.id); onBack() }
            }}>Delete this profile</button>
          </Card>
        )}
      </form>
    </div>
  )
}
