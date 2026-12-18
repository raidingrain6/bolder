import react from '@vitejs/plugin-react'
import type { IncomingMessage } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/** Runs api/coach.ts inside the dev server, so the cloud coach works locally the same way as on Vercel. */
function devApi(): Plugin {
  return {
    name: 'bolder-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/turn', async (_req, res) => {
        try {
          const mod = await server.ssrLoadModule('/api/turn.ts')
          const response: Response = await mod.GET()
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(await response.text())
        } catch (e) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: String(e) }))
        }
      })
      server.middlewares.use('/api/coach', async (req, res) => {
        try {
          const mod = await server.ssrLoadModule('/api/coach.ts')
          const body = await readBody(req)
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
          const response: Response = await mod.POST(new Request('http://localhost/api/coach', { method: req.method, headers, body: req.method === 'POST' ? body : undefined }))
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
  for (const k of ['METERED_APP', 'METERED_API_KEY']) if (env[k]) process.env[k] = env[k]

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
          theme_color: '#5b5bd6',
          background_color: '#f4f2ee',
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
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
          navigateFallbackDenylist: [/^\/api\//],
        },
      }),
    ],
  }
})
