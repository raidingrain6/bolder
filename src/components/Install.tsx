// "Install app" on phones: Android shows the browser's own install prompt, iPhone gets the two taps
// it takes (Share, then Add to Home Screen). Once installed, Bolder opens full-screen like any app.

import { useEffect, useState } from 'react'

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

let deferred: InstallEvent | null = null
const listeners = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; listeners.forEach((f) => f()) })
  window.addEventListener('appinstalled', () => { deferred = null; listeners.forEach((f) => f()) })
}

const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
const isPhone = () => matchMedia('(pointer: coarse)').matches && window.top === window.self

export function InstallButton({ style }: { style?: React.CSSProperties }) {
  const [, force] = useState(0)
  const [help, setHelp] = useState(false)
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => { listeners.delete(f) } }, [])
  if (standalone() || !isPhone()) return null

  async function install() {
    if (deferred) {
      await deferred.prompt()
      await deferred.userChoice
      deferred = null
      force((n) => n + 1)
    } else setHelp(true)
  }

  return (
    <>
      <button className="install-pill" style={style} onClick={install}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>
        Install app
      </button>
      {help && (
        <div className="install-sheet" role="dialog" aria-modal="true" aria-label="Install Bolder" onClick={() => setHelp(false)}>
          <div className="install-card" onClick={(e) => e.stopPropagation()}>
            <h2>Put Bolder on your home screen</h2>
            {isIOS() ? (
              <ol>
                <li>Tap the <b>Share</b> button in Safari’s toolbar.</li>
                <li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li>
              </ol>
            ) : (
              <ol>
                <li>Open your browser’s menu (<b>⋮</b>).</li>
                <li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li>
              </ol>
            )}
            <p className="small muted">Bolder then opens full-screen from its own icon, and works offline.</p>
            <button className="btn btn-primary" onClick={() => setHelp(false)}>Got it</button>
          </div>
        </div>
      )}
    </>
  )
}
