# Ecozyon Tech

> Corporate **portfolio/demo** site — AI + sustainability + wearables.
> Multi-page, prerendered, bilingual (TR/EN), with a serverless backend, an
> optional blog/careers CMS and a 3D globe built from real-world geography.

[![CI](https://github.com/salihoglueyup/EcozyonTech/actions/workflows/quality.yml/badge.svg)](https://github.com/salihoglueyup/EcozyonTech/actions/workflows/quality.yml)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind 3](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white)
![React Router 7](https://img.shields.io/badge/React_Router-7-CA4245?logo=reactrouter&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r184-000000?logo=threedotjs&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)

> Not a real product — built to **showcase engineering quality** end to end:
> static prerender, accessibility, performance, i18n, serverless, testing, CI.

![Home page](docs/screenshots/home.jpg)

![Impact map](docs/screenshots/impact.jpg)

## Highlights

- **Static prerender of every route** (React 19 `prerenderToNodeStream` +
  `StaticRouter`): own HTML, `<title>`, canonical, OG card, JSON-LD and
  hreflang, plus `sitemap.xml`, `robots.txt` and an RSS feed.
- **Strict CSP with no inline scripts**, enforced by a test on the prerender.
- **3D world globe** (Three.js) from **Natural Earth 110m** data, lazy-loaded
  so it never touches the initial bundle.
- **Serverless backend** on Vercel; every endpoint also runs under
  `npm run dev` through a Vite middleware.
- **Optional CMS** (`/admin`): posts, job listings, applications, contacts and
  newsletter, on Neon Postgres. Without secrets the site runs on static data.
- **Bilingual TR/EN** with test-enforced key parity.
- **Feature-Sliced Design.**

## Quality

CI (`.github/workflows/quality.yml`) fails on lint, unit tests, build, coverage
thresholds, bundle budget or the Playwright end-to-end suite.

Lighthouse, mobile, measured on a **local production build** that applies the
`vercel.json` headers (not on the deployed site), December 2026:

| Page       | Accessibility | Best practices | SEO |
| ---------- | ------------- | -------------- | --- |
| `/`        | 100           | 77             | 100 |
| `/impact`  | 100           | 100            | 100 |
| `/contact` | 100           | 100            | 100 |

Home loses best-practices points for third-party cookies set by logos hotlinked
from Wikimedia. Home LCP was about 2.6 s with Slow 4G and 4x CPU throttling.
A Lighthouse performance score was not measured.

Initial JavaScript is about 46 kB gzip for the entry chunk plus 72 kB vendor;
Three.js is a separate lazy chunk.

## Quick start

```bash
git clone https://github.com/salihoglueyup/EcozyonTech.git
cd EcozyonTech
npm install
npm run dev           # Vite dev server (APIs work via dev middleware)
npm run build         # client build + SSR build + static prerender → dist/
npm run preview       # preview build (SPA fallback — see CLAUDE.md caveat)
npm run lint
npm test              # Vitest
npm run test:coverage
npm run bundle:check
npm run e2e           # Playwright, excludes @visual (build first)
npm run e2e:visual    # visual regression, local only (platform-specific)
```

Environment variables are all optional; names are listed in `.env.example`.

## Routes

| Path                         | Contents                                   |
| ---------------------------- | ------------------------------------------ |
| `/`                          | Hero, metrics, decorative globe            |
| `/services`                  | How it works, tech, use cases, dashboard   |
| `/impact`                    | Interactive 3D impact map                  |
| `/roi`, `/assessment`        | Savings calculator, self-assessment        |
| `/blog`, `/blog/:slug`       | Posts and tag pages (`/blog/tag/:tag`)     |
| `/cases`, `/cases/:slug`     | Case studies                               |
| `/glossary`, `/help`         | Glossary, FAQ                              |
| `/developers`, `/changelog`  | API docs, release notes                    |
| `/about`, `/careers`         | Company, open roles with applications      |
| `/press`, `/contact`         | Press kit, contact form                    |
| `/legal`, `/accessibility`   | Privacy and terms, accessibility statement |
| `/search`, `/sitemap`        | Site search, sitemap                       |
| `/admin`                     | CMS (not prerendered or indexed)           |
| `*`                          | Bilingual 404                              |

## Backend

`/api/contact`, `/api/newsletter`, `/api/apply` — validation, honeypot and
per-IP rate limiting. A submission is saved to Postgres (`DATABASE_URL`) and/or
emailed through Resend (`RESEND_API_KEY` + `CONTACT_TO`); if neither works the
endpoint answers 503 `not_saved`. The Vite dev and preview servers set
`FORMS_DEMO=1`, so forms succeed locally without secrets. `/api/posts` and
`/api/jobs` serve published CMS content. `/api/vitals` and `/api/telemetry`
accept cookieless beacons. `/api/admin/*` needs a signed, httpOnly session
cookie. Handlers live in `api/_lib/`.

## Architecture (FSD)

```
api/              serverless entry points; logic in _lib/{handlers,db,auth}
scripts/          prerender.mjs, build-geo.mjs
src/app/          composition root, routes, router, providers/AppProvider
src/pages/        one folder per route
src/layouts/Main  Navbar, Footer, ScrollToTop, ErrorBoundary, skip link
src/features/     self-contained page sections
src/shared/       ui primitives, lazy 3D globes
src/core/         config, i18n, data, hooks, design and motion tokens
src/test/         Vitest setup and cross-cutting tests
e2e/              Playwright specs
docs/             longer-form documentation
```

`npm run build:geo` regenerates the geography files in `src/core/data/`; the
outputs are committed. Engineering notes (prerender caveats, globe internals,
design decisions) are in [`CLAUDE.md`](./CLAUDE.md).

## License

[MIT](./LICENSE) — feel free to study, fork, and learn from.
