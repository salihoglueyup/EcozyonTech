import { fileURLToPath, URL } from 'node:url'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolveStatic } from './scripts/static-routes.mjs'
import { defineConfig } from 'vite'
import { SITE } from './src/core/config/site.js'
import react from '@vitejs/plugin-react'
import { handle } from './api/_lib/handlers/forms.js'
import { handleVitals } from './api/_lib/handlers/vitals.js'
import { handleEvent } from './api/_lib/handlers/telemetry.js'
import { handlePosts } from './api/_lib/db/posts.db.js'
import { handleAdmin } from './api/_lib/handlers/admin-router.js'
import { handleJobs } from './api/_lib/db/jobs.db.js'
import { applyResult } from './api/admin/_send.js'
import { handleConfirm, handleUnsubscribe } from './api/_lib/handlers/unsubscribe.js'

// Shared /api middleware: runs the exact serverless logic locally so forms +
// vitals work without the Vercel CLI. Mounted on both the dev server and the
// preview server (the latter is what e2e tests run against).
function apiMiddleware(req, res, next) {
  const route = req.url?.split('?')[0]

  // Admin routes need Set-Cookie, so they bypass the JSON path below and
  // translate the neutral handler result onto the response.
  if (route?.startsWith('/api/admin/')) {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', async () => {
      let body = {}
      try { body = raw ? JSON.parse(raw) : {} } catch { body = {} }
      applyResult(res, await handleAdmin({
        method: req.method,
        path: route.slice('/api/admin/'.length),
        body,
        cookie: req.headers.cookie || '',
        env: process.env,
        ip: req.socket?.remoteAddress || '',
        origin: req.headers.origin,
        host: req.headers.host,
      }))
    })
    return
  }

  const link = new URLSearchParams(req.url?.split('?')[1] || '')
  const confirm = route === '/api/newsletter' && link.get('confirm')
  const unsubscribe = route === '/api/newsletter' && link.get('unsubscribe')
  if (confirm || unsubscribe) {
    const run = confirm ? handleConfirm : handleUnsubscribe
    run(req.method, confirm || unsubscribe, process.env).then(({ status, html }) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.end(html)
    })
    return
  }

  const KINDS = { '/api/contact': 'contact', '/api/newsletter': 'newsletter', '/api/apply': 'apply' }
  const kind = KINDS[route]
  const isVitals = route === '/api/vitals'
  const isTelemetry = route === '/api/telemetry'
  const isPosts = route === '/api/posts'
  const isJobs = route === '/api/jobs'
  if (!kind && !isVitals && !isTelemetry && !isPosts && !isJobs) return next()
  let raw = ''
  req.on('data', (c) => (raw += c))
  req.on('end', async () => {
    let body = {}
    try { body = raw ? JSON.parse(raw) : {} } catch { body = {} }
    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || ''
    const query = Object.fromEntries(new URLSearchParams(req.url?.split('?')[1] || ''))
    const { status, body: out, headers = {} } = isVitals
      ? await handleVitals(req.method, body, process.env, ip)
      : isTelemetry
        ? await handleEvent(req.method, body, process.env, ip)
        : isPosts
          ? await handlePosts(req.method, query, req.headers.cookie || '', process.env)
          : isJobs
            ? await handleJobs(req.method, process.env)
            : await handle(kind, req.method, body, { FORMS_DEMO: '1', ...process.env }, ip)
    res.statusCode = status
    for (const [name, value] of Object.entries(headers)) res.setHeader(name, value)
    if (out == null) { res.end(); return }
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(out))
  })
}

// `vite preview` would answer every address with the home page. Answer like the
// host instead (see scripts/static-routes.mjs).
function hostRoutes({ root, build }) {
  const dist = `${root}/${build.outDir}`
  const { rewrites, redirects } = JSON.parse(readFileSync(`${root}/vercel.json`, 'utf8'))
  const exists = (file) => existsSync(dist + file) && statSync(dist + file).isFile()
  return (req, res, next) => {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname.startsWith('/api/')) return next()
    const { file, status, location } = resolveStatic(decodeURIComponent(url.pathname), {
      exists, rewrites, redirects, query: url.searchParams,
    })
    if (location) {
      res.writeHead(status, { Location: encodeURI(location) + url.search })
      return res.end()
    }
    if (status === 200) {
      req.url = file + url.search
      return next()
    }
    res.statusCode = status
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(readFileSync(dist + file))
  }
}

function devApi() {
  return {
    name: 'dev-api',
    configureServer(server) { server.middlewares.use(apiMiddleware) },
    configurePreviewServer(server) {
      server.middlewares.use(apiMiddleware)
      server.middlewares.use(hostRoutes(server.config))
    },
  }
}

// https://vite.dev/config/
// index.html has no access to site.js, so the address is filled in here.
function siteUrl() {
  return {
    name: 'site-url',
    transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', SITE.url) },
  }
}

export default defineConfig({
  plugins: [react(), devApi(), siteUrl()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (
            id.includes('node_modules/react-router') ||
            id.includes('node_modules/react-dom') ||
            id.includes('node_modules/react/')
          ) {
            return 'vendor';
          }
          return undefined;
        },
      },
    },
  },
  // Match production's automatic JSX runtime in the Vitest transform so
  // files that don't import React (primitives, layouts, pages) work in tests.
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    css: false,
    // Unit/integration tests live under src/ and api/; e2e/ is Playwright's
    // (different runner) so keep Vitest from picking up its *.spec.js files.
    include: ['src/**/*.{test,spec}.{js,jsx}', 'api/**/*.{test,spec}.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      // Only score the actual app + shared API logic. Three.js, dev-tweaks,
      // configs and tests are excluded so the percentage tracks coverage that
      // we can meaningfully act on.
      include: ['src/**/*.{js,jsx}', 'api/_lib/**/*.js'],
      thresholds: {
        // Vitest 5 maps V8 coverage onto the syntax tree, which counts more than
        // Vitest 3 did: the same tests went from ~90% to ~83% lines. Current:
        // ~83% lines, ~80% stmts, ~75% fns, ~70% branches. Floors sit just
        // below to guard regressions; raise as tests grow.
        lines: 82,
        statements: 80,
        functions: 74,
        branches: 69,
      },
      exclude: [
        'src/**/*.test.{js,jsx}',
        'src/**/*.config.{js,jsx}',
        'src/test/**',
        'src/main.jsx',
        'src/entry-server.jsx',
        'src/app/App.jsx',
        'src/core/lib/vitals.js',
        'src/shared/ui/VitalsHud.jsx',
        'src/core/lib/telemetry.js',
        'src/shared/ui/EventsHud.jsx',
        'src/features/dev-tweaks/**',
        'src/shared/3d/**',
      ],
    },
  },
})
