import { Glyph } from '../components/Glyph'
import { useState } from 'react'
import { TOPICS, topicById } from '../content/conversation'
import { CATEGORY_TITLES, LESSONS, lessonById, type LessonCategory } from '../content/lessons'
import { Card, EvidenceBadge, Icon, Page, Segmented, Tag, WhyThisWorks } from '../components/ui'
import { push } from '../lib/nav'
import { markLessonRead, useData } from '../lib/store'

export function LearnTab() {
  const [segment, setSegment] = useState<'library' | 'conversation'>('library')
  const { lessonsRead } = useData()
  const read = Object.keys(lessonsRead).length
  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Learn</h1>
      </header>
      <p className="muted tab-intro">Short reads: how anxiety works, and skills for conversations.</p>
      <Segmented label="Learn sections" value={segment} onChange={setSegment}
        options={[{ value: 'library', label: 'Library' }, { value: 'conversation', label: 'Conversation skills' }]} />
      {segment === 'library' ? (
        <div className="stack">
          <p className="small muted">{read} of {LESSONS.length} lessons read. Every lesson shows how strong the evidence is, with sources.</p>
          {(Object.keys(CATEGORY_TITLES) as LessonCategory[]).map((cat) => (
            <div key={cat} className="stack-s">
              <h2 className="section-title">{CATEGORY_TITLES[cat]}</h2>
              {LESSONS.filter((l) => l.category === cat).map((l) => (
                <button key={l.id} className="card card-pressable row" onClick={() => push({ name: 'lesson', id: l.id })}>
                  <span className="plan-icon" aria-hidden><Glyph e={l.icon} /></span>
                  <span className="grow">
                    <span className="bold" style={{ display: 'block' }}>{l.title}</span>
                    <span className="small muted">{l.minutes} min · {l.subtitle}</span>
                  </span>
                  {lessonsRead[l.id] ? <span style={{ color: 'var(--success)' }} aria-label="Read"><Icon name="check" /></span> : <Icon name="chevron" size={18} />}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="stack">
          <p className="small muted">Practical skills for real conversations. Each tip is labelled with how much research is behind it, and many are simply good practice.</p>
          <div className="grid-2">
            {TOPICS.map((t) => (
              <button key={t.id} className="card card-pressable stack-s" onClick={() => push({ name: 'topic', id: t.id })}>
                <span style={{ fontSize: 28 }} aria-hidden><Glyph e={t.icon} /></span>
                <span className="bold">{t.title}</span>
                <span className="tiny muted">{t.summary}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function LessonScreen({ id }: { id: string }) {
  const { lessonsRead } = useData()
  const lesson = lessonById(id)
  if (!lesson) return <Page title="Lesson"><p className="muted">Lesson not found.</p></Page>
  const read = !!lessonsRead[id]
  return (
    <Page title={CATEGORY_TITLES[lesson.category]}>
      <div className="wrap"><Tag>{lesson.minutes} min read</Tag><EvidenceBadge level={lesson.evidence} /></div>
      <h1><span aria-hidden><Glyph e={lesson.icon} /></span> {lesson.title}</h1>
      <p className="muted" style={{ fontSize: 18 }}>{lesson.subtitle}</p>
      <div className="lesson-body stack">
        {lesson.sections.map((s) => (
          <section key={s.heading}><h3>{s.heading}</h3><p>{s.body}</p></section>
        ))}
      </div>
      <Card className="tinted stack-s"><span className="kicker">Key takeaway</span><p className="bold">{lesson.takeaway}</p></Card>
      <Card className="stack-s"><span className="kicker">Try this</span><p>{lesson.tryThis}</p></Card>
      <WhyThisWorks title="Sources" text="This lesson summarises the research below in plain language. If something here doesn’t match your experience, that’s worth discussing with a professional." sources={lesson.sources} evidence={lesson.evidence} />
      {read
        ? <button className="btn btn-secondary" onClick={() => history.back()}>✓ Read. Back</button>
        : <button className="btn btn-primary" onClick={() => { markLessonRead(id); history.back() }}>Mark as read</button>}
    </Page>
  )
}

export function TopicScreen({ id }: { id: string }) {
  const t = topicById(id)
  if (!t) return <Page title="Topic"><p className="muted">Not found.</p></Page>
  return (
    <Page title="Conversation trainer">
      <h1><span aria-hidden><Glyph e={t.icon} /></span> {t.title}</h1>
      <p className="muted" style={{ fontSize: 18 }}>{t.summary}</p>
      <div className="stack-s">
        <h2 className="section-title">Tips</h2>
        {t.tips.map((tip) => (
          <Card key={tip.text} className="stack-s flat"><p>{tip.text}</p><div><EvidenceBadge level={tip.evidence} /></div></Card>
        ))}
      </div>
      <Card className="stack-s">
        <span className="kicker">Things you could say</span>
        {t.examples.map((e) => <p key={e}>{e}</p>)}
      </Card>
      <Card className="tinted stack-s"><span className="kicker">Practice</span><p className="bold">{t.practice}</p></Card>
      {t.sources.length > 0 && <WhyThisWorks title="Sources" text="The research behind the evidence-labelled tips." sources={t.sources} />}
    </Page>
  )
}

