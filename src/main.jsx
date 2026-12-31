import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import App from './app/App.jsx'

const root = document.getElementById('root')
const tree = (
  <StrictMode>
    <App />
  </StrictMode>
)

// Prerendered HTML present (production) -> hydrate; empty (dev) -> render.
// Test for an *element* child, not any node: in dev Vite serves index.html
// verbatim, so the `<!--ssr-outlet-->` comment is itself a child node and
// `hasChildNodes()` would wrongly trigger hydration against an empty root.
// The 404 page was built for another address: draw it afresh.
if (root.firstElementChild && !root.dataset.static) {
  hydrateRoot(root, tree)
} else {
  createRoot(root).render(tree)
}

// Loaded after the app: measuring must not weigh on the first paint. The browser
// buffers the entries, so nothing is missed.
import('./core/lib/vitals.js').then((vitals) => vitals.registerVitals())

// Register the service worker for offline support — production only, so dev
// never serves stale cached assets. Best-effort: failures are non-fatal.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    import('./core/lib/appUpdate.js').then((update) => update.watchForUpdate(navigator.serviceWorker))
    navigator.serviceWorker.register('/sw.js').then((registration) => {
      // A tab left open for days would otherwise never ask for a newer worker.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => {})
      })
    }).catch(() => {})
  })
}
