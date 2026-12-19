// Glowing particle effects drawn on a 2D canvas: the welcome wordmark with its flock of birds,
// the breathing orb, and the petal burst that flies into your progress when you finish something.
// Everything reacts to a finger or mouse: particles scatter away from it and drift back.
// With "reduce motion" on, particles sit still and nothing flies on its own.

import { useEffect, useRef } from 'react'
import { onReward } from '../lib/store'

const DUSK = ['#ffa3c2', '#f47aa3', '#ffc6d8', '#ffd7a6', '#f6b56f', '#fff1f5', '#e9628f']
const DAWN = ['#c9386a', '#b5385f', '#e0708f', '#d98a3a', '#c76a2b', '#9e2f55', '#e38aa5']
const BIRDS_DARK = ['#ffc6d8', '#ffd7a6', '#fff1f5']
const BIRDS_LIGHT = ['#9e2f55', '#b5385f', '#c76a2b']
const CALM = ['#7fd6cc', '#a8ece3', '#5cc9bd', '#d9fff9', '#9fd8ff']

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const isLight = () => document.documentElement.dataset.theme === 'light'

const spriteCache = new Map<string, HTMLCanvasElement>()
/** A soft glowing dot, drawn once per colour: copying an image is far cheaper than a gradient per particle. */
function sprite(color: string, light: boolean): HTMLCanvasElement {
  const key = color + light
  let c = spriteCache.get(key)
  if (c) return c
  c = document.createElement('canvas'); c.width = c.height = 32
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  if (light) { r.addColorStop(0, color); r.addColorStop(0.35, color + 'cc'); r.addColorStop(1, color + '00') }
  else { r.addColorStop(0, '#ffffff'); r.addColorStop(0.12, color); r.addColorStop(0.38, color + '55'); r.addColorStop(1, color + '00') }
  g.fillStyle = r; g.fillRect(0, 0, 32, 32)
  spriteCache.set(key, c)
  return c
}

interface P { x: number; y: number; vx: number; vy: number; s: number; c: number; ph: number }
interface Pointer { x: number; y: number }
const FAR: Pointer = { x: -1e5, y: -1e5 }

/** Push a particle away from the pointer, with a little swirl so it scatters rather than hitting a wall. */
function repel(p: P, ptr: Pointer, R: number, dt: number) {
  const dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy
  if (d2 >= R * R || d2 < 0.01) return
  const d = Math.sqrt(d2), f = (1 - d / R) * 2.6 * dt
  p.vx += ((dx / d) - (dy / d) * 0.35) * f + (Math.random() - 0.5) * 0.6 * dt
  p.vy += ((dy / d) + (dx / d) * 0.35) * f + (Math.random() - 0.5) * 0.6 * dt
}

/** Shared canvas plumbing: sizing for sharp pixels, a frame loop that pauses off-screen, pointer tracking. */
function useCanvasLoop(
  ref: React.RefObject<HTMLCanvasElement | null>,
  setup: (w: number, h: number) => void,
  frame: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number, ptr: Pointer) => void,
  deps: unknown[],
) {
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    let w = 0, h = 0, raf = 0, last = performance.now(), visible = true
    const t0 = last
    let ptr: Pointer = FAR
    const size = () => {
      const r = cv.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      if (Math.round(r.width) === w && Math.round(r.height) === h) return
      w = Math.round(r.width); h = Math.round(r.height)
      cv.width = Math.max(1, w * dpr); cv.height = Math.max(1, h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (w > 10 && h > 10) setup(w, h)
    }
    size()
    const ro = new ResizeObserver(size); ro.observe(cv)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting }); io.observe(cv)
    const move = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); ptr = { x: e.clientX - r.left, y: e.clientY - r.top } }
    const away = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || e.type === 'pointerleave') ptr = FAR }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', move, { passive: true })
    window.addEventListener('pointerup', away)
    window.addEventListener('pointercancel', away)
    document.documentElement.addEventListener('pointerleave', away)
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      // Time-based steps keep the motion the same speed at 30, 60 or 120 frames a second.
      const dt = Math.min(3, (now - last) / 16.7); last = now
      if (!visible || w < 10) return
      frame(ctx, w, h, (now - t0) / 1000, dt, ptr)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect()
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', move)
      window.removeEventListener('pointerup', away); window.removeEventListener('pointercancel', away)
      document.documentElement.removeEventListener('pointerleave', away)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

// ---------------------------------------------------------------------------
// Welcome: the wordmark and the birds
// ---------------------------------------------------------------------------

interface WordP extends P { hx: number; hy: number; delay: number }
interface Bird { x: number; base: number; sc: number; sp: number; ph: number; fs: number; pts: (P & { u: number; j: number })[] }

/** The wordmark (or a blossom) drawn in particles, with a few particle birds gliding past. Fills its parent. */
export function ParticleHero({ word = 'Bolder', y = 0.42, shape = 'text' }: { word?: string; y?: number; shape?: 'text' | 'blossom' }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const s = useRef({ word: [] as WordP[], birds: [] as Bird[], dust: [] as (P & { dx: number; dy: number })[], start: 0 })

  useCanvasLoop(ref, (W, H) => {
    const still = reduced()
    const off = document.createElement('canvas'); off.width = W; off.height = H
    const g = off.getContext('2d', { willReadFrequently: true })!
    const size = Math.min(W * 0.3, 150)
    g.font = `600 ${size}px Erode, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillStyle = '#fff'
    if (shape === 'blossom') {
      // Five round petals around a centre, like the blossoms on the progress tree.
      const r = Math.min(W, H) * 0.3, cx = W / 2, cy = H * y
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5
        g.beginPath(); g.ellipse(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, r * 0.5, r * 0.42, a, 0, Math.PI * 2); g.fill()
      }
    } else g.fillText(word, W / 2, H * y)
    const data = g.getImageData(0, 0, W, H).data
    const pts: [number, number][] = []
    for (let yy = 0; yy < H; yy += 2) for (let x = 0; x < W; x += 2) if (data[(yy * W + x) * 4 + 3] > 140) pts.push([x, yy])
    const cap = 2400, keep = pts.length > cap ? pts.filter(() => Math.random() < cap / pts.length) : pts
    let minX = W, maxX = 0
    for (const [x] of keep) { if (x < minX) minX = x; if (x > maxX) maxX = x }
    const n = DUSK.length
    s.current.word = keep.map(([x, yy]) => ({
      x: still ? x : Math.random() * W, y: still ? yy : Math.random() * H, vx: 0, vy: 0, hx: x, hy: yy,
      s: 1.8 + Math.random() * 1.8, c: (Math.random() * n) | 0, ph: Math.random() * 6.28,
      delay: ((x - minX) / Math.max(1, maxX - minX)) * 0.6 + Math.random() * 0.2,
    }))
    const ext = shape === 'blossom' ? Math.min(W, H) * 0.34 : size * 0.65
    const top = H * y - ext, bottom = H * y + ext
    const lanes = [Math.max(30, top - 60), Math.max(50, top - 120), bottom + 40, bottom + 90]
    s.current.birds = Array.from({ length: 5 }, (_, i) => {
      const sc = 1 + Math.random() * 0.6
      const bird: Bird = { x: Math.random() * W, base: lanes[i % lanes.length], sc, sp: still ? 0 : 0.35 + Math.random() * 0.4, ph: Math.random() * 6.28, fs: 5 + Math.random() * 2, pts: [] }
      bird.pts = Array.from({ length: 40 }, (_, k) => ({ u: (k / 39) * 2 - 1, j: (Math.random() - 0.5) * 2.2, x: bird.x, y: bird.base, vx: 0, vy: 0, s: 1.3 + Math.random() * 1.4, c: (Math.random() * 3) | 0, ph: 0 }))
      return bird
    })
    s.current.dust = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, dx: (Math.random() - 0.5) * 0.12, dy: still ? 0 : -0.05 - Math.random() * 0.12, s: 1.4 + Math.random() * 2, c: (Math.random() * n) | 0, ph: Math.random() * 6.28 }))
    s.current.start = performance.now()
  }, (ctx, W, H, t, dt, ptr) => {
    const light = isLight()
    const pal = light ? DAWN : DUSK, birdPal = light ? BIRDS_LIGHT : BIRDS_DARK
    const sprites = pal.map((c) => sprite(c, light)), birdSprites = birdPal.map((c) => sprite(c, light))
    const since = (performance.now() - s.current.start) / 1000
    const k = 0.042 * dt, damp = Math.pow(0.86, dt)
    ctx.clearRect(0, 0, W, H)
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter'

    for (const p of s.current.dust) {
      repel(p, ptr, 74, dt)
      p.x += (p.dx + p.vx) * dt; p.y += (p.dy + p.vy) * dt; p.vx *= Math.pow(0.92, dt); p.vy *= Math.pow(0.92, dt)
      if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W }
      if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10
      ctx.globalAlpha = 0.15 + 0.2 * (0.5 + 0.5 * Math.sin(t * 1.3 + p.ph))
      ctx.drawImage(sprites[p.c], p.x - p.s, p.y - p.s, p.s * 2, p.s * 2)
    }

    for (const p of s.current.word) {
      const ramp = Math.max(0, Math.min(1, (since - p.delay) / 0.5))
      p.vx += (p.hx + Math.sin(t * 0.9 + p.ph) * 0.7 - p.x) * k * ramp
      p.vy += (p.hy + Math.cos(t * 0.8 + p.ph) * 0.7 - p.y) * k * ramp
      repel(p, ptr, 74, dt)
      p.vx *= damp; p.vy *= damp; p.x += p.vx * dt; p.y += p.vy * dt
      const sp = Math.min(1, Math.hypot(p.vx, p.vy) / 6), r = p.s * (1 + sp * 0.6)
      ctx.globalAlpha = (light ? 0.85 : 0.82 + 0.18 * Math.sin(t * 2 + p.ph * 3)) * (1 - sp * 0.25)
      ctx.drawImage(sprites[p.c], p.x - r, p.y - r, r * 2, r * 2)
    }

    for (const b of s.current.birds) {
      const step = b.sp * dt
      b.x += step
      if (b.x > W + 70) { b.x = -70; for (const p of b.pts) p.x -= W + 140 }
      const by = b.base + Math.sin(t * 0.7 + b.ph) * 16
      const flap = reduced() ? 0.4 : Math.sin(t * b.fs + b.ph)
      for (const p of b.pts) {
        const a = Math.abs(p.u)
        const tx = b.x + p.u * 24 * b.sc
        const ty = by + (-Math.pow(a, 0.75) * 13 * flap + a * a * 4 - (1 - a) * 3) * b.sc + p.j
        p.vx += (tx - p.x) * 0.09 * dt; p.vy += (ty - p.y) * 0.09 * dt
        repel(p, ptr, 74, dt)
        p.vx *= Math.pow(0.8, dt); p.vy *= Math.pow(0.8, dt); p.x += p.vx * dt + step * 0.2; p.y += p.vy * dt
        ctx.globalAlpha = 0.75
        ctx.drawImage(birdSprites[p.c], p.x - p.s, p.y - p.s, p.s * 2, p.s * 2)
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  }, [word, y, shape])

  return <canvas ref={ref} className="particle-canvas" aria-hidden />
}

// ---------------------------------------------------------------------------
// Calm: a breathing orb of particles
// ---------------------------------------------------------------------------

/** A ring of particles that grows and shrinks with the breath. `scale` is 0.5 to 1. */
export function ParticleOrb({ scale, seconds }: { scale: number; seconds: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const target = useRef({ from: scale, to: scale, at: performance.now(), dur: seconds })
  useEffect(() => {
    const cur = target.current
    const now = performance.now()
    const p = Math.min(1, (now - cur.at) / (cur.dur * 1000))
    const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
    target.current = { from: cur.from + (cur.to - cur.from) * ease, to: scale, at: now, dur: Math.max(0.3, seconds) }
  }, [scale, seconds])
  const pts = useRef<(P & { a: number; rr: number })[]>([])

  useCanvasLoop(ref, () => {
    pts.current = Array.from({ length: 900 }, () => {
      const a = Math.random() * Math.PI * 2
      // Most particles sit on the rim; some fill the inside softly.
      const rr = Math.random() < 0.7 ? 0.92 + Math.random() * 0.1 : Math.sqrt(Math.random()) * 0.9
      return { a, rr, x: 0, y: 0, vx: 0, vy: 0, s: 1.5 + Math.random() * 1.8, c: (Math.random() * CALM.length) | 0, ph: Math.random() * 6.28 }
    })
  }, (ctx, W, H, t, dt, ptr) => {
    const tg = target.current
    const p = Math.min(1, (performance.now() - tg.at) / (tg.dur * 1000))
    const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
    const sc = tg.from + (tg.to - tg.from) * ease
    const R = Math.min(W, H) * 0.46 * sc, cx = W / 2, cy = H / 2
    const sprites = CALM.map((c) => sprite(c, false))
    const still = reduced()
    ctx.clearRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'lighter'
    for (const q of pts.current) {
      const a = q.a + (still ? 0 : t * 0.05 * (q.rr > 0.9 ? 1 : -0.6))
      const wob = still ? 0 : Math.sin(t * 1.2 + q.ph) * 2.5
      const tx = cx + Math.cos(a) * (R * q.rr + wob), ty = cy + Math.sin(a) * (R * q.rr + wob)
      if (q.x === 0 && q.y === 0) { q.x = tx; q.y = ty }
      q.vx += (tx - q.x) * 0.05 * dt; q.vy += (ty - q.y) * 0.05 * dt
      repel(q, ptr, 60, dt)
      q.vx *= Math.pow(0.85, dt); q.vy *= Math.pow(0.85, dt); q.x += q.vx * dt; q.y += q.vy * dt
      ctx.globalAlpha = q.rr > 0.9 ? 0.85 : 0.35
      ctx.drawImage(sprites[q.c], q.x - q.s, q.y - q.s, q.s * 2, q.s * 2)
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  }, [])

  return <canvas ref={ref} className="particle-canvas" aria-hidden />
}

// ---------------------------------------------------------------------------
// Rewards: petals fly from where you tapped into your progress
// ---------------------------------------------------------------------------

interface Fly extends P { tx: number; ty: number; born: number; target: boolean }

/** Mount once. Each reward bursts petals from the last tap and sends them to the [data-reward-target] on screen. */
export function RewardLayer() {
  const ref = useRef<HTMLCanvasElement>(null)
  const fly = useRef<Fly[]>([])
  const lastTap = useRef({ x: window.innerWidth / 2, y: window.innerHeight * 0.6 })

  useEffect(() => {
    const tap = (e: PointerEvent) => { lastTap.current = { x: e.clientX, y: e.clientY } }
    window.addEventListener('pointerdown', tap, { passive: true })
    const off = onReward((xp) => {
      if (reduced()) return
      const el = [...document.querySelectorAll<HTMLElement>('[data-reward-target]')].find((e) => e.offsetParent !== null)
      const r = el?.getBoundingClientRect()
      const onScreen = !!r && r.bottom > 0 && r.top < window.innerHeight
      const { x, y } = lastTap.current
      const n = Math.min(90, 24 + xp * 2), now = performance.now()
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 7
        fly.current.push({
          x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 3, s: 3 + Math.random() * 3, c: (Math.random() * DUSK.length) | 0, ph: 0,
          tx: onScreen ? r!.left + r!.width / 2 : x + (Math.random() - 0.5) * 200, ty: onScreen ? r!.top + r!.height / 2 : -40,
          born: now + i * 6, target: onScreen,
        })
      }
    })
    return () => { window.removeEventListener('pointerdown', tap); off() }
  }, [])

  useCanvasLoop(ref, () => {}, (ctx, W, H, _t, dt) => {
    const list = fly.current
    ctx.clearRect(0, 0, W, H)
    if (!list.length) return
    const light = isLight()
    const sprites = (light ? DAWN : DUSK).map((c) => sprite(c, light))
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter'
    const now = performance.now()
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i]
      if (now < p.born) continue
      const age = (now - p.born) / 1000
      const pull = Math.min(1, age / 0.7) * 0.06 * dt
      p.vx += (p.tx - p.x) * pull; p.vy += (p.ty - p.y) * pull + (age < 0.4 ? 0.15 * dt : 0)
      p.vx *= Math.pow(0.88, dt); p.vy *= Math.pow(0.88, dt); p.x += p.vx * dt; p.y += p.vy * dt
      const arrived = age > 0.35 && Math.hypot(p.tx - p.x, p.ty - p.y) < 12
      if (arrived || age > 3) {
        list.splice(i, 1)
        if (arrived && p.target) document.querySelector<HTMLElement>('[data-reward-target]')?.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 160 })
        continue
      }
      ctx.globalAlpha = Math.min(1, 3 - age)
      ctx.drawImage(sprites[p.c], p.x - p.s, p.y - p.s, p.s * 2, p.s * 2)
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  }, [])

  return <canvas ref={ref} className="reward-layer" aria-hidden />
}
