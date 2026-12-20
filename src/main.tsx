import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { PublicPrivacyPage } from './screens/Privacy.tsx'
import { DesktopFrame, PhoneViewButton, wantsFrame, wantsFullWindow } from './components/DesktopFrame.tsx'

// Inside the desktop phone frame, scrollbars are hidden as they would be on a phone.
if (window.top !== window.self) document.documentElement.classList.add('in-frame')
import './index.css'

// While developing, never let an installed copy of the app (a service worker from an earlier build)
// keep serving old files on localhost. Clear it once, then reload into the current code.
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(async (regs) => {
    if (!regs.length) return
    await Promise.all(regs.map((r) => r.unregister()))
    if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)))
    location.reload()
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {location.pathname.replace(/\/$/, '') === '/privacy' ? <PublicPrivacyPage /> : wantsFrame() ? <DesktopFrame /> : <>{wantsFullWindow() && <PhoneViewButton />}<App /></>}
  </StrictMode>,
)
