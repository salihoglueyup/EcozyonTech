# Ecozyon Tech — Büyük Yol Haritası (hata, güvenlik, geliştirme)

## Context
Kullanıcı isteği: önceki planla birlikte projedeki tüm hataları baştan sona toplayan, çok fazlı, tek ve
büyük bir `.md`; adım adım takip edilebilsin. Tarama `main` = `a83033c` üzerinde yapıldı.

**Taramanın sınırı:** API, veri katmanı, yapılandırma, derleme betiği ve canlı site incelendi; arayüz
tarafı hedefli taramayla bakıldı (her dosya satır satır okunmadı). Gerçek veritabanı, gerçek e-posta ve
ekran okuyucu denenmedi. Bu yüzden "tüm hatalar" garantisi yoktur; Faz 16 yeniden tarama fazıdır.

**Son güncelleme:** 31.12.2026. Bir madde bitince kutusunu aynı PR'da işaretle.

## Nasıl kullanılır
- Her madde: `[ ]` kutusu, kimlik, önem, kanıt, yapılacak, test/bitti ölçütü.
- Önem: 🔴 kritik · 🟠 yüksek · 🟡 orta · ⚪ düşük.
- Kanıt: **[D]** doğrulandı (canlıda ya da çalıştırılarak) · **[K]** kodda görüldü · **[?]** önce kontrol et.
- Kural: her faz ayrı dal + ayrı PR; davranış değişikliğinde önce başarısız test; kapılar yeşil olmadan
  birleştirme yok; push/PR/birleştirme için onay istenir; gizli değer ve hesap ayarı kullanıcıya aittir.
- Kapılar: `npm run lint` · `npm run test:coverage` · `npm run build` · `npm run bundle:check` ·
  `npm run e2e` · `npm audit`.

## Özet tablo

| Faz | Konu | Dal | Önem | Kim |
|---|---|---|---|---|
| 0 | Belgeyi depoya al, temizlik | `docs/roadmap` | ⚪ | ben |
| 1 | Alan adı ve SEO'nun kırık temeli | `fix/site-url` | 🔴 | karar sende |
| 2 | Bağımlılık PR'ları | `chore/deps` | 🟠 | ben |
| 3 | Veritabanı testleri | `test/database` | 🟠 | ben |
| 4 | Herkese açık API dayanıklılığı | `fix/public-api` | 🟠 | ben |
| 5 | Yayınlama akışı hataları | `fix/publishing` | 🟠 | ben |
| 6 | Admin paneli | `fix/admin` | 🟡 | ben |
| 7 | Güvenlik sıkılaştırma | `security/round-2` | 🟡 | ben + sen |
| 8 | PWA / önbellek | `fix/pwa` | 🟡 | ben |
| 9 | Çalışmayan düğmeler ve bağlantılar | `fix/dead-ui` | 🟠 | ben |
| 10 | Dil (TR/EN) bütünlüğü | `fix/i18n` | 🟡 | ben |
| 11 | Erişilebilirlik ve hareket | `fix/a11y` | 🟡 | ben |
| 12 | Gerçek `/en/` sayfaları ve SEO | `feat/en-routes` | 🟡 | ben |
| 13 | Performans | `perf/round-2` | ⚪ | ben |
| 14 | Kod sağlığı, test ve CI | `chore/quality` | ⚪ | ben |
| 15 | Canlı kurulum | — | 🟠 | sen + ben |
| 16 | Yeniden tarama ve yeni özellikler | — | ⚪ | birlikte |

Önerilen sıra: 0 → 1 → 2 → 3 → 4 → 5 → 9 → 6 → 7 → 8 → 10 → 11 → 15 → 12 → 13 → 14 → 16.

---

## Faz 0 — Belge ve temizlik
- [x] **F0.1** ⚪ Bu belgeyi `docs/ROADMAP.md` yap; `CLAUDE.md`'ye tek satır bağlantı koy.
- [x] **F0.2** ⚪ [K] `AGENTS.md`, `.agents/`, `.codex/` izlenmiyor. Kime ait olduklarını sor; ya commit
  edilir ya `.gitignore`'a girer. Sormadan dokunma.
- [ ] **F0.3** ⚪ [K] Birleşmiş yerel/uzak dalları listele; silme için onay al.
- [x] **F0.4** ⚪ [?] (diğer fazlardan sonra yapılacak) `docs/01…15` ve `FULL-DOCUMENTATION.md` güvenlik değişikliklerinden (oturum, 2FA,
  bülten onayı, CSP, logolar) önce yazılmış olabilir; kodla karşılaştır, eskiyen yerleri güncelle.
- **Bitti:** belge `main`'de, `git status` temiz.

## Faz 1 — Alan adı ve SEO temeli 🔴
- [x] **F1.1** 🔴 [D] `SITE.url = https://ecozyon.tech` (`src/core/config/site.js:6`), ama o adres bu siteyi
  sunmuyor: WordPress.com'da **"Private Site"** dönüyor. Canlı `ecozyon-tech.vercel.app` sayfalarının
  canonical'ı, `og:image`'ı, sitemap'i ve JSON-LD'si oraya işaret ediyor.
  Etki: arama motoru canlı siteyi asıl adres saymaz; sosyal medya önizleme görselleri yüklenmez;
  LinkedIn paylaşımı (`social.js postUrl`) kapalı siteye gider; bülten bağlantıları yedek adres olarak
  onu kullanabilir (`unsubscribe.js linkFor`).
- [x] **F1.2** Karar (sende): (a) `ecozyon.tech` Vercel'e bağlanır (DNS sende) **ya da**
  (b) `SITE.url` geçici olarak `https://ecozyon-tech.vercel.app` olur.
- [x] **F1.3** Kararı uygula: `site.js`, `index.html` (JSON-LD, meta), testlerdeki beklenen adresler.
  Adres tek kaynaktan gelsin; derlemede `SITE_URL` ile ezilebilsin.
- [x] **F1.4** 🟡 [K] `index.html` `sameAs` kendi adresini gösteriyor; gerçek sosyal adresler yoksa kaldır.
- [ ] **F1.5** 🟡 [?] (alan adının posta kayıtları var; kutunun teslim aldığı denenmedi) `hello@ecozyon.tech` ve sayfalardaki diğer e-postalar gerçekten teslim alıyor mu?
- **Test:** derlenen HTML'de canonical/og/sitemap tek ve doğru adres; canlıda `og:image` 200 ve görsel.
- **Bitti:** canlı sayfanın canonical'ı yine bu siteyi açıyor.

## Faz 2 — Bağımlılıklar
- [x] **F2.1** 🟡 [D] Açık Dependabot PR'ları #14–#21. Tek dalda, her biri ayrı commit.
- [x] **F2.2** Actions v7 (#14–16); küçük/yama grubu (#17).
- [x] **F2.3** jest-axe 11 (#18), jsdom 31 (#19): sürüm notu Context7'den; testler.
- [x] **F2.4** 🟠 [D] web-vitals 6 (#20) `verify`'da düşüyor: `src/core/lib/vitals.js` uyarlanır; makul
  değilse 5'te kalır, gerekçe yazılır.
- [x] **F2.5** Inter 6 (#21): yazı tipi görünümü `npm run e2e:visual` ile ve tarayıcıda karşılaştırılır
  (`public/fonts/` elle tutulan kopyalar da kontrol edilir).
- **Bitti:** 8 PR kapalı ya da gerekçeli açık; `npm audit` 0.

## Faz 3 — Veritabanı testleri
- [x] **F3.1** 🟠 [K] SQL yalnız sahte istemciyle test ediliyor; hiçbir sorgu gerçek Postgres'te çalışmadı.
- [x] **F3.2** `@electric-sql/pglite` (yalnız dev). `src/test/pg.js`: `neon()` sahtesi
  `async (s, ...v) => (await pg.sql(s, ...v)).rows`. Uygulama kodu değişmez.
- [x] **F3.3** `posts`, `jobs`: şema iki kez kurulabilir; ekle/oku/güncelle/sil; jsonb ve `date` dönüşümü.
- [x] **F3.4** `contacts`, `careers`: kayıt, durum, silme, `DATA_RETENTION_DAYS` temizliği.
- [x] **F3.5** `newsletter`: eski tabloya `confirmed_at` eklenmesi (mevcut abone onaylı kalır), bekleyen →
  onaylı, tekrar abonelik.
- [x] **F3.6** `login-attempts`, `admin-state`: pencere sınırı, eşzamanlı deneme, oturum iptali.
- [x] **F3.7** Bulunan hatalar `api/_lib/db/*.db.js`'te düzeltilir.
- **Sınır:** PGlite Neon HTTP sürücüsü değildir (`bigint`/tarih dönüşü farklı olabilir) → F15.4.

## Faz 4 — Herkese açık API
- [x] **F4.1** 🟠 [K] `handlePosts` (`db/posts.db.js`) hata yakalamıyor ve `ensureSchema` çağırmıyor:
  tablosu henüz olmayan yeni veritabanında ya da kesintide `/api/posts` 500 döner. `handleJobs` gibi boş
  listeye düş; `?slug=` için 404/503 ayrımı yap.
- [x] **F4.2** 🟡 [K] `handleJobs` her ziyaretçi isteğinde `CREATE TABLE IF NOT EXISTS` çalıştırıyor.
  Örnek başına bir kez (memo) ya da yalnız admin yolunda.
- [x] **F4.3** 🟡 [K] `/api/posts`, `/api/jobs` için önbellek başlığı yok: her görüntüleme fonksiyon +
  DB çağrısı. `s-maxage` + `stale-while-revalidate` (önizleme ve çerezli istek hariç).
- [x] **F4.4** 🟡 [K] `forwardVitals`, `forwardEvent`, takım e-postası, Deploy Hook ve LinkedIn
  `fetch`'lerinde süre sınırı yok/eksik → `AbortSignal.timeout`.
- [x] **F4.5** ⚪ [?] İstek gövdesi boyutu yalnız platform sınırına bağlı; yanlış `Content-Type` ile
  metin gövde gelince davranışı test et.
- [x] **F4.6** ⚪ [K] `clamp` uzun alanı sessizce kesiyor; formda `maxLength` ile sunucu sınırları eşit olsun.
- [x] **F4.7** ⚪ [K] Bülten onayı kapalıyken aynı adres tekrar gelince takıma her seferinde e-posta gidiyor
  (`forms.js handle`). `existing` ise gönderme.
- **Test:** her biri için handler testi (boş DB, atan sahte `sql`, zaman aşımı).

## Faz 5 — Yayınlama akışı
- [x] **F5.1** 🟠 [K] `handleAdminPost` PUT: durum `published` ise **her kaydetmede** yan etkiler çalışır →
  yayımlanmış yazıda her düzeltme LinkedIn'de **yeni paylaşım** açar. Yalnız taslak→yayında geçişinde
  paylaş (önceki durumu oku).
- [x] **F5.2** 🟠 [K] Silme ve yayından kaldırma Deploy Hook tetiklemiyor: içerik, sonraki yayına kadar
  statik HTML'de, sitemap'te ve `feed.xml`'de kalır. Yazı ve ilan için tetikle.
- [x] **F5.3** 🟡 [K] Deploy Hook HTTP hatası da `deploy: true` sayılıyor (`res.ok` bakılmıyor).
- [x] **F5.4** 🟡 [K] `DATE_RE` `2026-99-99`'u geçiriyor → veritabanı hatası → 503. Gerçek tarih doğrula (422).
- [x] **F5.5** 🟡 [K] Aynı `slug` ile kayıt 503 `db_error` dönüyor → 409 + alan hatası.
- [x] **F5.6** ⚪ [K] Aynı başlıklı ara başlıklar aynı `id`'yi alır (`normalizeBody`) → `-2`, `-3` ekle.
- [x] **F5.7** 🟡 [?] Yayından kaldırılan yazının statik kopyası ile `mergePosts` davranışı: statik
  `POSTS` slug'ı DB'de taslaksa sitede hâlâ görünür mü? Testle, istenen davranışı belirle.

## Faz 6 — Admin paneli (`src/pages/Admin/index.jsx`, 837 satır)
- [x] **F6.1** 🟡 [K] Giriş ve işlemlerde `alert()`; mevcut `Toast` + form hata satırı kullanılır.
- [x] **F6.2** 🟡 [K] TR/EN panelde sabit metin karışık ("Reply sent successfully!", "Hatalı giriş") →
  `core/i18n/ns/admin.js`.
- [x] **F6.3** 🟡 [K] Listeler hata/401'de sessizce **boş** görünüyor (`r.ok ? r.json() : {}`): "veri yok"
  ile "yüklenemedi / oturum bitti" ayrılmalı; 401'de giriş ekranı.
- [x] **F6.4** 🟡 [K] `markAsRead` yanıtı kontrol etmiyor; hata kullanıcıya görünmüyor.
- [x] **F6.5** 🟠 [K] Bülten gönderimi: tekrar basma/yeniden deneme koruması yok, konu/metin uzunluk
  sınırı yok, Resend hız sınırında yarım kalabilir. Gönderim kimliği + düğmeyi kilitle + 429'da bekle +
  başarısız adresleri raporla.
- [x] **F6.6** ⚪ [?] Form alanlarının etiketleri: 15 alan, ~8 `htmlFor/aria-label`. Admin sayfasında axe.
- [x] **F6.7** ⚪ 837 satırlık dosyayı sekme başına bileşene böl (davranış aynı; önce test).
- [ ] **F6.8** ⚪ Uzun listeler için sayfalama (API `limit/offset`).
  Not: liste sayfa sayfa (20'şer) gösteriliyor; API `limit/offset` henüz yok, kutu bu yüzden açık.
  Karar: bu boyuttaki bir demo için eklenmiyor (özet sayıları ve bülten gönderimi tam listeyi kullanıyor).

## Faz 7 — Güvenlik sıkılaştırma
- [x] **F7.1** 🟡 [D] CodeQL yok → `.github/workflows/codeql.yml` (PR, main, haftalık).
- [x] **F7.2** 🟡 [K] Actions sürüm etiketine bağlı → commit SHA (sürüm yorumda).
- [x] **F7.3** 🟡 [D] `/.well-known/security.txt` yok (uygulama sayfası dönüyor) →
  `public/.well-known/security.txt` (Contact: özel açık bildirimi adresi, Expires 1 yıl) + süre testi.
- [x] **F7.4** ⚪ CSP: `style-src 'self'; style-src-attr 'unsafe-inline'`; derlenen `index.html`'deki tek
  `<style>` bloğu CSS'e taşınır (152 `style={{}}` yüzünden tümden kaldırılamaz). İhlal çıkarsa geri al.
- [x] **F7.5** 🟡 Admin işlem günlüğü (giriş, silme, gönderim; kişisel veri yazmadan).
  Not: `[audit]` satırları sunucu günlüğüne yazılır; ne kadar saklanacağı Vercel planına bağlı.
- [x] **F7.6** ⚪ [?] Gizli değer taraması geçmişte (secret scanning açık — uyarı listesi kontrol).
- [x] **F7.7** ⚪ Kişisel veri: gizlilik sayfası, saklama süresi, onay ve silme yollarıyla uyumlu mu; çerez
  bandı gerçek durumu mu anlatıyor (telemetri çerezsiz, tercih `localStorage`).
- [ ] **F7.8** 🟠 **Sen:** `main` branch protection · Dependabot alerts/security updates (kapalı, [D]) ·
  Private vulnerability reporting.

## Faz 8 — PWA ve önbellek (`public/sw.js`, `manifest.webmanifest`)
- [x] **F8.1** 🟠 [K] Hash'siz dosyalar **cache-first** ve sürüm sabit (`ecozyon-v3`): `feed.xml`,
  `sitemap.xml`, `/logos/*`, ekip fotoğrafları, yazı tipleri güncellense de eski kopya sunulur.
  Yalnız `/assets/*-hash` cache-first; diğerleri stale-while-revalidate; sürüm derlemede üretilsin.
- [x] **F8.2** 🟡 [K] Sayfa gezinmelerinde hatalı yanıtlar (500, 404) da önbelleğe yazılıyor → `res.ok` şartı.
- [x] **F8.3** 🟡 [D] Manifest ikonu 200×200 JPEG ama `512x512` diye bildiriliyor, `maskable` de aynı
  dosya → gerçek 192 ve 512 PNG + ayrı maskable.
  Not: ikonlar 200×200 logodan üretildi; 512'lik sürüm biraz yumuşak. Vektör ya da büyük logo gelirse yenilenir.
- [x] **F8.4** ⚪ [?] `offline.html` CSP altında doğru görünüyor mu; TR/EN.
- [x] **F8.5** ⚪ Güncelleme bildirimi ("yeni sürüm var, yenile").
- **Test:** `src/test/pwa.test.js` genişlet; tarayıcıda çevrimdışı deneme.

## Faz 9 — Çalışmayan düğmeler ve bağlantılar
Hepsi [K]: tıklanınca hiçbir şey yapmıyor. Her biri için karar: **bağla**, **demo olduğunu söyle**
(Toast "demo sitede kullanılamaz") ya da **düğme olmaktan çıkar** (süs ise `span`, `aria-hidden`).
- [x] **F9.1** 🟠 `features/home-extras/DeveloperPreview.jsx:49,52` "Read the Docs" → `/developers`;
  "View GitHub" → depo.
- [x] **F9.2** 🟠 `features/use-cases/index.jsx:296` "PDF + CSV indir" → gerçek CSV/yazdırma ya da kaldır.
- [x] **F9.3** 🟡 `features/dashboard/index.jsx:283,284,498` "Apply suggestion / Uygula".
- [x] **F9.4** 🟡 `features/hero/index.jsx:276`, `features/how-it-works/index.jsx:179` "✓ Apply" (maket içi).
- [ ] **F9.5** 🟡 [K] Footer LinkedIn ve X düğmeleri sitelerin ana sayfasına gidiyor
  (`Footer.jsx:56,60`): şirket adresi gelince bağla, yoksa kaldır.
- [x] **F9.6** ⚪ Styleguide ve Tooltip eşleşmeleri bilinçli örnek — doğrula, dokunma.
- [x] **F9.7** Tüm iç bağlantıları gezen otomatik test (derlenen HTML üzerinde kırık `href`).
- [ ] **F9.8** ⚪ Kültür fotoğrafları (`public/assets/culture/`, 4 dosya) — sen eklersin.

## Faz 10 — Dil bütünlüğü
- [x] **F10.1** 🟡 [K] `home-extras` içinde yalnız İngilizce bölümler (`DeveloperPreview`,
  `TechMarquee.jsx:18`; `DashboardPreview`, `FeatureBento` taranacak) → `core/i18n/ns/`.
- [x] **F10.2** 🟡 [K] Dashboard, hero, how-it-works maketlerindeki sabit metinler ("LIVE", "AI tip",
  "Apply suggestion", "Bisikletle git") iki dile alınır.
- [ ] **F10.3** _(beklemede: sözlük giriş paketinde, 47,8/48 kB; metinleri oraya taşımak sınırı aşar)_ ⚪ [K] Satır içi `isTr ? …` üçlüleri (dashboard 32, contact 21, use-cases 15, press 9,
  about 7 …) sözlüğe taşınır; dosya dosya, görünüm değişmeden.
  Not: bu satırlar zaten iki dilli; sözlüğe taşımak giriş paketini (46.6/48 kB) aşırır. Saf düzenleme olduğu için açık bırakıldı.
- [x] **F10.4** 🟡 Sabit metni yakalayan test: her rota EN'de Türkçe, TR'de İngilizce cümle içermesin
  (özel adlar izin listesinde).
- [x] **F10.5** ⚪ Tarih/sayı/para biçimi `Intl` ile dile göre.

## Faz 11 — Erişilebilirlik ve hareket
- [x] **F11.1** 🟡 [K] "Azaltılmış hareket" CSS'te var ama JS/SVG hareketleri yok sayıyor:
  `HeroVariants` tuvali, `hero` ve `tech-ecosystem` SMIL `<animate>`, `CustomCursor`, `MouseTrail`,
  `TiltCard` → `useReducedMotion()`.
- [x] **F11.2** 🟡 [K] Render sırasında `Math.random()` (`hero/index.jsx:240`,
  `tech-ecosystem/index.jsx:133,135`): sunucu ve istemci farklı değer üretir → sabit dizi/indeks tabanlı.
- [x] **F11.3** ⚪ [?] Kontrast: açık temada `text-slate-500` küçük metinler; koyu temada dashboard.
- [x] **F11.4** ⚪ [?] Klavye turu: mega menü, komut paleti, modal, onboarding, sekmeler.
- [ ] **F11.5** ⚪ [?] NVDA ile bir kez elle dinle (rota duyurusu, form hataları).
- [x] **F11.6** ⚪ [?] 320 px genişlik ve %200 yakınlaştırmada taşma taraması.
  Not: ekran okuyucuyla elle deneme yapılmadı; bu adım sende.

## Faz 12 — İngilizce için gerçek sayfalar ve SEO
- [x] **F12.1** 🟡 [D] `?lang=en` adresinde sunulan HTML Türkçe (`<html lang="tr">`): hreflang "en" alternatifi
  JavaScript çalıştırmayan tarayıcıya Türkçe görünür. `/en/...` rotalarını önceden üret.
- [x] **F12.2** Router, `AppProvider` (dil adresten), `prerender.mjs`, sitemap, hreflang, dil düğmesi,
  `?lang=en` → `/en/` yönlendirmesi.
- [x] **F12.3** 🟡 [D] Bilinmeyen adresler **200** dönüyor (soft 404: `/boyle-bir-sayfa-yok`, `/blog/yok`) →
  gerçek `404.html` + Vercel rewrite'ı yalnız bilinen istemci rotalarına (`/admin`, DB'den gelen
  `/blog/:slug`).
- [x] **F12.4** ⚪ [D] Olmayan dosya istekleri de (ör. eksik görsel) 200 HTML dönüyor — F12.3 ile çözülür.
- [x] **F12.5** ⚪ [?] `feed.xml` İngilizce sürümü; DB yazıları feed ve sitemap'te mi.
- [x] **F12.6** ⚪ Zengin sonuç testi (JSON-LD), başlık/açıklama uzunlukları. _Otomatik: `e2e/seo.spec.js`. Google'ın zengin sonuç aracı henüz denenmedi._
- **Not:** büyük iş; kendi planı yazılsın (router ve hydration riski).

## Faz 13 — Performans
- [x] **F13.1** ⚪ Önce ölç: Lighthouse (mobil) `/`, `/services`, `/impact`; sonuçları buraya yaz.
- [x] **F13.2** ⚪ [D] `three` parçası ~704 KB ham: yalnız görünür olunca yükle; mobil/veri tasarrufunda
  statik görsel seçeneği.
- [x] **F13.3** ⚪ Ekip/kültür görselleri: WebP/AVIF, `width/height`, `loading="lazy"`.
- [x] **F13.4** ⚪ Ana sayfadaki sürekli animasyonları görünmezken durdur (IntersectionObserver).
- [x] **F13.5** ⚪ `public/fonts` için uzun önbellek başlığı.

Ölçüm (Pixel 5 taklidi, 4x yavaş işlemci, yavaş ağ, rotanın kendi HTML'i gzip ile; Lighthouse değil):

| Sayfa | En büyük öğe (LCP) önce → sonra | İndirilen (ham) önce → sonra |
|---|---|---|
| `/` | 2,2 → 2,1 sn | 1745 → 1746 KB |
| `/services` | 7,3 → 2,5 sn | 1029 → 1030 KB |
| `/impact` | 3,6 → 1,8 sn | 1658 → 1659 KB |
| `/about` | 4,6 → 1,8 sn | 2123 → 908 KB |

`/services` sayfasının altında işlemci meşguliyeti yaklaşık %23 → %0. Ana sayfadaki küre ilk ekranda
olduğu için 3D kütüphanesi orada hâlâ hemen iniyor.

## Faz 14 — Kod sağlığı, test ve CI
- [x] **F14.1** ⚪ [K] `src/shared/3d/EcoGlobe.backup.jsx` (253 satır) hiçbir yerden kullanılmıyor → sil.
- [x] **F14.2** ⚪ [D] CI aynı işi iki kez koşuyor (push `**` + PR) ve `npm test` + `test:coverage` testleri
  iki kez çalıştırıyor.
- [x] **F14.3** ⚪ [D] Arama paleti e2e testi bir kez rastgele düştü → nedenini bul, bekleme düzelt.
- [x] **F14.4** ⚪ [K] Görsel testler (`@visual`) CI'da çalışmıyor → Linux referanslarıyla ayrı iş.
- [x] **F14.5** ⚪ Vitest "esbuild and oxc options" uyarısı; `vite.config.js` ayarını güncelle
  (JSX otomatik çalışma zamanı korunmalı).
- [x] **F14.6** ⚪ [D] 25 lint uyarısı: bilinçli olanları belgeli bırak, kalanını temizle.
- [x] **F14.7** ⚪ Kapsam dışı bırakılan `dashboard`, `hero`, `impact-map`, `3d` için duman testleri.
- [x] **F14.8** ⚪ `api/*` içindeki tekrarlanan `ipOf` → `forms.js`'teki dışa aktarımı kullan.
- [x] **F14.9** ⚪ `dbError`/yan etki kodu yazı ve ilan handler'larında kopya → ortak yardımcı.

  Not: F14.3 arama testi daha önce düzeltilmişti; F14.9'daki ortak yardımcılar Faz 5'te `publishing.js`'e
  taşınmıştı. Kalan lint uyarıları bilinçli olanlar (birlikte tutulan sabit/kancalar, küre kurulum etkisi).
  F14.4: görsel testler Linux yerine Windows çalıştırıcısında koşuyor, çünkü referans görseller orada alındı.
- [ ] **F14.10** ⚪ [?] `.github/workflows/ci.yml` (WordPress teması, elle) hâlâ gerekli mi? `ecozyon.tech`
  WordPress.com'da olduğu için F1 kararına bağlı.
- [ ] **F14.11** ⚪ Hata izleme (istemci + fonksiyon); kişisel veri göndermeden — sağlayıcı kararı sende.

## Faz 15 — Canlı kurulum (değerleri sen girersin)
- [ ] **F15.1** Neon veritabanı → `DATABASE_URL`.
- [ ] **F15.2** `ADMIN_EMAIL`, `ADMIN_PASSWORD` (≥12), `SESSION_SECRET` (≥32), `ADMIN_TOTP_SECRET`
  (`node scripts/totp-setup.mjs`).
- [ ] **F15.3** Resend: doğrulanmış alan adı → `RESEND_API_KEY`, `CONTACT_FROM`, `CONTACT_TO`.
- [ ] **F15.4** Birlikte dene: admin girişi + 2FA, yazı yayınla, form gönder, bülten onay/çıkış (kendi
  adresinle), eski çerezin reddi, `npm run seed:posts`.
- [ ] **F15.5** `DEPLOY_HOOK_URL` · (isteğe bağlı) `DATA_RETENTION_DAYS`, LinkedIn değişkenleri.
- [ ] **F15.6** Vercel Firewall: `/api/*` hız sınırı.
- [ ] **F15.7** Veritabanı yedeği/geri dönüş adımı not edilir.

## Faz 16 — Yeniden tarama ve yeni özellik fikirleri
- [x] **F16.1** Satır satır okunmayan arayüz dosyalarını incele (WorldGlobe, dashboard, about,
  tech-ecosystem, impact-map, Navbar, CommandPalette, Assessment, ROI, Careers, data dosyaları); bulguları
  buraya ekle.
  (31.12.2026: arayüz dosyaları okundu, bulgular aşağıda. Veri dosyaları (yazılar, vakalar, ilanlar)
  satır satır okunmadı; tutarlılık denetiminden geçti.)
- [x] **F16.2** Tüm rotalar × TR/EN × açık/koyu × mobil tarayıcı taraması.
  (31.12.2026: 58 adres × 8 birleşim. 404, taşma, `h1`, kırık görsel ve konsol hatası yok.)
- [x] **F16.3** Demo verilerindeki iddiaları gözden geçir (metrikler, "uptime %99,98", "+24%"): örnek olduğu
  her yerde anlaşılsın.
- [ ] **F16.4** Fikirler (her biri ayrı planla): admin'de görsel yükleme · yazı önizleme bağlantısı ·
  başvuruda CV yükleme (özel depolama, virüs/tür denetimi) · mesajlarda arama ve etiket · passkey ile
  giriş · blog yazısında ilgili yazılar · veri dışa aktarma.

### Faz 16 bulguları (31.12.2026)

**Yüksek**
- [x] **F16.5** 🟠 [D] Testte soru atlanıyor ve takılıyor: aynı soruda iki hızlı tuş/tıklama iki kez
  ilerletiyor; atlanan soru cevapsız kalınca son soruda hiçbir şey olmuyor. `pages/Assessment`.
- [x] **F16.6** 🟠 [D] A-D kısayolları `Ctrl+A` ile ve ⌘K paletine yazı yazarken de cevap veriyor.
- [x] **F16.7** 🟠 [D] Arama Türkçe büyük `İ` ile eşleşmiyor: "istanbul" `/impact` aramasında 0 sonuç,
  `/careers`'da 0 ilan. Aynı `toLowerCase` kalıbı yardım, sözlük, blog, vaka ve komut filtresinde de var
  → `core/lib/search.js` içindeki `fold` kullanılsın.
- [x] **F16.8** 🟠 [D] Mobil menü: odak içeri girmiyor, Tab arkadaki sayfaya gidiyor, sayfa kayıyor,
  `dialog` rolü yok.
- [x] **F16.9** 🟠 [D] ⌘K paleti: ok tuşlarıyla inince seçili satır görünür alandan çıkıyor.
- [x] **F16.10** 🟠 [K] Küre `touch-action: none` veriyor: telefonda parmak kürenin üstündeyken sayfa
  kaydırılamıyor (özellikle `/services` içindeki küçük küre).

**Orta**
- [x] **F16.11** 🟡 [D] Küre: gizlenen şehirler (katman kapalı, partner filtresi, yıl) ve kürenin arka
  yüzündekiler fareyle hâlâ seçilebiliyor; `Raycaster` görünürlüğe ve iç küreye bakmıyor.
- [x] **F16.12** 🟡 [K] Azaltılmış harekette şehir seçimi halkası hiç silinmiyor, her seçimde birikiyor.
- [x] **F16.13** 🟡 [K] Yıl kaydırıcısı veri akışı yaylarını süzmüyor.
- [x] **F16.14** 🟡 [D] Panel maketinde "Karbon bütçesi", "Takım", "ESG raporu" düğmeleri boş; "Yenile"
  "son güncel" süresini artırıyor.
- [x] **F16.15** 🟡 [D] Panel maketi: durumlar TR'de İngilizce (`online`/`idle`/`low`), koyu temada küre
  açık tema, küre altyazısı "43 şehir" (veride 59).
- [x] **F16.16** 🟡 [D] Etki haritasında "Renewable mix", "Solar/Wind/Grid", "PARTNER" çevrilmemiş.
- [x] **F16.17** 🟡 [K] Panel açıklaması "canlı veri ile çalışıyor" diyor; veri örnek. Üstteki "örnektir"
  şeridiyle çelişiyor (`i18n/ns/dash.js`).
- [x] **F16.18** 🟡 [D] Hesaplayıcıdan "iletişime geç" değerleri taşıyor ama form bunları yok sayıyor.
- [x] **F16.19** 🟡 [D] İletişim formu boş gönderilince yalnız sallanıyor: hata metni yok, alan işaretlenmiyor.
- [x] **F16.20** 🟡 [D] Ekip kartı penceresinin adı ve kapatma düğmesinin etiketi yok (axe).
- [x] **F16.21** 🟡 [D] Kontrast: blog "İlgili yazılar" başlığı (koyu), palet ve `/search` sonuç türü
  etiketi, palette 10 öğe, `/sitemap` sayaç rozeti.

**Düşük**
- [x] **F16.22** ⚪ [D] `/developers` kod blokları klavyeyle kaydırılamıyor.
- [x] **F16.23** ⚪ [D] `/services` başlık sırası atlıyor; üstteki "örnektir" şeridi bir landmark içinde değil.

- [x] **F16.24** ⚪ [D] Metrik kartı "5 ülkede aktif" diyordu; haritada partnerli ülke 7. (Veri dosyaları
  otomatik denetlendi: eksik çeviri, yinelenen kimlik, gelecek tarih, bilinmeyen şehir yok.)

Not: F16.4'teki "blog yazısında ilgili yazılar" zaten var.

## Doğrulama (her faz)
1. Kapıların tümü yeşil. 2. Derlenen site üretim başlıklarıyla tarayıcıda gezilir (konsol, CSP, TR/EN,
mobil). 3. PR kontrolleri yeşil. 4. Birleşince canlıda ilgili madde tekrar denenir ve kutu işaretlenir.
