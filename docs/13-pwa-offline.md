# 13 — PWA ve Offline Destek

> Service worker, manifest, precache stratejisi, offline fallback ve
> production-only registration.

---

## İçindekiler

- [Genel Bakış](#genel-bakış)
- [Manifest](#manifest)
- [Service Worker](#service-worker)
- [Precache Listesi](#precache-listesi)
- [Fetch Stratejileri](#fetch-stratejileri)
- [Cache Versioning](#cache-versioning)
- [Registration](#registration)
- [Offline Fallback](#offline-fallback)
- [İlgili Dokümanlar](#i̇lgili-dokümanlar)

---

## Genel Bakış

Ecozyon Tech, kurulabilir (installable) bir PWA olarak yapılandırılmıştır.
El yazması (hand-rolled) bir service worker kullanılır — Workbox bağımlılığı
yoktur.

```mermaid
graph TD
    A["index.html"] --> B["manifest.webmanifest<br/>(PWA metadata)"]
    A --> C["main.jsx<br/>(SW registration)"]
    C --> D["public/sw.js<br/>(Service Worker)"]
    D --> E["Precache:<br/>/, offline.html,<br/>fonts, icons"]
    D --> F["Runtime Cache:<br/>Navigations + Assets"]
```

## Manifest

**Dosya:** `public/manifest.webmanifest`

```json
{
  "name": "Ecozyon Tech",
  "short_name": "Ecozyon",
  "description": "AI + sustainability + wearables",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#f8fafc",
  "theme_color": "#0EA5E9",
  "icons": [
    { "src": "/assets/logo/logo.jpg", "sizes": "192x192", "type": "image/jpeg" },
    { "src": "/assets/logo/logo.jpg", "sizes": "512x512", "type": "image/jpeg" }
  ]
}
```

### HTML Entegrasyonu

```html
<!-- index.html -->
<link rel="manifest" href="/manifest.webmanifest" />
<link rel="apple-touch-icon" href="/assets/logo/logo.jpg" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<meta name="apple-mobile-web-app-title" content="Ecozyon" />
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f8fafc" />
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0b1220" />
```

## Service Worker

**Dosya:** `public/sw.js` (~72 satır)

### Tasarım Kararları

- **Workbox kullanılmıyor** — basitlik ve kontrol
- **El yazması** — navigasyon ve asset stratejileri açıkça tanımlı
- **Cache versioning** — sürüm derlemede üretilir

## Precache Listesi

```javascript
const CACHE = `ecozyon-${VERSION}`;
const PRECACHE = [
  '/',                              // Ana sayfa
  '/offline.html',                  // Offline fallback
  '/offline.css',
  '/manifest.webmanifest',          // PWA manifest
  '/icon.svg',                      // Uygulama ikonu
  '/favicon.svg',                   // Favicon
  '/fonts/inter-latin.woff2',       // Body font (latin base)
  '/fonts/space-grotesk-latin.woff2', // Display font (latin base)
];
```

Bu dosyalar SW yüklendiğinde hemen cache'e alınır. Offline durumda bile
marka fontları ve temel shell çalışır.

## Fetch Stratejileri

### Navigasyon: Network-First

```mermaid
sequenceDiagram
    participant B as Tarayıcı
    participant SW as Service Worker
    participant N as Ağ
    participant C as Cache

    B->>SW: navigate to /services
    SW->>N: fetch /services
    alt Ağ başarılı
        N-->>SW: 200 HTML
        SW->>C: cache.put (güncelle)
        SW-->>B: 200 HTML
    else Ağ başarısız
        SW->>C: cache.match /services
        alt Cache'te var
            C-->>SW: Cached HTML
            SW-->>B: Cached HTML
        else Cache'te yok
            SW->>C: cache.match /offline.html
            C-->>SW: Offline page
            SW-->>B: Offline page
        end
    end
```

### Diğer dosyalar

- Adında içerik özeti olan `/assets/*` dosyaları **cache-first**.
- Diğer her şey (yazı tipleri, `feed.xml`, `sitemap.xml`, logolar):
  önbellekteki kopya hemen verilir, arkada tazelenir (stale-while-revalidate).
- Yalnız başarılı yanıtlar saklanır; `/api/*` hiç önbelleğe alınmaz.


### Kapsam Dışı

- Cross-origin istekler (analytics, embeds) → **dokunulmaz**
- GET dışı istekler → **dokunulmaz**

## Cache Versioning

`public/sw.js` içindeki `VERSION` yer tutucusunu derleme doldurur
(`scripts/stamp-sw.mjs`); her yayın kendiliğinden yeni bir önbellek açar ve
`activate` eskileri siler. Elle artırılacak bir sabit yoktur.


## Registration

**Dosya:** `src/main.jsx`

```javascript
// Production-only: dev'de stale cached asset'ler sorun olur
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
```

- **PROD only** — dev modda SW kayıt edilmez
- **Best-effort** — hata sessizce yutulur (SW kritik değil)
- **load event** — ilk paint'i engellemez

## Offline Fallback

**Dosya:** `public/offline.html`

Minimal, bağımsız bir HTML sayfası:
- Harici bağımlılık yok (inline CSS)
- Marka renkleri ve fontu
- "Çevrimdışısınız" mesajı
- "Tekrar dene" butonu

```html
<!-- Sadece ağ başarısız VE hedef sayfa cache'te olmadığında gösterilir -->
<h1>Çevrimdışısınız</h1>
<p>İnternet bağlantınızı kontrol edin.</p>
<button onclick="location.reload()">Tekrar Dene</button>
```

---

## İlgili Dokümanlar

- [01 — Architecture Overview](./01-architecture-overview.md)
- [12 — CI/CD & Deployment](./12-ci-cd-deployment.md)
- [11 — Testing Strategy](./11-testing-strategy.md)
