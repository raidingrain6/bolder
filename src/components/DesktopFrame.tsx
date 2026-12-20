// On a laptop or desktop, Bolder is shown the way it's meant to be used: running inside a phone,
// with a QR code to open it on your own phone. The app itself runs in the frame at phone size,
// so everything inside behaves exactly as it does on a real phone.

import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'

const PHONE_W = 390
const PHONE_H = 844
const BEZEL = 14
/** The address the QR code opens. A phone can't reach this computer's localhost, so local testing points it at the live site. */
const PHONE_URL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? 'https://bolder-gold.vercel.app' : location.origin

/** True when this page should show the phone frame instead of the app itself. */
export function wantsFrame(): boolean {
  if (window.top !== window.self) return false // already inside the frame
  if (new URLSearchParams(location.search).has('app')) return false
  if (location.pathname.replace(/\/$/, '') === '/privacy') return false
  if (matchMedia('(display-mode: standalone)').matches) return false
  return matchMedia('(min-width: 500px) and (min-height: 520px) and (pointer: fine)').matches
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

  useEffect(() => {
    if (qr.current) void QRCode.toCanvas(qr.current, PHONE_URL, { width: 128, margin: 1, color: { dark: '#2a0f1c', light: '#fff1f5' } })
  }, [])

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
      </aside>
      <div className="desk-phone" style={{ width: w, height: h }}>
        <div className="desk-bezel" style={{ transform: `scale(${scale})` }}>
          <iframe src={src} title="Bolder" allow="microphone; autoplay; clipboard-write" />
        </div>
      </div>
    </div>
  )
}
