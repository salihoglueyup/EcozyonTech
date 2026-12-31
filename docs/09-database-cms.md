# 09 — Veritabanı ve CMS (Database & Content Management)

> Neon Postgres, DB-optional mimari, admin paneli, blog CMS, oturum yönetimi
> ve sosyal medya paylaşımı.

---

## İçindekiler

- [Genel Bakış](#genel-bakış)
- [DB-Optional Mimari](#db-optional-mimari)
- [Veritabanı Katmanı](#veritabanı-katmanı)
- [Blog CMS](#blog-cms)
- [Oturum Yönetimi (Session)](#oturum-yönetimi-session)
- [Admin Paneli](#admin-paneli)
- [Sosyal Medya Paylaşımı](#sosyal-medya-paylaşımı)
- [Veri Akışı](#veri-akışı)
- [İlgili Dokümanlar](#i̇lgili-dokümanlar)

---

## Genel Bakış

CMS sistemi tamamen **opsiyoneldir**. `DATABASE_URL` environment variable'ı
olmadan site, statik veri dosyalarından (`src/core/data/posts.js`) çalışır.
Veritabanı eklendiğinde ek özellikler aktifleşir ama mevcut davranış
değişmez.

```mermaid
graph TD
    A{"DATABASE_URL<br/>var mı?"}
    A -->|Evet| B["Neon Postgres<br/>DB fonksiyonları aktif"]
    A -->|Hayır| C["Static fallback<br/>src/core/data/*.js"]

    B --> D["Admin paneli çalışır"]
    B --> E["Blog DB'den okunur"]
    B --> F["İletişim kayıtları DB'ye yazılır"]

    C --> G["Admin 'unconfigured' gösterir"]
    C --> H["Blog static POSTS'tan okunur"]
    C --> I["Form: e-posta ayarlıysa e-postayla gider, değilse 503"]
```

## DB-Optional Mimari

Her veritabanı fonksiyonu `DATABASE_URL` kontrolü yapar:

```javascript
// api/_lib/db/posts.db.js
import { neon } from '@neondatabase/serverless';

function getDb(env = process.env) {
  if (!env.DATABASE_URL) return null;
  return neon(env.DATABASE_URL);
}

export async function listPublished(env) {
  const sql = getDb(env);
  if (!sql) return [];  // DB yok → boş dizi (static fallback)
  const rows = await sql`SELECT * FROM posts WHERE status = 'published' ORDER BY date DESC`;
  return rows.map(mapRow);
}
```

Bu desen tüm DB modüllerinde tutarlıdır:
- `posts.db.js` → `[]` döner
- `contacts.db.js` → sessizce başarısız olur
- `careers.db.js` → sessizce başarısız olur
- `newsletter.db.js` → sessizce başarısız olur

## Veritabanı Katmanı

**Dosyalar:** `api/_lib/db/`

### posts.db.js

| Fonksiyon | Açıklama |
|-----------|----------|
| `listPublished(env)` | Yayınlanmış postları getir |
| `getBySlug(slug, env)` | Slug ile post getir |
| `createPost(data, env)` | Yeni post oluştur |
| `updatePost(slug, data, env)` | Post güncelle |
| `deletePost(slug, env)` | Post sil |
| `dedupBySlug(dbPosts, staticPosts)` | DB + static merge (DB öncelikli) |
| `handlePosts(method, query, env)` | HTTP handler |

**Tablo şeması (posts):**

| Sütun | Tip | Açıklama |
|-------|-----|----------|
| `slug` | text PK | URL slug |
| `status` | text | 'draft' \| 'published' |
| `date` | text | ISO tarih |
| `title` | jsonb | `{ tr: "...", en: "..." }` |
| `excerpt` | jsonb | `{ tr: "...", en: "..." }` |
| `tag` | jsonb | `{ tr: "...", en: "..." }` |
| `author` | jsonb | `{ name: { tr, en }, avatar }` |
| `body` | jsonb | `{ tr: [...blocks], en: [...blocks] }` |
| `terms` | jsonb | İlişkili glossary terim ID'leri |

### contacts.db.js

İletişim formu gönderilerini kaydeder.

### careers.db.js

İş başvurularını kaydeder.

### newsletter.db.js

Bülten abonelerini kaydeder.

### jobs.db.js

İş ilanları CRUD (admin tarafından yönetilir).

## Blog CMS

### Post Body Yapısı

Post body'leri ham HTML değil, **yapılandırılmış blok dizisidir**:

```javascript
body: {
  tr: [
    { h: 'Başlık', id: 'baslik-id' },       // Heading bloku
    'Normal paragraf metni.',                   // String = paragraf
    { h: 'İkinci Başlık', id: 'ikinci' },
    'Başka bir paragraf.',
  ],
  en: [/* aynı yapı */],
}
```

**Neden:** Strict CSP altında raw HTML güvensizdir. Blok yapısı güvenli render sağlar.

### Blog Post Merge Stratejisi

```mermaid
sequenceDiagram
    participant P as Prerender (build-time)
    participant C as Client (mount-sonrası)
    participant S as Static POSTS
    participant D as Database

    Note over P: Build sırasında
    P->>D: listPublished()
    D-->>P: DB posts (veya [])
    P->>S: POSTS
    P->>P: dedupBySlug(dbPosts, POSTS)
    P->>P: Statik HTML oluştur

    Note over C: Tarayıcıda
    C->>C: İlk render: static POSTS (hidrasyon uyumu)
    C->>D: useAllPosts() → fetch /api/posts
    D-->>C: DB + static merged posts
    C->>C: İkinci render: güncel liste
```

**Hidrasyon güvenliği:** İlk render her zaman static POSTS ile yapılır.
DB verileri mount-sonrası `useAllPosts()` hook'u ile gelir — hidrasyon uyumsuzluğu olmaz.

### Deploy Hook

Bir post yayınlandığında, silindiğinde ya da yayından kaldırıldığında `DEPLOY_HOOK_URL`'ye POST yapılır → Vercel rebuild
tetiklenir → yeni post statik HTML'e bake edilir.

## Oturum Yönetimi (Session)

**Dosya:** `api/_lib/auth/session.js`

HMAC-signed httpOnly cookie tabanlı oturum:

**Özellikler:**
- `httpOnly` — JavaScript erişemez
- HMAC imza — cookie tampering tespiti
- JWT bağımlılığı **yok** — saf crypto
- Yedek anahtar **yok** — `SESSION_SECRET` tanımsız veya 32 karakterden kısaysa kimse giriş yapamaz

### Admin Auth

**Dosya:** `api/_lib/auth/admin.auth.js`

Tek yöneticili e-posta/şifre girişi. Bilgiler yalnızca ortam değişkenlerinden
okunur, repoda tutulmaz:

| Değişken | Kural |
|----------|-------|
| `ADMIN_EMAIL` | Zorunlu |
| `ADMIN_PASSWORD` | En az 12 karakter |
| `SESSION_SECRET` | En az 32 karakter, rastgele |
| `ADMIN_TOTP_SECRET` | İsteğe bağlı; tanımlıysa girişte 6 haneli kod da istenir |

Oturum, şifreye ve TOTP anahtarına bağlıdır: biri değişince eski çerezler
geçersiz olur. Veritabanı varsa çıkış yapmak oturumun tüm kopyalarını bitirir.
Yönetici uçları başka kaynaktan gelen yazma isteklerini reddeder.

Biri eksik veya zayıfsa giriş kapalıdır (503). IP başına 15 dakikada 5 deneme
sınırı vardır (429).

## Admin Paneli

**Sayfa:** `src/pages/Admin/` (lazy-loaded, ROUTES dışı)

Admin paneli özellikleri:
- E-posta/şifre ile giriş formu
- Blog post listesi (oluştur / düzenle / sil)
- İki dilli blok editör (TR + EN)
- İletişim kayıtları listesi
- Başvuru listesi
- Bülten abone listesi
- İş ilanları yönetimi

**Güvenlik:**
- ROUTES'ta yok → prerender edilmez → SEO'da görünmez
- `robots.txt`'de `Disallow: /admin`
- httpOnly cookie session
- Her admin endpoint `requireAdmin` ile korunur

## Sosyal Medya Paylaşımı

**Dosya:** `api/_lib/handlers/social.js`

### LinkedIn

Post yayınlandığında LinkedIn UGC Posts API üzerinden paylaşım:

```javascript
export async function publishToLinkedIn(post, env) {
  if (!env.LINKEDIN_ACCESS_TOKEN || !env.LINKEDIN_AUTHOR_URN) {
    return { published: false, demo: true };  // Demo ack
  }
  // LinkedIn UGC Posts API → paylaşım oluştur
}
```

### X (Twitter) / Bluesky

Share-intent URL'leri kullanılır (API entegrasyonu yok):

```
https://twitter.com/intent/tweet?url=...&text=...
```

## Veri Akışı

```mermaid
flowchart TD
    subgraph Admin["Admin Paneli"]
        A1["Login"] --> A2["Session Cookie"]
        A2 --> A3["Post Editör"]
        A3 --> A4["POST /api/admin/posts"]
        A4 --> A5["posts.db.js<br/>createPost()"]
        A5 --> A6["Neon Postgres"]
        A4 --> A7["DEPLOY_HOOK_URL<br/>→ Vercel Rebuild"]
    end

    subgraph Public["Public Site"]
        B1["Blog Sayfası"] --> B2["useAllPosts()"]
        B2 --> B3["fetch /api/posts"]
        B3 --> B4["handlePosts()"]
        B4 --> B5["listPublished()"]
        B5 --> B6["Neon Postgres"]
        B4 --> B7["dedupBySlug(db, static)"]
        B7 --> B8["Merged post listesi"]
    end

    subgraph Build["Build Pipeline"]
        C1["prerender.mjs"] --> C2["listPublished()"]
        C2 --> C3["Neon Postgres<br/>(veya [] fallback)"]
        C1 --> C4["dedupBySlug(db, POSTS)"]
        C4 --> C5["Static HTML<br/>per post"]
    end
```

---

## İlgili Dokümanlar

- [08 — Backend API](./08-backend-api.md)
- [10 — SEO & Prerender](./10-seo-prerender.md)
- [12 — CI/CD & Deployment](./12-ci-cd-deployment.md)
