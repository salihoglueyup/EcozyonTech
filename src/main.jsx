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
if (root.firstElementChild) {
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
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
