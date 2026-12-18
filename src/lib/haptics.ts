import { getData } from './store'

// Gentle haptics through the Vibration API. Supported on Android browsers;
// iPhone Safari ignores it, so nothing breaks there.
const PATTERNS = { select: 8, tap: 12, soft: 20, success: [14, 60, 22] } as const

export function haptic(kind: keyof typeof PATTERNS): void {
  try {
    if (!getData().settings.haptics) return
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(PATTERNS[kind] as number | number[])
  } catch {
    /* unsupported */
  }
}
