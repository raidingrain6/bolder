import { Glyph } from './Glyph'
// Component library. Small, accessible building blocks used by every screen.

import { useEffect, useId, useState, type ReactNode } from 'react'
import type { Citation } from '../content/citations'
import { formatCitation } from '../content/citations'
import { haptic } from '../lib/haptics'
import { pop, push } from '../lib/nav'
import { onCelebrate, type Celebration } from '../lib/store'
import { EVIDENCE, type EvidenceLevel } from '../lib/types'

// ---------- Icons (inline SVG, stroke style) ----------

const PATHS: Record<string, ReactNode> = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h5v-6h4v6h5V9.5" /></>,
  ladder: <><path d="M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10" /></>,
  chat: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />,
  book: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z" /><path d="M8 7h7" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  leaf: <><path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15Z" /><path d="M5 19 13 11" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="M5 12.5 10 17 19 7" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  send: <path d="M12 19V5M5 12l7-7 7 7" />,
  chevron: <path d="M9 5l7 7-7 7" />,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  heart: <path d="M12 20s-7-4.4-9.3-9A5 5 0 0 1 12 6a5 5 0 0 1 9.3 5c-2.3 4.6-9.3 9-9.3 9Z" />,
  journal: <><path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6V3Z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>,
}

export function Icon({ name, size = 22, label }: { name: keyof typeof PATHS | string; size?: number; label?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden={label ? undefined : true} role={label ? 'img' : undefined} aria-label={label}>
      {PATHS[name]}
    </svg>
  )
}

// ---------- Layout ----------

export function Page({ title, children, onBack, trailing, large = false, className = '' }: {
  title: string; children: ReactNode; onBack?: () => void; trailing?: ReactNode; large?: boolean; className?: string
}) {
  return (
    <div className={`overlay-screen ${className}`} role="dialog" aria-label={title}>
      <div className="inner">
        <div className="screen no-tabs">
          <header className="screen-header">
            <button className="icon-btn" onClick={onBack ?? pop} aria-label="Back"><Icon name="back" /></button>
            {large ? <span className="grow" /> : <span className="title-small">{title}</span>}
            {trailing ?? <span style={{ width: 44 }} />}
          </header>
          {large && <h1>{title}</h1>}
          {children}
        </div>
      </div>
    </div>
  )
}

export function Card({ children, className = '', ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`card ${className}`} {...rest}>{children}</div>
}

export function SectionHeader({ title, subtitle, trailing }: { title: string; subtitle?: string; trailing?: ReactNode }) {
  return (
    <div className="row-between">
      <div>
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="section-sub">{subtitle}</p>}
      </div>
      {trailing}
    </div>
  )
}

// ---------- Inputs ----------

export function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="chip" aria-pressed={selected} onClick={() => { haptic('select'); onClick() }}>
      {children}
    </button>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string
}) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => { haptic('select'); onChange(o.value) }}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function distressColor(value: number, max: number): string {
  const f = value / max
  if (f < 0.35) return 'var(--calm)'
  if (f < 0.7) return 'var(--caution)'
  return 'var(--intense)'
}

export function RatingSlider({ label, value, onChange, min = 0, max = 10, step = 1, low, high, colored = true, suffix = '' }: {
  label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number
  low?: string; high?: string; colored?: boolean; suffix?: string
}) {
  const id = useId()
  const color = colored ? distressColor(value - min, max - min) : 'var(--accent)'
  return (
    <div className="slider" style={{ ['--slider-color' as string]: color }}>
      <div className="slider-top">
        <label htmlFor={id} className="bold">{label}</label>
        <span className="slider-value" style={{ color }} aria-hidden>{value}{suffix}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value}
        aria-valuetext={`${value}${suffix} out of ${max}${suffix}`}
        onChange={(e) => { const v = Number(e.target.value); if (v !== value) haptic('select'); onChange(v) }} />
      {(low || high) && <div className="slider-ends"><span>{low}</span><span>{high}</span></div>}
    </div>
  )
}

export function TextField({ label, hint, value, onChange, placeholder, rows = 3, single = false }: {
  label: string; hint?: string; value: string; onChange: (v: string) => void; placeholder?: string; rows?: number; single?: boolean
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <span className="hint">{hint}</span>}
      {single
        ? <input id={id} className="input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        : <textarea id={id} className="textarea" rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
    </div>
  )
}

export function Toggle({ label, detail, checked, onChange }: { label: string; detail?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="toggle-row">
      <label htmlFor={id} className="grow">
        <span className="bold" style={{ display: 'block' }}>{label}</span>
        {detail && <span className="small muted">{detail}</span>}
      </label>
      <span className="switch">
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => { haptic('select'); onChange(e.target.checked) }} />
        <span />
      </span>
    </div>
  )
}

// ---------- Indicators ----------

export function Ring({ progress, size = 64, stroke = 7, color = 'var(--accent)', children, label }: {
  progress: number; size?: number; stroke?: number; color?: string; children?: ReactNode; label?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const p = Math.max(0, Math.min(1, progress))
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(p * 100)}%`}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - p)} />
      </svg>
      <div className="ring-label" aria-hidden>{children}</div>
    </div>
  )
}

export function Bar({ value, color }: { value: number; color?: string }) {
  return <div className="bar" aria-hidden><span style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, ['--bar-color' as string]: color }} /></div>
}

export function Tag({ children, color }: { children: ReactNode; color?: string }) {
  const style = color ? { ['--tag-bg' as string]: `color-mix(in srgb, ${color} 15%, transparent)`, ['--tag-fg' as string]: color } : undefined
  return <span className="tag" style={style}>{children}</span>
}

export function Stat({ value, label, icon }: { value: ReactNode; label: string; icon?: string }) {
  return (
    <div className="stat">
      <span className="big-number">{icon && <span aria-hidden style={{ marginRight: 6, color: 'var(--accent)' }}><Glyph e={icon} size={20} /></span>}{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  )
}

// ---------- Empty state ----------

/** One layout for every "nothing here yet" screen: icon, what it is, what to do next. */
export function EmptyState({ icon, title, children, action }: { icon: string; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="icon-tile lg" aria-hidden><Glyph e={icon} /></span>
      <p className="bold">{title}</p>
      <p className="small muted">{children}</p>
      {action}
    </div>
  )
}

// ---------- Toast (quiet success confirmation) ----------

type ToastListener = (msg: string) => void
const toastListeners = new Set<ToastListener>()
export function toast(msg: string): void { toastListeners.forEach((l) => l(msg)) }

export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined
    const l: ToastListener = (m) => { setMsg(m); haptic('tap'); clearTimeout(t); t = setTimeout(() => setMsg(null), 2600) }
    toastListeners.add(l)
    return () => { toastListeners.delete(l); clearTimeout(t) }
  }, [])
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {msg && <div className="toast"><Icon name="check" size={16} /> {msg}</div>}
    </div>
  )
}

// ---------- Evidence ----------

const EVIDENCE_ICON: Record<EvidenceLevel, string> = { strong: '◆', moderate: '◇', clinical: '✚', practical: '•' }

export function EvidenceBadge({ level }: { level: EvidenceLevel }) {
  return <span className={`evidence ${level}`} title={EVIDENCE[level].description}><span aria-hidden>{EVIDENCE_ICON[level]}</span>{EVIDENCE[level].label}</span>
}

export function WhyThisWorks({ text, sources, evidence, title = 'Why this works' }: {
  text: string; sources?: Citation[]; evidence?: EvidenceLevel; title?: string
}) {
  return (
    <details className="why">
      <summary><span><Glyph e="🔬" /> {title}</span></summary>
      <div className="stack-s" style={{ marginTop: 10 }}>
        {evidence && <div><EvidenceBadge level={evidence} /></div>}
        <p className="small">{text}</p>
        {sources && sources.length > 0 && (
          <ol className="sources">{sources.map((s) => <li key={s.id}>{formatCitation(s)}</li>)}</ol>
        )}
      </div>
    </details>
  )
}

export function NotTherapyFootnote() {
  return (
    <p className="footnote">
      Bolder is self-help, not therapy, and can’t promise anxiety will disappear.{' '}
      <button onClick={() => push({ name: 'safety' })}>Get support</button>
    </p>
  )
}

// ---------- Sheet ----------

export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        {children}
      </div>
    </div>
  )
}

// ---------- Celebration overlay ----------

const BURST = ['var(--accent)', 'var(--warm)', 'var(--calm)', 'var(--caution)', 'var(--accent)', 'var(--success)', 'var(--warm)', 'var(--calm)']

export function CelebrationHost() {
  const [item, setItem] = useState<Celebration | null>(null)
  useEffect(() => onCelebrate((c) => { haptic('success'); setItem(c) }), [])
  if (!item) return null
  return (
    <div className="celebration-backdrop" onClick={() => setItem(null)} role="alertdialog" aria-modal="true" aria-label={item.title}>
      <div className="celebration-card" onClick={(e) => e.stopPropagation()}>
        {BURST.map((b, i) => {
          const angle = (i / BURST.length) * Math.PI * 2
          return <span key={i} className="burst" aria-hidden style={{ ['--dx' as string]: `${Math.cos(angle) * 120}px`, ['--dy' as string]: `${Math.sin(angle) * 110}px`, animationDelay: `${i * 30}ms`, background: b }} />
        })}
        <div className="celebration-icon" aria-hidden><Glyph e={item.icon} /></div>
        <h2>{item.title}</h2>
        <p className="muted">{item.message}</p>
        <button className="btn btn-primary" style={{ marginTop: 8 }} onClick={() => setItem(null)} autoFocus>Nice</button>
      </div>
    </div>
  )
}

/** Leaf button shown on every tab: one tap to Calm Mode. */
export function CalmButton() {
  return (
    <button className="icon-btn" aria-label="Calm Mode" onClick={() => { haptic('tap'); push({ name: 'calm' }) }}
      style={{ color: 'var(--calm)' }}>
      <Icon name="leaf" />
    </button>
  )
}
