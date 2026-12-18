import { Glyph } from '../components/Glyph'
import {
  Area, Bar as RBar, BarChart, CartesianGrid, ComposedChart, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer,
  Tooltip, XAxis, YAxis, Cell,
} from 'recharts'
import { ACCENTS, ACHIEVEMENTS } from '../content/achievements'
import { Card, Icon, Page, Ring, Stat, Tag } from '../components/ui'
import { TreeScene } from '../components/Tree'
import { SUDS_PER_ORB, TREE_STAGES, treeState } from '../lib/tree'
import { currentAccountId } from '../lib/store'
import {
  MILESTONE_TIERS, computeStats, levelProgress, levelThreshold, levelTitle, monthlyChallenges,
} from '../lib/engines'
import { push } from '../lib/nav'
import { updateSettings, useData } from '../lib/store'
import { OUTCOMES, type Outcome } from '../lib/types'
import { addDays, formatDate, startOfWeek } from '../lib/util'

const axis = { stroke: 'var(--text-3)', fontSize: 11, tickLine: false, axisLine: false } as const
const tooltipStyle = { background: 'var(--surface-solid)', border: '1px solid var(--hairline)', borderRadius: 12, fontSize: 14, color: 'var(--text)' }

export function ProgressScreen() {
  const data = useData()
  const stats = computeStats(data)
  const logs = [...data.logs].sort((a, b) => a.date.localeCompare(b.date))
  const recent = logs.slice(-20).map((l) => ({ date: formatDate(l.date), Before: l.anxietyBefore, Peak: l.peakAnxiety, After: l.anxietyAfter, Confidence: l.confidenceAfter }))

  const outcomeCounts = (['didNotHappen', 'partly', 'happened'] as Outcome[]).map((o) => ({
    name: OUTCOMES[o], value: logs.filter((l) => l.prediction.trim() && l.outcome === o).length, o,
  })).filter((x) => x.value > 0)
  const outcomeColor: Record<Outcome, string> = { didNotHappen: 'var(--success)', partly: 'var(--caution)', happened: 'var(--intense)' }

  const weekStart = startOfWeek(new Date())
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(weekStart, -7 * (7 - i))
    const end = addDays(start, 7)
    return {
      week: start.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
      Challenges: logs.filter((l) => { const d = new Date(l.date); return d >= start && d < end }).length,
    }
  })
  const month = monthlyChallenges(data)

  return (
    <Page title="Your progress" large trailing={<button className="icon-btn" aria-label="Settings" onClick={() => push({ name: 'settings' })}><Icon name="gear" /></button>}>
      <TreeCard />

      <Card className="row">
        <Ring progress={levelProgress(stats.xp)} size={76} stroke={8}><span className="big-number">{stats.level}</span></Ring>
        <div className="grow stack-s">
          <p className="bold" style={{ fontSize: 18 }}>{levelTitle(stats.level)}</p>
          <p className="small muted">{stats.xp} XP · {levelThreshold(stats.level + 1) - stats.xp} XP to level {stats.level + 1}</p>
          <p className="tiny faint">XP rewards effort. Partial attempts count.</p>
        </div>
      </Card>

      <div className="grid-2">
        <Stat value={stats.challenges} label="Challenges tried" icon="🪜" />
        <Stat value={stats.currentStreak} label={`Day streak (best ${stats.longestStreak})`} icon="🔥" />
        <Stat value={stats.predictionsDisconfirmed} label={`Fears that didn’t happen (of ${stats.predictionsTested})`} icon="💥" />
        <Stat value={stats.safetyDropped} label="Safety behaviours dropped" icon="🛡️" />
      </div>

      {logs.length === 0 ? (
        <Card className="stack-s" style={{ textAlign: 'center' }}>
          <p style={{ fontSize: 36 }} aria-hidden><Glyph e="📈" /></p>
          <p className="bold">Your charts will appear here</p>
          <p className="small muted">Log your first challenge to start seeing how your anxiety before and after changes over time.</p>
        </Card>
      ) : (
        <>
          <Card className="chart-card stack-s" role="figure" aria-label={`Anxiety around your last ${recent.length} challenges. Average before ${stats.avgBefore?.toFixed(1)}, after ${stats.avgAfter?.toFixed(1)} out of 10.`}>
            <h3>Anxiety around challenges</h3>
            <p className="small muted" style={{ padding: '0 8px' }}>Before, at its peak, and after (0–10)</p>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={recent} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="var(--hairline)" vertical={false} />
                <XAxis dataKey="date" {...axis} minTickGap={20} />
                <YAxis domain={[0, 10]} {...axis} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="Before" stroke="var(--caution)" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="Peak" stroke="var(--intense)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
                <Line type="monotone" dataKey="After" stroke="var(--calm)" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
            <div className="legend"><span><i style={{ background: 'var(--caution)' }} />Before</span><span><i style={{ background: 'var(--intense)' }} />Peak</span><span><i style={{ background: 'var(--calm)' }} />After</span></div>
          </Card>

          {outcomeCounts.length > 0 && (
            <Card className="chart-card stack-s" role="figure" aria-label={outcomeCounts.map((o) => `${o.name}: ${o.value}`).join(', ')}>
              <h3>Predictions vs reality</h3>
              <div className="row" style={{ padding: '0 8px' }}>
                <div style={{ width: 140, height: 140 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={outcomeCounts} dataKey="value" innerRadius={42} outerRadius={64} paddingAngle={3} stroke="none">
                        {outcomeCounts.map((o) => <Cell key={o.o} fill={outcomeColor[o.o]} />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="stack-s small">
                  {outcomeCounts.map((o) => <span key={o.o}><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: outcomeColor[o.o], marginRight: 6 }} />{o.name}: <b>{o.value}</b></span>)}
                  <span className="tiny faint">How often the thing you feared actually happened.</span>
                </div>
              </div>
            </Card>
          )}

          <Card className="chart-card stack-s" role="figure" aria-label={`Challenges per week for the last 8 weeks: ${weeks.map((w) => w.Challenges).join(', ')}`}>
            <h3>Challenges per week</h3>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={weeks} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
                <CartesianGrid stroke="var(--hairline)" vertical={false} />
                <XAxis dataKey="week" {...axis} />
                <YAxis allowDecimals={false} {...axis} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} />
                <RBar dataKey="Challenges" fill="var(--accent)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card className="chart-card stack-s" role="figure" aria-label={`Confidence after challenges, compared with your starting rating of ${data.profile.baselineConfidence}`}>
            <h3>Confidence after challenges</h3>
            <p className="small muted" style={{ padding: '0 8px' }}>Dashed line: your rating when you started ({data.profile.baselineConfidence}/10)</p>
            <ResponsiveContainer width="100%" height={170}>
              <ComposedChart data={recent} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="conf" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--hairline)" vertical={false} />
                <XAxis dataKey="date" {...axis} minTickGap={20} />
                <YAxis domain={[0, 10]} {...axis} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine y={data.profile.baselineConfidence} stroke="var(--text-3)" strokeDasharray="5 5" />
                <Area type="monotone" dataKey="Confidence" stroke="var(--accent)" strokeWidth={2.5} fill="url(#conf)" />
              </ComposedChart>
            </ResponsiveContainer>
          </Card>
        </>
      )}

      <Card className="stack-s">
        <h2 className="section-title">This month</h2>
        <p className="small muted">{month} challenge{month === 1 ? '' : 's'} so far</p>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          {MILESTONE_TIERS.map((t) => (
            <div key={t} className="stack-s" style={{ alignItems: 'center' }}>
              <span style={{ fontSize: 26, opacity: month >= t ? 1 : 0.3 }} aria-hidden><Glyph e={month >= t ? '🏅' : '⚪'} /></span>
              <span className="tiny">{t}</span>
            </div>
          ))}
        </div>
      </Card>

      <button className="card card-pressable row" onClick={() => push({ name: 'achievements' })}>
        <span style={{ fontSize: 28 }} aria-hidden><Glyph e="🏆" /></span>
        <span className="grow"><span className="bold" style={{ display: 'block' }}>Achievements & colours</span><span className="small muted">{Object.keys(data.achievements).length} of {ACHIEVEMENTS.length} earned</span></span>
        <Icon name="chevron" size={18} />
      </button>
    </Page>
  )
}

function TreeCard() {
  const data = useData()
  const tree = treeState(data, currentAccountId() ?? 'bolder')
  const stage = TREE_STAGES[tree.stage]
  return (
    <div className="tree-card" role="figure" aria-label={`Your tree: ${stage.name}. ${tree.leaves} blossoms, ${tree.glowingLeaves} glowing, ${tree.orbs} lanterns.`}>
      <TreeScene tree={tree} height={320} />
      <div className="tree-info stack-s">
        <div className="row-between">
          <div>
            <p className="kicker">Stage {tree.stage + 1} of {TREE_STAGES.length}</p>
            <h2>{stage.name}</h2>
          </div>
          <span className="small muted" style={{ textAlign: 'right' }}>{stage.blurb}</span>
        </div>
        <div className="tree-stats">
          <span><b>{tree.leaves}</b> blossoms</span>
          <span><b>{tree.glowingLeaves}</b> glowing</span>
          <span><b>{tree.orbs}</b> lanterns</span>
        </div>
        {tree.next ? (
          <div className="stack-s">
            <p className="small bold">To grow into a {tree.next.stage.name.toLowerCase()}:</p>
            {tree.next.needs.map((n) => (
              <p key={n.label} className="small" style={{ opacity: n.done ? 0.6 : 1 }}>{n.done ? '✓' : '○'} {n.label}</p>
            ))}
          </div>
        ) : <p className="small">Fully grown. Every blossom from here is extra.</p>}
        <details className="why">
          <summary><span>How your tree grows</span></summary>
          <div className="stack-s small" style={{ marginTop: 8 }}>
            <p><Glyph e="🌸" /> <b>A blossom</b> for every day you practise anything: a challenge, a lesson, the journal or Calm.</p>
            <p><Glyph e="✨" /> <b>Blossoms glow</b> on days your anxiety came down during a challenge, or the thing you feared didn’t happen.</p>
            <p><Glyph e="🏮" /> <b>Lanterns</b> appear as your fear ratings fall: one for every {SUDS_PER_ORB} points, and one for each fear you master.</p>
            <p><Glyph e="🌳" /> <b>New stages</b> need steady practice and gradually braver steps, so the tree can’t be rushed.</p>
            <p><Glyph e="💤" /> <b>It never wilts.</b> Skipping days costs nothing. The tree just waits.</p>
          </div>
        </details>
      </div>
    </div>
  )
}

export function AchievementsScreen() {
  const data = useData()
  const stats = computeStats(data)
  return (
    <Page title="Achievements">
      <p className="small muted">Badges celebrate effort and learning, never outcomes other people control.</p>
      <div className="grid-2">
        {ACHIEVEMENTS.map((a) => {
          const earned = data.achievements[a.id]
          return (
            <Card key={a.id} className="stack-s" style={{ opacity: earned ? 1 : 0.5, textAlign: 'center' }} aria-label={`${a.title}${earned ? ', earned' : ', not yet earned'}`}>
              <span style={{ fontSize: 34, filter: earned ? undefined : 'grayscale(1)' }} aria-hidden><Glyph e={a.icon} /></span>
              <span className="bold">{a.title}</span>
              <span className="tiny muted">{a.detail}</span>
              {earned && <span className="tiny" style={{ color: 'var(--success)' }}>{formatDate(earned)}</span>}
            </Card>
          )
        })}
      </div>
      <h2 className="section-title">Accent colours</h2>
      <p className="small muted">Unlock new colours as you level up.</p>
      <div className="grid-2">
        {ACCENTS.map((a) => {
          const unlocked = stats.level >= a.level
          const selected = data.settings.accent === a.id
          return (
            <button key={a.id} className="card card-pressable row" disabled={!unlocked} onClick={() => updateSettings({ accent: a.id })}
              aria-pressed={selected} style={{ opacity: unlocked ? 1 : 0.5, outline: selected ? '2px solid var(--accent)' : undefined }}>
              <span style={{ width: 26, height: 26, borderRadius: 13, background: `linear-gradient(135deg, ${a.light}, ${a.dark})` }} aria-hidden />
              <span className="grow">{a.name}</span>
              {unlocked ? (selected ? <Tag>On</Tag> : null) : <span className="tiny faint">Lv {a.level}</span>}
            </button>
          )
        })}
      </div>
    </Page>
  )
}
