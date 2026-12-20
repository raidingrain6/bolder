// Google's own sign-in button (Google Identity Services). Google shows the site's own
// address (getbolder.app) in its sign-in window, instead of the account provider's.
// The ID token it returns is handed to Supabase, which checks it and signs the person in.

/** The OAuth web client ID from Google Cloud. Public by design: it identifies the app, not a secret. */
export const googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || ''

interface GoogleIdApi {
  initialize(config: {
    client_id: string
    callback: (r: { credential: string }) => void
    nonce?: string
    ux_mode?: 'popup' | 'redirect'
    use_fedcm_for_button?: boolean
    itp_support?: boolean
  }): void
  renderButton(el: HTMLElement, options: Record<string, string | number>): void
}
declare global {
  interface Window { google?: { accounts: { id: GoogleIdApi } } }
}

let loading: Promise<GoogleIdApi> | null = null

/** Load Google's script once. */
export function loadGoogleId(): Promise<GoogleIdApi> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('Google sign-in didn’t load.')))
    s.onerror = () => { loading = null; reject(new Error('Couldn’t reach Google. Check your connection and try again.')) }
    document.head.appendChild(s)
  })
  return loading
}

/** A random nonce, and its SHA-256 for Google (Supabase gets the raw one and checks they match). */
export async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  const hashed = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  return { raw, hashed }
}
