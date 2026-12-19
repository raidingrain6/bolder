import { useEffect } from 'react'
import { ACCENTS } from './content/achievements'
import { CelebrationHost, Icon, ToastHost } from './components/ui'
import { haptic } from './lib/haptics'
import { resetNav, setTab, useNav, type Screen, type Tab } from './lib/nav'
import { scheduleReminderCheck } from './lib/reminders'
import { closeAccount, ensureTodayPlan, isDemo, refresh, useAccountId, useData } from './lib/store'
import { AuthScreen } from './screens/Auth'
import { ProgramIntroScreen, ProgramsScreen } from './screens/Program'
import { CalmModeScreen, CalmTab, CalmToolScreen } from './screens/Calm'
import { CoachTab } from './screens/Coach'
import { CallsScreen } from './screens/Calls'
import { syncRecordings } from './lib/calls/recordings'
import { cloudEnabled } from './lib/cloud/client'
import { startCloud, useCloudState } from './lib/cloud/account'
import { CloudAuthScreen, NewPasswordScreen, SaveAccountScreen } from './screens/CloudAuth'
import { RewardLayer } from './components/Particles'
import { PrivacyScreen } from './screens/Privacy'
import { JournalRecordScreen, ThoughtRecordEditor } from './screens/Journal'
import { LearnTab, LessonScreen, TopicScreen } from './screens/Learn'
import { Onboarding } from './screens/Onboarding'
import { ChallengeScreen, ExposureLogScreen, FearDetailScreen, FearEditor, PracticeTab } from './screens/Practice'
import { AchievementsScreen, ProgressScreen } from './screens/Progress'
import { SafetyScreen, ScienceScreen, SettingsScreen } from './screens/Settings'
import { TodayTab } from './screens/Today'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: 'home' },
  { id: 'practice', label: 'Practice', icon: 'ladder' },
  { id: 'calm', label: 'Calm', icon: 'leaf' },
  { id: 'coach', label: 'Coach', icon: 'chat' },
  { id: 'learn', label: 'Learn', icon: 'book' },
]

function useTheme() {
  const { settings, profile } = useData()
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && media.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      const accent = ACCENTS.find((a) => a.id === settings.accent) ?? ACCENTS[0]
      document.documentElement.style.setProperty('--accent', dark ? accent.dark : accent.light)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f0a0f' : '#f8efee')
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [settings.theme, settings.accent, profile.lastCelebratedLevel])
}

// Check for a saved sign-in once, before the first render needs it.
if (typeof window !== 'undefined') startCloud()

function renderScreen(s: Screen) {
  switch (s.name) {
    case 'lesson': return <LessonScreen id={s.id} />
    case 'challenge': return <ChallengeScreen refId={s.ref} />
    case 'log': return <ExposureLogScreen refId={s.ref} />
    case 'fear': return <FearDetailScreen id={s.id} />
    case 'fearEdit': return <FearEditor id={s.id} />
    case 'record': return <JournalRecordScreen id={s.id} />
    case 'recordNew': return <ThoughtRecordEditor />
    case 'topic': return <TopicScreen id={s.id} />
    case 'calm': return <CalmModeScreen />
    case 'calmTool': return <CalmToolScreen id={s.id} />
    case 'settings': return <SettingsScreen />
    case 'safety': return <SafetyScreen crisis={s.crisis} />
    case 'science': return <ScienceScreen />
    case 'achievements': return <AchievementsScreen />
    case 'progress': return <ProgressScreen />
    case 'calls': return <CallsScreen />
    case 'privacy': return <PrivacyScreen />
    case 'programs': return <ProgramsScreen />
    case 'programIntro': return <ProgramIntroScreen id={s.id} />
    case 'saveAccount': return <SaveAccountScreen />
  }
}

export default function App() {
  useTheme()
  const data = useData()
  const { tab, stack } = useNav()
  const accountId = useAccountId()

  const cloud = useCloudState()

  // Upload any call recordings still waiting on this phone, and drop ones older than 7 days.
  useEffect(() => { syncRecordings().catch(() => {}) }, [accountId])

  // Each profile starts on its own Today screen.
  useEffect(() => { resetNav() }, [accountId])

  useEffect(() => {
    if (!accountId || !data.onboarded) return
    ensureTodayPlan()
    refresh(true)
    scheduleReminderCheck()
    const onVisible = () => { if (document.visibilityState === 'visible') ensureTodayPlan() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [data.onboarded, accountId])

  const top = stack[stack.length - 1]
  if (cloud.recovery) return <div className="app"><NewPasswordScreen /></div>
  if (!accountId && !cloud.ready) return <div className="app"><div className="splash" role="status" aria-label="Loading"><span className="spinner" /></div></div>
  if (!accountId) return <div className="app">{cloudEnabled ? <CloudAuthScreen /> : <AuthScreen />}<ToastHost /></div>
  if (!data.onboarded) {
    return <div className="app">{top ? renderScreen(top) : <Onboarding />}<CelebrationHost /><ToastHost /></div>
  }

  return (
    <div className="app">
      {isDemo() && !top && (
        <div className="demo-banner" role="status">
          <span>Demo profile: explore freely.</span>
          <button onClick={() => { resetNav(); closeAccount() }} data-testid="exit-demo">Exit demo</button>
        </div>
      )}
      <main aria-hidden={top ? true : undefined}>
        {tab === 'today' && <TodayTab />}
        {tab === 'practice' && <PracticeTab />}
        {tab === 'calm' && <CalmTab />}
        {tab === 'coach' && <CoachTab />}
        {tab === 'learn' && <LearnTab />}
      </main>
      {!top && (
        <nav className="tabbar" aria-label="Main">
          {TABS.map((t) => (
            <button key={t.id} className={`tab${t.id === 'calm' ? ' tab-calm' : ''}`} aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => { haptic('select'); setTab(t.id) }}>
              <Icon name={t.icon} />
              {t.label}
            </button>
          ))}
        </nav>
      )}
      {stack.map((s, i) => <div key={i} style={{ display: i === stack.length - 1 ? 'block' : 'none' }}>{renderScreen(s)}</div>)}
      <RewardLayer />
      <CelebrationHost />
      <ToastHost />
    </div>
  )
}
