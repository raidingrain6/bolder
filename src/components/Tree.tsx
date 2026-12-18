import { useMemo } from 'react'
import { GROUND_Y, TREE_STAGES, treeShape, type Branch, type TreeState } from '../lib/tree'
import { seeded } from '../lib/util'

// Blossom pinks, from pale to deep. Glowing days use the bright, almost-white bloom.
const PINKS = ['#fde2ee', '#fbc4da', '#f7a8c8', '#f48fb1', '#ec6f9f', '#e0568c']
const GLOW_PINK = '#ffe3ef'
const PETAL = 'M0 0 C2 -2.6 5.2 -2 5.6 0 C5.2 2 2 2.6 0 0Z'

/** A tapered limb with a slight curve, so the wood looks grown rather than drawn with a ruler. */
function limbPath(b: Branch): string {
  const dx = b.x2 - b.x1
  const dy = b.y2 - b.y1
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const mx = (b.x1 + b.x2) / 2 + nx * b.bend
  const my = (b.y1 + b.y2) / 2 + ny * b.bend
  const a = b.w / 2
  const c = b.w2 / 2
  const m = (a + c) / 2
  return [
    `M${(b.x1 + nx * a).toFixed(1)} ${(b.y1 + ny * a).toFixed(1)}`,
    `Q${(mx + nx * m).toFixed(1)} ${(my + ny * m).toFixed(1)} ${(b.x2 + nx * c).toFixed(1)} ${(b.y2 + ny * c).toFixed(1)}`,
    `L${(b.x2 - nx * c).toFixed(1)} ${(b.y2 - ny * c).toFixed(1)}`,
    `Q${(mx - nx * m).toFixed(1)} ${(my - ny * m).toFixed(1)} ${(b.x1 - nx * a).toFixed(1)} ${(b.y1 - ny * a).toFixed(1)}Z`,
  ].join(' ')
}

/** Twilight scene with the user's cherry tree. Decorative: the numbers are always given in text beside it. */
export function TreeScene({ tree, height = 300, compact = false }: { tree: TreeState; height?: number; compact?: boolean }) {
  const { stage, leaves, leafGlow, orbs, seed } = tree
  const shape = useMemo(() => treeShape(stage, seed), [stage, seed])

  const stars = useMemo(() => {
    const r = seeded(seed + 99)
    return Array.from({ length: 50 }, () => ({ x: -200 + r() * 700, y: -60 + r() * 190, s: 0.3 + r() * 0.9, d: r() * 4 }))
  }, [seed])

  // One blossom cluster per day of practice. With more days than places on this size of tree,
  // clusters gather more densely on the same branches until the tree grows its next stage.
  const clusters = useMemo(() => {
    const spots = shape.spots
    if (!spots.length) return []
    const r = seeded(seed + 3)
    const size = stage <= 1 ? 3.2 : stage === 2 ? 3.6 : 4.4 + stage * 0.3
    return leafGlow.map((glow, i) => {
      const base = spots[i % spots.length]
      const lap = Math.floor(i / spots.length)
      const cx = base.x + (lap ? (r() - 0.5) * 10 : 0)
      const cy = base.y + (lap ? (r() - 0.5) * 8 : 0)
      const petals = Array.from({ length: 4 + Math.floor(r() * 3) }, () => ({
        x: cx + (r() - 0.5) * size * 1.6,
        y: cy + (r() - 0.5) * size * 1.3,
        r: size * (0.45 + r() * 0.45),
        c: glow ? GLOW_PINK : PINKS[1 + Math.floor(r() * (PINKS.length - 1))],
      }))
      return { glow, petals, newest: i === leafGlow.length - 1 }
    })
  }, [shape, leafGlow, seed, stage])

  // A soft pink canopy behind the blossoms: the reward for reaching a stage, so a grown tree looks full.
  const canopy = useMemo(() => {
    if (stage < 3) return []
    const r = seeded(seed + 11)
    return shape.spots.map((s) => ({ x: s.x, y: s.y + 2, r: 7 + stage * 1.8 + r() * 5, c: PINKS[2 + Math.floor(r() * 4)] }))
  }, [shape, seed, stage])

  const lanterns = useMemo(() => {
    const r = seeded(seed + 5)
    const tips = shape.tips.length ? shape.tips : shape.spots
    return Array.from({ length: Math.min(orbs, 24) }, (_, i) => {
      const t = tips[Math.floor(r() * tips.length)] ?? { x: 150, y: GROUND_Y - 30 }
      return { x: t.x + (r() - 0.5) * 6, y: t.y + 6, drop: 5 + r() * 7, d: (i % 5) * 0.8 }
    })
  }, [orbs, shape, seed])

  const falling = useMemo(() => {
    if (stage < 2) return []
    const r = seeded(seed + 31)
    const spots = shape.spots
    return Array.from({ length: 4 + stage * 3 }, () => {
      const s = spots[Math.floor(r() * spots.length)]
      return { x: s.x, y: s.y, dx: (r() - 0.2) * 40, d: r() * 9, dur: 7 + r() * 5, rot: r() * 360 }
    })
  }, [shape, seed, stage])

  // Frame the tree: zoom in on small ones, fit the whole crown of big ones.
  const pts = [...shape.branches.flatMap((b) => [b.y1, b.y2]), ...shape.spots.map((s) => s.y)]
  const top = Math.min(GROUND_Y, ...pts) - 22
  const left = Math.min(150, ...shape.spots.map((s) => s.x)) - 18
  const right = Math.max(150, ...shape.spots.map((s) => s.x)) + 18
  const size = Math.max(stage === 0 ? 70 : 100, GROUND_Y + 26 - top, (right - left) * 0.62)
  const viewBox = `${150 - size / 2} ${GROUND_Y + 26 - size} ${size} ${size}`
  const carpet = Math.min(1, leaves / 60)

  return (
    <svg className={`tree-scene stage-${stage}${compact ? ' compact' : ''}`} viewBox={viewBox} width="100%" height={height}
      preserveAspectRatio="xMidYMax meet" aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#141327" />
          <stop offset="55%" stopColor="#2b2140" />
          <stop offset="85%" stopColor="#5a3550" />
          <stop offset="100%" stopColor="#7d4a5c" />
        </linearGradient>
        <radialGradient id="aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffb7d5" stopOpacity={0.12 + stage * 0.04} />
          <stop offset="100%" stopColor="#ffb7d5" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lantern" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#fff6d6" />
          <stop offset="45%" stopColor="#ffc36b" />
          <stop offset="100%" stopColor="#e2683c" />
        </radialGradient>
        <linearGradient id="bark" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#2a1a22" />
          <stop offset="45%" stopColor="#5b3a40" />
          <stop offset="100%" stopColor="#24161d" />
        </linearGradient>
        <filter id="glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="2" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="soft" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>

      <rect x="-450" y="-300" width="1200" height="700" fill="url(#sky)" />
      {stars.map((s, i) => <circle key={i} className="star" cx={s.x} cy={s.y} r={s.s} fill="#fff" style={{ animationDelay: `${s.d}s` }} />)}
      <circle cx={150 + size * 0.36} cy={GROUND_Y + 26 - size * 0.86} r={size * 0.028} fill="#fff4e6" opacity="0.6" filter="url(#glow)" />

      {stage > 0 && <ellipse cx="150" cy={GROUND_Y - 30 - stage * 14} rx={50 + stage * 22} ry={36 + stage * 16} fill="url(#aura)" />}

      {/* ground, slowly carpeted with fallen petals */}
      <ellipse cx="150" cy={GROUND_Y + 60} rx="520" ry="62" fill="#1f1a26" />
      {leaves > 0 && <ellipse cx="150" cy={GROUND_Y + 3} rx={30 + stage * 22} ry={4 + stage * 1.6} fill="#f48fb1" opacity={0.12 + carpet * 0.35} filter="url(#soft)" />}

      {stage === 0 && (
        <g className="seed-pulse">
          <ellipse cx="150" cy={GROUND_Y - 3} rx="7" ry="5" fill="#ffd0e2" filter="url(#glow)" />
          <path d={`M150 ${GROUND_Y - 7} q 2 -6 6 -7`} stroke="#b9e6c9" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
      )}

      {/* roots where the trunk meets the ground */}
      {stage >= 3 && [-1, -0.5, 0.55, 1].map((dir, i) => (
        <path key={i} d={`M150 ${GROUND_Y - 2} q ${dir * 6} 2 ${dir * (8 + stage * 2.5)} ${3 + (i % 2)}`} stroke="#3a252d" strokeWidth={2 + stage * 0.5} strokeLinecap="round" fill="none" />
      ))}

      {canopy.map((c, i) => <circle key={`n${i}`} cx={c.x} cy={c.y} r={c.r} fill={c.c} opacity={0.22 + stage * 0.04} filter="url(#soft)" />)}

      {shape.branches.map((b, i) => (
        <path key={i} d={limbPath(b)} fill={stage <= 1 ? '#7fbf8e' : 'url(#bark)'} />
      ))}

      {clusters.map((c, i) => (
        <g key={i} className={c.newest ? 'bloom newest' : 'bloom'} filter={c.glow ? 'url(#glow)' : undefined}>
          {c.petals.map((p, k) => <circle key={k} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={p.r.toFixed(2)} fill={p.c} opacity={c.glow ? 1 : 0.92} />)}
        </g>
      ))}

      {lanterns.map((l, i) => (
        <g key={i} className="lantern" style={{ animationDelay: `${l.d}s` }}>
          <line x1={l.x} y1={l.y - l.drop} x2={l.x} y2={l.y} stroke="#3a252d" strokeWidth="0.5" />
          <rect x={l.x - 2.6} y={l.y} width="5.2" height="6.4" rx="2.2" fill="url(#lantern)" filter="url(#glow)" />
        </g>
      ))}

      {falling.map((p, i) => (
        <path key={`p${i}`} className="petal" d={PETAL} fill="#fbc4da"
          style={{ ['--x' as string]: `${p.x}px`, ['--y' as string]: `${p.y}px`, ['--dx' as string]: `${p.dx}px`, ['--fall' as string]: `${GROUND_Y - p.y}px`, ['--rot' as string]: `${p.rot}deg`, animationDelay: `${p.d}s`, animationDuration: `${p.dur}s` }} />
      ))}

      {!compact && leaves === 0 && (
        <text x="150" y={GROUND_Y + 26 - size * 0.8} textAnchor="middle" fill="#f3dbe6" fontSize={size * 0.055} opacity="0.85">Practise once for your first blossom</text>
      )}
    </svg>
  )
}

export function stageName(stage: number) { return TREE_STAGES[stage].name }
