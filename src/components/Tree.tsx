import { useMemo } from 'react'
import { GROUND_Y, TREE_STAGES, treeShape, type TreeState } from '../lib/tree'
import { seeded } from '../lib/util'

const LEAF = 'M0 0 Q4 -4.6 10 0 Q4 4.6 0 0Z'

/** A night-sky scene with the user's tree. Decorative: the numbers are always given in text beside it. */
export function TreeScene({ tree, height = 300, compact = false }: { tree: TreeState; height?: number; compact?: boolean }) {
  const { stage, leaves, leafGlow, orbs, seed } = tree
  const shape = useMemo(() => treeShape(stage, seed), [stage, seed])
  const stars = useMemo(() => {
    const r = seeded(seed + 99)
    return Array.from({ length: 60 }, () => ({ x: -200 + r() * 700, y: -40 + r() * 210, s: 0.4 + r() * 1.1, d: r() * 4 }))
  }, [seed])

  // Leaves: one per practice day. If there are more days than places on this size of tree, they gather
  // more densely on the same branches until the tree grows its next stage.
  const leafNodes = useMemo(() => {
    const spots = shape.spots
    if (!spots.length) return []
    const r = seeded(seed + 3)
    return leafGlow.map((glow, i) => {
      const base = spots[i % spots.length]
      const lap = Math.floor(i / spots.length)
      const off = lap ? { x: (r() - 0.5) * 9, y: (r() - 0.5) * 9 } : { x: 0, y: 0 }
      return { x: base.x + off.x, y: base.y + off.y, angle: (base.angle * 180) / Math.PI + lap * 40, glow, hue: 150 + r() * 30, newest: i === leafGlow.length - 1 }
    })
  }, [shape, leafGlow, seed])

  const orbNodes = useMemo(() => {
    const r = seeded(seed + 5)
    const tips = shape.tips.length ? shape.tips : shape.spots
    return Array.from({ length: Math.min(orbs, 24) }, (_, i) => {
      const t = tips[Math.floor(r() * tips.length)] ?? { x: 150, y: GROUND_Y - 30 }
      return { x: t.x + (r() - 0.5) * 8, y: t.y + 8 + r() * 6, d: (i % 5) * 0.7 }
    })
  }, [orbs, shape, seed])

  // Frame the tree: zoom in on small ones, fit the whole crown of big ones.
  const top = shape.branches.reduce((m, b) => Math.min(m, b.y2, b.y1), GROUND_Y) - 34
  const size = Math.max(stage === 0 ? 70 : 100, GROUND_Y + 26 - top)
  const viewBox = `${150 - size / 2} ${GROUND_Y + 26 - size} ${size} ${size}`

  const leafScale = stage <= 1 ? 1.5 : stage === 2 ? 1.15 : stage <= 4 ? 0.95 : 0.8
  const glowStrength = Math.min(1, 0.25 + stage * 0.12)
  const fireflies = stage >= 3 ? stage * 3 : 0

  return (
    <svg className={`tree-scene stage-${stage}${compact ? ' compact' : ''}`} viewBox={viewBox} width="100%" height={height}
      preserveAspectRatio="xMidYMax meet" aria-hidden>
      <defs>
        <radialGradient id="sky" cx="50%" cy="85%" r="85%">
          <stop offset="0%" stopColor="#1d2f3f" />
          <stop offset="55%" stopColor="#141a2e" />
          <stop offset="100%" stopColor="#0b0d18" />
        </radialGradient>
        <radialGradient id="aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8ff5d0" stopOpacity={0.35 * glowStrength} />
          <stop offset="100%" stopColor="#8ff5d0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="orb" cx="40%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="40%" stopColor="#c9b6ff" />
          <stop offset="100%" stopColor="#7a5cff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bark" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#4a3c5c" />
          <stop offset="50%" stopColor="#7a6690" />
          <stop offset="100%" stopColor="#3a2f4a" />
        </linearGradient>
        <filter id="glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="2.4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="soft" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      <rect x="-450" y="-300" width="1200" height="700" fill="url(#sky)" />
      {stars.map((s, i) => <circle key={i} className="star" cx={s.x} cy={s.y} r={s.s} fill="#fff" style={{ animationDelay: `${s.d}s` }} />)}

      {/* aura behind the crown, stronger as the tree grows */}
      {stage > 0 && <ellipse cx="150" cy={GROUND_Y - 40 - stage * 18} rx={40 + stage * 18} ry={34 + stage * 16} fill="url(#aura)" />}

      {/* ground */}
      <ellipse cx="150" cy={GROUND_Y + 60} rx="520" ry="62" fill="#14232a" />
      <ellipse cx="150" cy={GROUND_Y + 60} rx="520" ry="62" fill="none" stroke="#8ff5d0" strokeOpacity="0.18" strokeWidth="1" />
      <ellipse cx="150" cy={GROUND_Y + 2} rx={40 + stage * 10} ry="5" fill="#8ff5d0" opacity={0.08 + stage * 0.03} filter="url(#soft)" />

      {/* glowing roots for older trees */}
      {stage >= 4 && [-1, -0.45, 0.4, 1].map((dir, i) => (
        <path key={i} d={`M150 ${GROUND_Y} q ${dir * 22} 10 ${dir * (40 + stage * 6)} ${14 + i * 3}`} stroke="#8ff5d0" strokeOpacity={0.35} strokeWidth={1.4} fill="none" filter="url(#glow)" />
      ))}

      {stage === 0 && (
        <g className="seed-pulse">
          <ellipse cx="150" cy={GROUND_Y - 3} rx="7" ry="5" fill="#ffe38a" filter="url(#glow)" />
          <path d={`M150 ${GROUND_Y - 7} q 2 -6 6 -7`} stroke="#8ff5d0" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
      )}

      {/* branches */}
      {shape.branches.map((b, i) => (
        <line key={i} x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} stroke={stage <= 1 ? '#6fd3a5' : 'url(#bark)'} strokeWidth={b.w} strokeLinecap="round" />
      ))}
      {/* faint light running through the wood once the tree starts glowing */}
      {stage >= 4 && shape.branches.filter((b) => b.depth <= 3).map((b, i) => (
        <line key={`v${i}`} x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} stroke="#8ff5d0" strokeOpacity={0.25} strokeWidth={Math.max(0.6, b.w * 0.12)} strokeLinecap="round" />
      ))}

      {/* soft foliage light around the branch tips, so a grown tree looks full */}
      {stage >= 3 && shape.tips.map((t, i) => (
        <circle key={`c${i}`} cx={t.x} cy={t.y} r={8 + stage * 1.6} fill="#5fe3b0" opacity={0.07 + stage * 0.012} filter="url(#soft)" />
      ))}

      {/* leaves: one per day of practice */}
      {leafNodes.map((l, i) => (
        <path key={i} d={LEAF} className={l.newest ? 'leaf newest' : 'leaf'}
          transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.angle.toFixed(0)}) scale(${leafScale})`}
          fill={l.glow ? '#ffe38a' : `hsl(${l.hue.toFixed(0)} 62% ${stage >= 4 ? 62 : 52}%)`}
          opacity={l.glow ? 1 : 0.88}
          filter={l.glow || stage >= 5 ? 'url(#glow)' : undefined} />
      ))}

      {/* spirit orbs: fear ratings coming down */}
      {orbNodes.map((o, i) => (
        <g key={i} className="orb" style={{ animationDelay: `${o.d}s` }}>
          <circle cx={o.x} cy={o.y} r="6" fill="url(#orb)" filter="url(#glow)" />
        </g>
      ))}

      {Array.from({ length: fireflies }, (_, i) => {
        const r = seeded(seed + 200 + i)
        return <circle key={`f${i}`} className="firefly" cx={60 + r() * 180} cy={GROUND_Y - 30 - r() * 170} r={1.2} fill="#fff6b0" style={{ animationDelay: `${(r() * 6).toFixed(1)}s` }} />
      })}

      {!compact && leaves === 0 && (
        <text x="150" y={GROUND_Y + 26 - size * 0.8} textAnchor="middle" fill="#cfd8ff" fontSize={size * 0.055} opacity="0.85">Practise once to grow your first leaf</text>
      )}
    </svg>
  )
}

export function stageName(stage: number) { return TREE_STAGES[stage].name }
