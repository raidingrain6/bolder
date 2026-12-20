import react from '@vitejs/plugin-react'
import type { IncomingMessage } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/** Runs the files in api/ inside the dev server, so they work locally the same way as on Vercel. */
function devApi(): Plugin {
  return {
    name: 'bolder-dev-api',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res, next) => {
        const name = (req.url ?? '').split('?')[0].replace(/^\//, '')
        if (!/^[a-z-]+$/.test(name)) return next()
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`)
          const handler = mod[req.method ?? 'GET']
          if (typeof handler !== 'function') { res.statusCode = 405; res.end(); return }
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
          const body = req.method === 'POST' ? await readBody(req) : undefined
          const response: Response = await handler(new Request(`http://localhost/api/${name}`, { method: req.method, headers, body }))
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(await response.text())
        } catch (e) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: String(e) }))
        }
      })
    },
  }
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (c) => { data += c })
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

export default defineConfig(({ mode }) => {
  // Make ANTHROPIC_API_KEY from .env.local available to the dev API (never to the browser bundle).
  const env = loadEnv(mode, process.cwd(), '')
  if (env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY
  for (const k of ['METERED_APP', 'METERED_API_KEY', 'METERED_TURN_USERNAME', 'METERED_TURN_PASSWORD', 'SUPABASE_URL', 'VITE_SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'CRON_SECRET']) if (env[k]) process.env[k] = env[k]

  return {
    plugins: [
      react(),
      devApi(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
        manifest: {
          name: 'Bolder: Social Confidence',
          short_name: 'Bolder',
          description: 'Build social confidence one small step at a time, with CBT-based practice.',
          theme_color: '#0f0a0f',
          background_color: '#0f0a0f',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          categories: ['health', 'lifestyle', 'education'],
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
          navigateFallbackDenylist: [/^\/api\//],
          // Voice guide clips: fetched the first time they're played, then kept for offline use.
          runtimeCaching: [{ urlPattern: /\/voice\/.*\.mp3$/, handler: 'CacheFirst', options: { cacheName: 'voice', expiration: { maxEntries: 120 }, rangeRequests: true } }],
        },
      }),
    ],
  }
})
