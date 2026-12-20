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

// ---------------------------------------------------------------------------
// Birds: a small 3D model per bird, projected with perspective and filled with particles.
// Each particle sits on a fixed spot of the body, head, tail or a wing. Wings bend at the wrist,
// beat with a quick downstroke and a slower upstroke, and the birds glide between bursts of flapping,
// the way gulls and swallows do. Units: the body is about 1 long, nose towards +x, wings along ±z.
// ---------------------------------------------------------------------------

type Part = 'body' | 'head' | 'tail' | 'wing'
interface BirdP extends P { part: Part; a: number; b: number; side: number; on: boolean }
interface Bird {
  x: number; y: number; z: number; sc: number; speed: number; ph: number; hz: number; turn: number; heading: number
  /** 0 = gliding, 1 = flapping; eases between the two. */
  flapMix: number; flapping: boolean; nextSwitch: number
  pts: BirdP[]
}

const WING = 1.15 // half-span
const ARM = 0.42  // share of the half-span before the wrist

function makeBird(x: number, y: number, sc: number, still: boolean): Bird {
  const pts: BirdP[] = []
  const add = (part: Part, n: number) => {
    for (let i = 0; i < n; i++) pts.push({ part, a: Math.random(), b: Math.random(), side: i % 2 ? 1 : -1, on: false, x, y, vx: 0, vy: 0, s: 0.9 + Math.random() * 0.9, c: (Math.random() * 3) | 0, ph: Math.random() * 6.28 })
  }
  add('body', 40); add('head', 10); add('tail', 16); add('wing', 120)
  return { x, y, z: 0, sc, speed: still ? 0 : 0.55 + Math.random() * 0.35, ph: Math.random() * 100, hz: 2.2 + Math.random() * 0.8, turn: Math.random() * 6.28, heading: (Math.random() - 0.5) * 1.1, flapMix: 1, flapping: true, nextSwitch: 1 + Math.random() * 3, pts }
}

/** A spot on the bird in its own 3D space, for this wing pose. */
function birdPoint(p: BirdP, shoulder: number, hand: number, fold: number): [number, number, number] {
  const { a, b, side } = p
  switch (p.part) {
    case 'body': { // a spindle: fat in front of the middle, thin at the tail
      const t = a * 2 - 1, r = 0.16 * Math.sqrt(Math.max(0, 1 - t * t)) * (t > 0 ? 1 : 0.85)
      const ang = b * Math.PI * 2
      return [t * 0.5, Math.sin(ang) * r * 0.9, Math.cos(ang) * r]
    }
    case 'head': {
      const ang = b * Math.PI * 2, r = 0.075 * Math.sqrt(a)
      return a > 0.85 ? [0.66 + (a - 0.85) * 0.5, 0.03, 0] : [0.55 + Math.cos(ang) * r, 0.05 + Math.sin(ang) * r, Math.sin(ang * 1.7) * r * 0.6]
    }
    case 'tail': { // a fan, spread a little sideways
      const len = 0.32, spread = 0.16 * a
      return [-0.42 - a * len, -0.01 - a * 0.02, (b - 0.5) * 2 * spread]
    }
    case 'wing': {
      // Span position a (0 at the shoulder, 1 at the tip), chord position b (0 leading edge, 1 trailing edge).
      // The outline of a real wing: the arm reaches a little forward to the wrist, then the hand sweeps
      // back to a pointed tip; the base is broad and blends into the body.
      const span = a * WING * fold
      const w = a < ARM ? a / ARM : (a - ARM) / (1 - ARM)
      const sweep = 1.6 - fold // folding pulls the hand further back
      const lead = a < ARM ? 0.12 + 0.12 * w : 0.24 - 0.62 * w * sweep
      const trail = a < ARM ? -0.34 + 0.14 * w : -0.2 - 0.2 * w * sweep - 0.12 * w * w
      const x = lead + (trail - lead) * b
      const chord = lead - trail
      let y: number, z: number
      if (span < ARM * WING) {
        y = Math.sin(shoulder) * span; z = Math.cos(shoulder) * span
      } else {
        const arm = ARM * WING, rest = span - arm
        y = Math.sin(shoulder) * arm + Math.sin(hand) * rest
        z = Math.cos(shoulder) * arm + Math.cos(hand) * rest
      }
      // A slight droop of the trailing edge, as feathers do.
      return [x, y - b * chord * 0.15, side * (0.07 + z)]
    }
  }
}

/** The wordmark (or a blossom) drawn in particles, with a few particle birds flying past. Fills its parent.
 *  `intro` sets how the opening plays: 'full' gathers slowly the first time, 'quick' when you come back. */
export function ParticleHero({ word = 'Bolder', y = 0.42, shape = 'text', birds = 5, intro = 'quick' }: { word?: string; y?: number; shape?: 'text' | 'blossom'; birds?: number; intro?: 'full' | 'quick' }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const s = useRef({ word: [] as WordP[], birds: [] as Bird[], dust: [] as (P & { dx: number; dy: number })[], start: 0, lanes: [] as number[] })

  useCanvasLoop(ref, (W, H) => {
    const still = reduced()
    const slow = intro === 'full' && !still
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
    const cx = W / 2, cy = H * y
    s.current.word = keep.map(([x, yy]) => {
      // First time: particles start as a faint haze spread around where the word will be, then gather.
      const ang = Math.random() * Math.PI * 2, rad = (0.25 + Math.random() * 0.75) * Math.max(W, H) * (slow ? 0.55 : 0.8)
      return {
        x: still ? x : cx + Math.cos(ang) * rad, y: still ? yy : cy + Math.sin(ang) * rad * 0.8, vx: 0, vy: 0, hx: x, hy: yy,
        s: 1.8 + Math.random() * 1.8, c: (Math.random() * n) | 0, ph: Math.random() * 6.28,
        delay: (slow ? 0.5 : 0) + ((x - minX) / Math.max(1, maxX - minX)) * (slow ? 0.9 : 0.5) + Math.random() * (slow ? 0.35 : 0.2),
      }
    })
    const ext = shape === 'blossom' ? Math.min(W, H) * 0.34 : size * 0.65
    const top = H * y - ext, bottom = H * y + ext
    s.current.lanes = [Math.max(36, top - 50), Math.max(60, top - 115), bottom + 50, bottom + 110, Math.max(40, top - 80)]
    s.current.birds = Array.from({ length: birds }, (_, i) => {
      const sc = (W < 500 ? 15 : 19) * (0.8 + Math.random() * 0.5)
      // First time they fly in from the left, one after another; otherwise they're already on their way.
      const x = slow ? -60 - i * (70 + Math.random() * 60) : Math.random() * W
      return makeBird(x, s.current.lanes[i % s.current.lanes.length], sc, still)
    })
    s.current.dust = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, dx: (Math.random() - 0.5) * 0.12, dy: still ? 0 : -0.05 - Math.random() * 0.12, s: 1.4 + Math.random() * 2, c: (Math.random() * n) | 0, ph: Math.random() * 6.28 }))
    s.current.start = performance.now()
  }, (ctx, W, H, t, dt, ptr) => {
    const light = isLight()
    const still = reduced()
    const pal = light ? DAWN : DUSK, birdPal = light ? BIRDS_LIGHT : BIRDS_DARK
    const sprites = pal.map((c) => sprite(c, light)), birdSprites = birdPal.map((c) => sprite(c, light))
    const since = (performance.now() - s.current.start) / 1000
    const slow = intro === 'full' && !still
    const damp = Math.pow(0.86, dt)
    ctx.clearRect(0, 0, W, H)
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter'

    const dustIn = slow ? Math.min(1, since / 1.6) : 1
    for (const p of s.current.dust) {
      repel(p, ptr, 74, dt)
      p.x += (p.dx + p.vx) * dt; p.y += (p.dy + p.vy) * dt; p.vx *= Math.pow(0.92, dt); p.vy *= Math.pow(0.92, dt)
      if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W }
      if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10
      ctx.globalAlpha = (0.15 + 0.2 * (0.5 + 0.5 * Math.sin(t * 1.3 + p.ph))) * dustIn
      ctx.drawImage(sprites[p.c], p.x - p.s, p.y - p.s, p.s * 2, p.s * 2)
    }

    const gather = slow ? 1.5 : 0.5 // seconds over which each particle's pull eases in
    for (const p of s.current.word) {
      const r0 = Math.max(0, Math.min(1, (since - p.delay) / gather))
      const ramp = r0 * r0 * (3 - 2 * r0)
      const k = (0.012 + 0.03 * ramp) * dt
      p.vx += (p.hx + Math.sin(t * 0.9 + p.ph) * 0.7 - p.x) * k * ramp
      p.vy += (p.hy + Math.cos(t * 0.8 + p.ph) * 0.7 - p.y) * k * ramp
      if (ramp < 1 && !still) { p.vx += Math.sin(t * 0.6 + p.ph) * 0.02 * dt; p.vy -= 0.01 * dt * (1 - ramp) }
      repel(p, ptr, 74, dt)
      p.vx *= damp; p.vy *= damp; p.x += p.vx * dt; p.y += p.vy * dt
      const sp = Math.min(1, Math.hypot(p.vx, p.vy) / 6), r = p.s * (1 + sp * 0.6)
      const fade = slow ? 0.25 + 0.75 * ramp : 1
      ctx.globalAlpha = (light ? 0.85 : 0.82 + 0.18 * Math.sin(t * 2 + p.ph * 3)) * (1 - sp * 0.25) * fade
      ctx.drawImage(sprites[p.c], p.x - r, p.y - r, r * 2, r * 2)
    }

    // Camera: we look up at the birds from below, so the spread of the wings shows, as with a bird flying overhead.
    const pitch = -0.85, cp = Math.cos(pitch), spch = Math.sin(pitch)
    for (const b of s.current.birds) {
      // Flap in bursts, glide in between.
      b.nextSwitch -= dt / 60
      if (b.nextSwitch <= 0) { b.flapping = !b.flapping; b.nextSwitch = b.flapping ? 1.2 + Math.random() * 2.2 : 0.9 + Math.random() * 1.6 }
      b.flapMix += ((b.flapping ? 1 : 0) - b.flapMix) * Math.min(1, 0.04 * dt)
      b.ph += (dt / 60) * b.hz * 2 * Math.PI * (0.35 + 0.65 * b.flapMix)
      // A quick downstroke and a slower upstroke: warp the phase so the falling half takes less time.
      const ph = b.ph + 0.45 * Math.sin(b.ph)
      const beat = Math.sin(ph)
      const shoulder = still ? 0.2 : 0.12 + b.flapMix * 0.78 * beat + (1 - b.flapMix) * 0.08 * Math.sin(t * 1.3 + b.turn)
      const hand = shoulder + (still ? -0.1 : b.flapMix * 0.42 * Math.sin(ph - 0.9) - 0.12 * (1 - b.flapMix))
      // Wings tuck in a little on the upstroke, like a real bird's.
      const rising = Math.cos(ph) > 0 ? 1 : 0
      const fold = 1 - b.flapMix * 0.18 * rising * Math.abs(Math.cos(ph))

      // Path: forward, with a slow rise and fall that answers the wingbeats, and gentle turns towards and away from us.
      const vx = b.speed * (1 + 0.25 * b.flapMix)
      b.x += vx * dt
      b.turn += 0.004 * dt
      const yaw = b.heading + Math.sin(b.turn) * 0.25
      const roll = Math.sin(b.turn + 1.2) * 0.25
      b.y += (-0.12 * b.flapMix * Math.cos(ph) * b.sc / 18 + (1 - b.flapMix) * 0.04) * dt
      const lane = s.current.lanes[s.current.birds.indexOf(b) % s.current.lanes.length]
      b.y += (lane + Math.sin(b.turn * 1.7) * 18 - b.y) * 0.004 * dt
      if (b.x > W + 90) { b.x = -90; for (const p of b.pts) p.on = false }

      const cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll)
      for (const p of b.pts) {
        let [x, yy, z] = birdPoint(p, shoulder, hand, fold)
        // Roll about the body's long axis, turn, then tilt into the camera's view.
        ;[yy, z] = [yy * cr - z * sr, yy * sr + z * cr]
        ;[x, z] = [x * cy - z * sy, x * sy + z * cy]
        ;[yy, z] = [yy * cp - z * spch, yy * spch + z * cp]
        const persp = 1 / (1 + z * 0.22)
        const tx = b.x + x * b.sc * 2 * persp, ty = b.y - yy * b.sc * 2 * persp
        if (!p.on) { p.x = tx; p.y = ty; p.vx = 0; p.vy = 0; p.on = true }
        p.x += vx * dt
        p.vx += (tx - p.x) * 0.3 * dt; p.vy += (ty - p.y) * 0.3 * dt
        repel(p, ptr, 74, dt)
        p.vx *= Math.pow(0.7, dt); p.vy *= Math.pow(0.7, dt); p.x += p.vx * dt; p.y += p.vy * dt
        if (p.x < -20 || p.x > W + 20) continue
        // Near side of the bird a touch brighter than the far side gives it depth.
        const near = Math.max(0, Math.min(1, 0.5 - z * 0.8))
        ctx.globalAlpha = (light ? 0.7 : 0.55) + 0.35 * near
        const r = p.s * persp * (p.part === 'wing' ? 1 : 1.15)
        ctx.drawImage(birdSprites[p.c], p.x - r, p.y - r, r * 2, r * 2)
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  }, [word, y, shape, birds, intro])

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
// Box breathing: a square of light you trace around, one side per count
// ---------------------------------------------------------------------------

/** A rounded square of particles. A soft light travels along it: top while you breathe in, right while
 *  you hold, bottom while you breathe out, left while you hold. `step` counts sides; `seconds` is one side. */
export function ParticleBox({ step, seconds, running }: { step: number; seconds: number; running: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const clock = useRef({ step, at: performance.now(), pausedAt: 0, running })
  useEffect(() => {
    const c = clock.current
    if (c.step !== step) { c.step = step; c.at = performance.now(); c.pausedAt = 0 }
  }, [step])
  useEffect(() => {
    const c = clock.current, now = performance.now()
    if (!running && c.running) c.pausedAt = now
    if (running && !c.running && c.pausedAt) { c.at += now - c.pausedAt; c.pausedAt = 0 }
    c.running = running
  }, [running])
  const pts = useRef<(P & { u: number })[]>([])

  useCanvasLoop(ref, () => {
    pts.current = Array.from({ length: 700 }, () => ({ u: Math.random(), x: 0, y: 0, vx: 0, vy: 0, s: 1.3 + Math.random() * 1.6, c: (Math.random() * CALM.length) | 0, ph: Math.random() * 6.28 }))
  }, (ctx, W, H, t, dt, ptr) => {
    const still = reduced()
    const c = clock.current
    const now = c.pausedAt || performance.now()
    const within = Math.min(1, (now - c.at) / (seconds * 1000))
    const started = c.running || c.step > 0 || c.pausedAt > 0
    // Where the light is, as a share of the way round (0 = top-left corner, going clockwise).
    const head = started ? ((c.step % 4) + within) / 4 : 0
    const side = Math.min(W, H) * 0.7, r = side * 0.16, x0 = (W - side) / 2, y0 = (H - side) / 2
    // A point on the rounded square at share u of the perimeter, starting at the top-left, clockwise.
    const straight = side - 2 * r, arc = (Math.PI / 2) * r, per = 4 * (straight + arc)
    const at = (u: number): [number, number] => {
      let d = (((u % 1) + 1) % 1) * per
      const corners: [number, number, number][] = [[x0 + side - r, y0 + r, -Math.PI / 2], [x0 + side - r, y0 + side - r, 0], [x0 + r, y0 + side - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]]
      const starts: [number, number, number, number][] = [[x0 + r, y0, 1, 0], [x0 + side, y0 + r, 0, 1], [x0 + side - r, y0 + side, -1, 0], [x0, y0 + side - r, 0, -1]]
      for (let k = 0; k < 4; k++) {
        if (d <= straight) { const [sx, sy, dx, dy] = starts[k]; return [sx + dx * d, sy + dy * d] }
        d -= straight
        if (d <= arc) { const [cx, cy, a0] = corners[k]; const a = a0 + d / r; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] }
        d -= arc
      }
      return [x0 + r, y0]
    }
    const sprites = CALM.map((col) => sprite(col, false))
    ctx.clearRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'lighter'
    for (const q of pts.current) {
      const [tx, ty] = at(q.u)
      const wob = still ? 0 : Math.sin(t * 1.1 + q.ph) * 2
      if (q.x === 0 && q.y === 0) { q.x = tx; q.y = ty }
      q.vx += (tx + wob - q.x) * 0.06 * dt; q.vy += (ty - wob - q.y) * 0.06 * dt
      repel(q, ptr, 60, dt)
      q.vx *= Math.pow(0.85, dt); q.vy *= Math.pow(0.85, dt); q.x += q.vx * dt; q.y += q.vy * dt
      // Brightest at the light; the part of this side already traced stays lit; the rest is faint.
      const back = ((head - q.u) % 1 + 1) % 1
      const sideStart = Math.floor(head * 4) / 4
      const traced = started && q.u >= sideStart && q.u <= head
      const glow = started ? Math.max(0, 1 - back * 14) : 0
      ctx.globalAlpha = Math.min(1, 0.2 + (traced ? 0.65 : 0) + glow * 0.8)
      const rr = q.s * (1 + glow * 1.2 + (traced ? 0.35 : 0))
      ctx.drawImage(sprites[q.c], q.x - rr, q.y - rr, rr * 2, rr * 2)
    }
    if (started) {
      const [hx, hy] = at(head)
      ctx.globalAlpha = 0.9
      const big = 9 + (still ? 0 : Math.sin(t * 3) * 1.5)
      ctx.drawImage(sprites[3], hx - big, hy - big, big * 2, big * 2)
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  }, [seconds])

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
