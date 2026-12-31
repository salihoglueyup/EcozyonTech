// Every page in the sitemap, as a search engine receives it.
import { test, expect } from './fixtures';

const BRAND = ' — Ecozyon Tech';
const text = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

test('each page has one canonical, matching alternates, valid data and short snippets', async ({ request }) => {
  test.setTimeout(90_000);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(urls.length).toBeGreaterThan(50);

  const problems = [];
  const alternates = {};
  for (const url of urls) {
    const { pathname } = new URL(url);
    const head = (await (await request.get(pathname)).text()).split('</head>')[0];
    const bad = (what) => problems.push(`${pathname}: ${what}`);

    const canonical = [...head.matchAll(/rel="canonical" href="([^"]+)"/g)].map((m) => m[1]);
    if (canonical.length !== 1 || canonical[0] !== url) bad(`canonical ${canonical}`);
    alternates[url] = Object.fromEntries([...head.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]));

    // The brand is left off a headline it would push past what a result shows.
    const title = text(head.match(/<title>([^<]*)<\/title>/)[1]);
    if (title.length > 70 && title.endsWith(BRAND)) bad(`title of ${title.length}`);
    const description = text(head.match(/name="description"\s+content="([^"]*)"/)?.[1] ?? '');
    if (description.length < 30 || description.length > 160) bad(`description of ${description.length}`);

    for (const [, json] of head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try { JSON.parse(json); } catch { bad('broken JSON-LD'); }
    }
  }

  for (const [url, { tr, en, 'x-default': fallback }] of Object.entries(alternates)) {
    if (![tr, en].includes(url) || fallback !== tr) problems.push(`${url}: alternates do not name it`);
    else if (alternates[tr]?.en !== en || alternates[en]?.tr !== tr) problems.push(`${url}: alternates not mutual`);
  }
  expect(problems).toEqual([]);
});
