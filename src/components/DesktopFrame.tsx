// On a laptop or desktop, Bolder is shown the way it's meant to be used: running inside a phone,
// with a QR code to open it on your own phone. The app itself runs in the frame at phone size,
// so everything inside behaves exactly as it does on a real phone.

import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'

const PHONE_W = 390
const PHONE_H = 844
const BEZEL = 14
/** The address the QR code opens: always the app's own domain (a phone can't reach localhost, and it's the address to remember). */
const PHONE_URL = 'https://getbolder.app'

const VIEW_KEY = 'bolder:desktop-view'

/** A computer big enough for the phone frame (not a phone, not the installed app, not inside the frame). */
function isDesktop(): boolean {
  if (window.top !== window.self) return false // already inside the frame
  if (location.pathname.replace(/\/$/, '') === '/privacy') return false
  if (matchMedia('(display-mode: standalone)').matches) return false
  return matchMedia('(min-width: 500px) and (min-height: 520px) and (pointer: fine)').matches
}

/** On a computer, someone can choose the whole window over the phone frame. */
export function wantsFullWindow(): boolean {
  return isDesktop() && localStorage.getItem(VIEW_KEY) === 'full'
}

function setView(view: 'full' | 'phone') {
  if (view === 'full') localStorage.setItem(VIEW_KEY, 'full')
  else localStorage.removeItem(VIEW_KEY)
  location.reload()
}

/** True when this page should show the phone frame instead of the app itself. */
export function wantsFrame(): boolean {
  if (new URLSearchParams(location.search).has('app')) return false
  return isDesktop() && !wantsFullWindow()
}

/** In the full-window view, the way back to the phone frame. */
export function PhoneViewButton() {
  return <button className="desk-view-btn" onClick={() => setView('phone')}>Phone view</button>
}

export function DesktopFrame() {
  // Anything in the address (a sign-in link, Google's return) is handed to the app inside the frame.
  const [src] = useState(() => {
    const q = new URLSearchParams(location.search)
    q.set('app', '1')
    return `/?${q}${location.hash}`
  })
  const [scale, setScale] = useState(1)
  const [showSide, setShowSide] = useState(false)
  const qr = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = 'dark'
    if (location.search || location.hash) history.replaceState(null, '', '/')
    const fit = () => setScale(Math.min(1, (innerHeight - 48) / (PHONE_H + BEZEL * 2), (innerWidth - 32) / (PHONE_W + BEZEL * 2)))
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])

  useEffect(() => (qr.current ? drawLivingQR(qr.current, PHONE_URL) : undefined), [])

  const w = (PHONE_W + BEZEL * 2) * scale, h = (PHONE_H + BEZEL * 2) * scale
  return (
    <div className={`desk${showSide ? ' desk-show-side' : ''}`}>
      {/* In a narrow window the side panel is folded away behind this button. */}
      <button className="desk-qr-btn" onClick={() => setShowSide(!showSide)} aria-expanded={showSide}>
        {showSide ? 'Close' : 'Open on your phone'}
      </button>
      <aside className="desk-side" onClick={() => setShowSide(false)}>
        <p className="desk-word">Bolder</p>
        <p className="desk-line">A self-help app for social confidence, made for your phone.</p>
        <div className="desk-qr">
          <canvas ref={qr} aria-label="QR code that opens Bolder on your phone" role="img" />
          <span>Scan to open Bolder on your phone, then add it to your home screen. It opens full-screen, like any other app.</span>
        </div>
        <p className="desk-small">Or try it right here: the phone works with your mouse and keyboard.</p>
        <button className="desk-full-btn" onClick={(e) => { e.stopPropagation(); setView('full') }}>Use the full window instead</button>
      </aside>
      <div className="desk-phone" style={{ width: w, height: h }}>
        <div className="desk-bezel" style={{ transform: `scale(${scale})` }}>
          <iframe src={src} title="Bolder" allow="microphone; autoplay; clipboard-write; identity-credentials-get" />
        </div>
      </div>
    </div>
  )
}

/**
 * The QR code as a small living thing: a cloud of blossom-pink particles drifts
 * on a dark tile, gathers into the code's modules as the tile turns light, then
 * rests as an ordinary high-contrast QR with a slow highlight passing over it
 * now and then. The resting frame is a plain QR, so any phone camera reads it.
 */
function drawLivingQR(canvas: HTMLCanvasElement, text: string): () => void {
  const SIZE = 128
  const dpr = Math.min(3, window.devicePixelRatio || 1)
  canvas.width = SIZE * dpr
  canvas.height = SIZE * dpr
  const ctx = canvas.getContext('2d')!
  ctx.scale(dpr, dpr)

  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' })
  const n = qr.modules.size
  const margin = 1
  const cell = SIZE / (n + margin * 2)
  const dark: { x: number; y: number; d: number }[] = []
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!qr.modules.get(r, c)) continue
    const x = (c + margin) * cell, y = (r + margin) * cell
    dark.push({ x, y, d: Math.hypot(x + cell / 2 - SIZE / 2, y + cell / 2 - SIZE / 2) / (SIZE / 2) })
  }
  // Each module is reached by one particle from the cloud; a few more just sparkle.
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const parts = dark.map((m) => {
    const a = rnd() * Math.PI * 2, rad = 18 + rnd() * 44
    return { m, a, rad, spin: 0.35 + rnd() * 0.5, delay: m.d * 0.55 + rnd() * 0.35, tint: rnd() }
  })
  const sparks = Array.from({ length: 14 }, () => ({ x: rnd() * SIZE, y: rnd() * SIZE, p: rnd() * 6, s: 0.6 + rnd() * 0.8 }))

  const PINK = [240, 139, 174], PALE = [255, 226, 238], PLUM = [42, 15, 28], LIGHT = [255, 241, 245], NIGHT = [29, 18, 25]
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i]! - v) * t))
  const rgb = (c: number[], al = 1) => `rgba(${c[0]},${c[1]},${c[2]},${al})`
  const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)
  const GATHER = 1.9, SETTLE = 2.6, SWEEP_EVERY = 6.5

  const draw = (t: number) => {
    const bgT = ease((t - 1.0) / 1.4)
    ctx.fillStyle = rgb(mix(NIGHT, LIGHT, bgT))
    ctx.fillRect(0, 0, SIZE, SIZE)
    // A slow diagonal highlight, only once the code has settled
    const since = t - SETTLE
    const sweep = since > 0.8 ? ((since - 0.8) % SWEEP_EVERY) / 1.6 : -1
    for (const p of parts) {
      const k = ease((t - p.delay) / GATHER) // 0 in the cloud, 1 in place
      const cx = p.m.x + cell / 2, cy = p.m.y + cell / 2
      const ang = p.a + t * p.spin
      const fx = SIZE / 2 + Math.cos(ang) * p.rad, fy = SIZE / 2 + Math.sin(ang) * p.rad * 0.8
      const x = fx + (cx - fx) * k, y = fy + (cy - fy) * k
      const solid = ease((t - p.delay - GATHER * 0.7) / 0.6) // dot grows into its square
      let col = mix(mix(PALE, PINK, p.tint), PLUM, ease((t - 1.1 - p.m.d * 0.4) / 1.2))
      if (sweep >= 0 && sweep <= 1) {
        const band = (p.m.x + p.m.y) / (SIZE * 2) - (sweep * 1.4 - 0.2)
        const glow = Math.max(0, 1 - Math.abs(band) * 9)
        col = mix(col, [120, 38, 78], glow * 0.85)
      }
      ctx.fillStyle = rgb(col)
      const size = cell * (0.38 + 0.62 * solid) + 0.35 * solid
      const r = size / 2 * (1 - solid * 0.62)
      ctx.beginPath()
      ctx.roundRect(x - size / 2, y - size / 2, size, size, r)
      ctx.fill()
    }
    // Sparkles drift in the cloud and fade as the code forms
    const sparkAl = 1 - ease((t - 1.2) / 1.2)
    if (sparkAl > 0) for (const s of sparks) {
      const tw = 0.5 + 0.5 * Math.sin(t * 3 + s.p)
      ctx.fillStyle = rgb(PALE, sparkAl * tw * 0.9)
      ctx.beginPath()
      ctx.arc(s.x + Math.sin(t + s.p) * 3, s.y + Math.cos(t * 0.8 + s.p) * 3, s.s, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(SETTLE + 1); return () => {} }
  let raf = 0
  const start = performance.now()
  const loop = (now: number) => { draw((now - start) / 1000); raf = requestAnimationFrame(loop) }
  raf = requestAnimationFrame(loop)
  return () => cancelAnimationFrame(raf)
}
