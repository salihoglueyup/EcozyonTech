# 08 — Backend API ve Serverless Fonksiyonlar

> Vercel serverless fonksiyonları, Vite dev middleware, handler mimarisi,
> rate limiting, honeypot spam koruması ve kaydedilemeyen formda dürüst 503.

---

## İçindekiler

- [Genel Bakış](#genel-bakış)
- [Endpoint Haritası](#endpoint-haritası)
- [Handler Mimarisi](#handler-mimarisi)
- [Dev Middleware (Vite)](#dev-middleware-vite)
- [Form İşleme](#form-i̇şleme)
- [Rate Limiting](#rate-limiting)
- [Honeypot Spam Koruması](#honeypot-spam-koruması)
- [E-posta Teslimi (Resend)](#e-posta-teslimi-resend)
- [Telemetry ve Web Vitals](#telemetry-ve-web-vitals)
- [Admin API](#admin-api)
- [Ortam Değişkenleri](#ortam-değişkenleri)
- [İlgili Dokümanlar](#i̇lgili-dokümanlar)

---

## Genel Bakış

Backend, **saf mantık** (pure logic) olarak yazılmıştır — framework'a bağımlı
değildir. Aynı handler fonksiyonları hem Vercel serverless adaptörleri hem Vite
dev middleware tarafından çağrılır. Bu sayede:

- Dev ortamda Vercel CLI gerekmez
- Handler'lar doğrudan unit test edilebilir
- Vercel ve lokal aynı mantığı çalıştırır. Tek fark: lokalde `FORMS_DEMO=1` olduğu için formlar anahtarsız da başarılı olur

## Endpoint Haritası

### Public Endpoints

| Method | Path | Handler | Açıklama |
|--------|------|---------|----------|
| POST | `/api/contact` | `handle('contact', ...)` | İletişim formu |
| POST | `/api/newsletter` | `handle('newsletter', ...)` | Bülten aboneliği |
| POST | `/api/apply` | `handle('apply', ...)` | İş başvurusu |
| GET | `/api/posts` | `handlePosts(...)` | Blog yazıları (DB + static) |
| GET | `/api/jobs` | `handleJobs(...)` | İş ilanları |
| POST | `/api/vitals` | `handleVitals(...)` | Web Vitals ingestion |
| POST | `/api/telemetry` | `handleEvent(...)` | Telemetry event ingestion |

### Admin Endpoints

| Method | Path | Handler | Açıklama |
|--------|------|---------|----------|
| POST | `/api/admin/login` | `handleLogin(...)` | E-posta/şifre ile giriş |
| GET | `/api/admin/me` | `handleMe(...)` | Oturum kontrolü |
| POST | `/api/admin/logout` | `handleLogout()` | Çıkış |
| GET/POST | `/api/admin/posts` | `handleAdminPosts(...)` | Post listele / oluştur |
| GET/PUT/DELETE | `/api/admin/posts/:id` | `handleAdminPost(...)` | Post oku / güncelle / sil |
| GET | `/api/admin/contacts` | `handleAdminContacts(...)` | İletişim kayıtları listesi |
| DELETE | `/api/admin/contacts/:id` | `handleAdminContacts(...)` | İletişim kaydı sil |
| PUT | `/api/admin/contacts/:id` | `handleAdminContacts(...)` | Durum güncelle |
| POST | `/api/admin/contacts/:id/reply` | `handleAdminContacts(...)` | Mesaja yanıt gönder |
| PUT | `/api/admin/careers/:id` | `handleAdminCareers(...)` | Başvuru durumu |
| POST | `/api/admin/newsletter/broadcast` | `handleAdminNewsletter(...)` | Bülten gönder |
| GET/POST/PUT/DELETE | `/api/admin/jobs[/:id]` | `handleAdminJobs(...)` | İş ilanları |
| GET | `/api/admin/careers` | `handleAdminCareers(...)` | Başvuru listesi |
| DELETE | `/api/admin/careers/:id` | `handleAdminCareers(...)` | Başvuru sil |
| GET | `/api/admin/newsletter` | `handleAdminNewsletter(...)` | Abone listesi |
| DELETE | `/api/admin/newsletter/:id` | `handleAdminNewsletter(...)` | Abone sil |

## Handler Mimarisi

```mermaid
graph TD
    subgraph Vercel["Vercel Functions"]
        A["api/contact.js"] --> B["import { handle }"]
        C["api/posts.js"] --> D["import { handlePosts }"]
        E["api/admin/login.js"] --> F["import { handleLogin }"]
    end

    subgraph Pure["Pure Logic (api/_lib/)"]
        B --> G["handlers/forms.js<br/>validate + rate limit + deliver"]
        D --> H["db/posts.db.js<br/>Neon query + merge"]
        F --> I["auth/admin.auth.js<br/>session create/verify"]
    end

    subgraph DevMW["Vite Dev Middleware"]
        J["vite.config.js<br/>apiMiddleware()"]
        J --> G
        J --> H
        J --> I
    end
```

Her Vercel function dosyası minimal bir adaptördür:

```javascript
// api/contact.js (Vercel function)
import { handle } from './_lib/handlers/forms.js';

export default async function handler(req, res) {
  // ... body parse, IP extract
  const result = await handle('contact', req.method, body, process.env, ip);
  res.status(result.status).json(result.body);
}
```

## Dev Middleware (Vite)

`vite.config.js`'teki `apiMiddleware` fonksiyonu, Vercel function'larının aynı
mantığını lokal olarak çalıştırır:

```javascript
function apiMiddleware(req, res, next) {
  const route = req.url?.split('?')[0];

  // Admin route'ları (redirect + cookie yönetimi)
  if (route?.startsWith('/api/admin/')) {
    // ... body parse → handleLogin/handleMe/handleLogout/...
    applyResult(res, result);
    return;
  }

  // Public form route'ları
  const KINDS = {
    '/api/contact': 'contact',
    '/api/newsletter': 'newsletter',
    '/api/apply': 'apply'
  };
  // ... → handle(kind, method, body, env, ip)
}
```

**İki yerde mount edilir:**
- `configureServer` — dev server
- `configurePreviewServer` — preview server (e2e testlerin çalıştığı ortam)

## Form İşleme

### Akış

```mermaid
sequenceDiagram
    participant F as Form UI
    participant API as /api/contact
    participant H as handle()
    participant V as processContact()
    participant R as checkRate()
    participant D as deliver()
    participant DB as createContact()

    F->>API: POST { name, email, ... }
    API->>R: checkRate('contact', ip)
    alt Rate limited
        R-->>API: { ok: false, retryAfterMs }
        API-->>F: 429 rate_limited
    end
    R-->>H: { ok: true }
    H->>V: processContact(body)
    V->>V: Honeypot kontrolü
    V->>V: Validasyon (name, email, ...)
    alt Geçersiz
        V-->>H: 422 { errors }
        H-->>F: 422 validation errors
    end
    V-->>H: 200 { data }
    H->>DB: createContact(data, env)
    H->>D: deliver('contact', data, env)
    D->>D: RESEND_API_KEY var mı?
    alt RESEND_API_KEY ya da CONTACT_TO yok
        D-->>H: { delivered: false }
    else İkisi de var
        D->>D: Resend API → e-posta gönder
    end
    alt Kaydedildi ya da e-posta gitti
        H-->>F: 200 { ok: true }
    else İkisi de olmadı
        H-->>F: 503 { error: not_saved }
    end
```

### Validasyon

```javascript
// processContact — alan validasyonu
const name = clamp(input.name, 80);      // Max 80 char
const company = clamp(input.company, 120); // Max 120 char
const email = clamp(input.email, 160);     // Max 160 char
const message = clamp(input.message, 2000); // Max 2000 char

if (name.length < 2) errors.name = 'required';
if (company.length < 1) errors.company = 'required';
if (!EMAIL_RE.test(email)) errors.email = 'invalid';
```

## Rate Limiting

Per-IP sliding window rate limiter:

```javascript
const WINDOWS = {
  contact:    { ms: 60_000, max: 5 },   // 60 saniyede max 5
  newsletter: { ms: 60_000, max: 3 },   // 60 saniyede max 3
  apply:      { ms: 60_000, max: 3 },   // 60 saniyede max 3
};
```

- Module-scoped `Map` kullanır (serverless instance ömrü boyunca yaşar)
- Her 1000 kontrolde expired key'ler temizlenir (memory leak önlemi)
- IP `x-forwarded-for` header'ından alınır
- Vercel'de birden fazla instance döndüğü için %100 garanti değildir
  (best-effort, trafi flood'u engeller)

### Admin giriş sınırı

15 dakikada IP başına en fazla 5 deneme. `DATABASE_URL` tanımlıysa denemeler
`login_attempts` tablosunda tutulur (IP hash'lenir) ve sınır tüm instance'lar
için geçerlidir; veritabanı yoksa veya hata verirse bellek içi sınır devreye
girer.

## Başvuru Durumu E-postası

`PUT /api/admin/careers/:id` yalnızca `notify: true` gönderildiğinde adaya
e-posta atar (`interview`, `hired`, `rejected`). Alıcı, istekten değil
veritabanındaki başvurudan alınır; yanıttaki `mailed` sonucu bildirir.

## Honeypot Spam Koruması

Görünmez `company_website` alanı — CSS ile gizlidir, gerçek kullanıcılar
doldurmaz ama bot'lar doldurur:

```javascript
if (input.company_website) return json(200, { ok: true }); // Sessiz ack
```

Bot'a başarı yanıtı döndürülür, gerçek işlem yapılmaz. Bot fark etmez.

## E-posta Teslimi (Resend)

```javascript
export async function deliver(kind, data, env) {
  // İkisinden biri eksikse e-posta gitmez, yalnızca log
  if (!env.RESEND_API_KEY || !env.CONTACT_TO) {
    console.log(`[forms:${kind}] no email sent, payload:`, data);
    return { delivered: false, demo: true };
  }

  // Production: Resend API ile e-posta gönder
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` },
    body: JSON.stringify({
      from: env.CONTACT_FROM || 'Ecozyon Site <onboarding@resend.dev>',
      to: env.CONTACT_TO,
      subject: `[Ecozyon] ${kind} — ${data.email}`,
      text: JSON.stringify(data, null, 2),
    }),
  });
  return { delivered: res.ok, demo: false };
}
```

Veritabanı kaydı ve e-posta ayrı ayrı denenir. İkisi de olmazsa uç 503
`not_saved` döner ve form ziyaretçiye gönderilemediğini söyler. Yerel `dev` ve
`preview` sunucuları `FORMS_DEMO=1` verir; formlar orada anahtarsız da başarılı olur.

## Telemetry ve Web Vitals

### Web Vitals (`/api/vitals`)

`web-vitals` kütüphanesi CLS, FCP, FID, LCP, TTFB metriklerini toplar.
Beacon olarak `/api/vitals`'a gönderilir.

- `VITALS_WEBHOOK_URL` set ise → webhook'a forward
- Set değilse → demo ack

### Telemetry (`/api/telemetry`)

Cookieless, DNT/GPC-aware event takibi:

```javascript
// src/core/lib/telemetry.js
track('page_view', { path: '/services' });
track('cta_click', { label: 'hero_explore' });
```

- `navigator.doNotTrack === '1'` ise → gönderilmez
- `navigator.globalPrivacyControl === true` ise → gönderilmez
- İsim kasıtlı olarak "telemetry" — content blocker'lar "analytics" içeren URL'leri engeller

### Dev HUD'lar

- `VitalsHud` — Dev modda Web Vitals overlay
- `EventsHud` — Dev modda event stream overlay

## Admin API

Admin endpoint'leri `requireAdmin` middleware ile korunur:

```javascript
// Session kontrolü → HMAC-signed httpOnly cookie
const session = readSession(cookieHeader, env);
if (!session) return json(401, { ok: false });
```

Detaylı admin auth ve CMS sistemi → [09 — Database & CMS](./09-database-cms.md)

## Ortam Değişkenleri

Tüm değişkenler **opsiyoneldir** — hiçbiri olmadan site açılır, ama formlar kaydedilemediği için hata verir:

| Variable | Açıklama | Yoksa |
|----------|----------|-------|
| `DATABASE_URL` | Neon Postgres connection string | İçerik statik; e-posta da yoksa formlar 503 |
| `RESEND_API_KEY` | Resend e-posta API key | E-posta gitmez; veritabanı da yoksa formlar 503 |
| `CONTACT_TO` | E-posta alıcısı | `RESEND_API_KEY` ile aynı |
| `CONTACT_FROM` | E-posta göndericisi | Varsayılan Resend |
| `VITALS_WEBHOOK_URL` | Vitals webhook URL | Demo ack |
| `SESSION_SECRET` | HMAC session key (≥32 karakter) | Admin girişi kapalı |
| `ADMIN_EMAIL` | Admin e-postası | Admin girişi kapalı |
| `ADMIN_PASSWORD` | Admin şifresi (≥12 karakter) | Admin girişi kapalı |
| `ADMIN_TOTP_SECRET` | İki adımlı giriş anahtarı | Yalnız şifre |
| `DATA_RETENTION_DAYS` | Eski mesaj ve başvuruları kalıcı siler | Saklanır |
| `DEPLOY_HOOK_URL` | Vercel deploy hook | Yeniden build tetiklenmez |
| `LINKEDIN_ACCESS_TOKEN` | LinkedIn UGC Posts API | Demo ack |
| `LINKEDIN_AUTHOR_URN` | LinkedIn author URN | Demo ack |

---

## İlgili Dokümanlar

- [09 — Database & CMS](./09-database-cms.md)
- [12 — CI/CD & Deployment](./12-ci-cd-deployment.md)
- [11 — Testing Strategy](./11-testing-strategy.md)

## Bülten onayı

`DATABASE_URL`, `RESEND_API_KEY`, `CONTACT_FROM` ve `SESSION_SECRET` birlikte
tanımlıysa kayıt çift onaylıdır: adres, e-postadaki bağlantıdaki düğmeye
basılana kadar (`/api/newsletter?confirm=<token>`) gönderim almaz.

## Newsletter unsubscribe

`GET /api/newsletter?unsubscribe=<token>` shows a confirmation page; `POST` to the
same URL removes the address. The token is the address plus an HMAC keyed by
`SESSION_SECRET`, and each broadcast email carries its own link. `SITE_URL`
overrides the origin used in that link. A broadcast counts only the batches the
mail service accepted, and answers 502 when none were.
