// Post-build static prerender: render every route to real HTML, inject
// per-route <head>, and emit sitemap.xml + robots.txt.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { stampServiceWorker } from './stamp-sw.mjs';
import { ROUTES, SITE, routeByKey, pageTitle } from '../src/core/config/site.js';
import { POSTS, postTags, tagSlug } from '../src/core/data/posts.js';
import { listPublished, listDraftSlugs, dedupBySlug } from '../api/_lib/db/posts.db.js';
import { CASES } from '../src/core/data/cases.js';
import { HELP } from '../src/core/data/help.js';
import { TIERS, PRICING_FAQ } from '../src/core/data/pricing.js';
import { buildFeed } from '../src/core/lib/feed.js';
import { toLang } from '../src/core/lib/langPath.js';
import { ogCardSvg } from '../src/core/lib/og.js';
import { GLOSSARY, glossaryByIds } from '../src/core/data/glossary.js';
import { blogPosting, article, website, faqPage, product, breadcrumbList, collectionPage, definedTermSet, ldScript } from '../src/core/lib/jsonld.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const distDir = join(root, 'dist');

const { render } = await import(
  pathToFileURL(join(root, 'dist-server', 'entry-server.js')).href
);
const template = await readFile(join(distDir, 'index.html'), 'utf8');

// Blog posts to prerender = DB-published posts merged with the static POSTS
// (DB wins on slug clash, newest-first). DB-OPTIONAL: with no DATABASE_URL,
// listPublished() returns [] so BLOG_POSTS === POSTS and the output is byte-for-
// byte what it was before the CMS existed — the build never requires a database.
// A static post that the CMS holds as a draft was taken back: it is not built.
const HIDDEN = new Set(await listDraftSlugs().catch(() => []));
const BLOG_POSTS = dedupBySlug(await listPublished().catch(() => []), POSTS).filter((p) => !HIDDEN.has(p.slug));

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const today = new Date().toISOString().slice(0, 10);
const OG_FOOTER = 'React 19 · Vite 8 · Three.js';

// Rasterize the branded OG SVGs to real PNGs — most social crawlers (X,
// Facebook, LinkedIn, iMessage) don't render SVG og:image. We bundle the exact
// brand fonts (TTF) so text renders identically on every build machine.
const FONT_FILES = [
  join(root, 'node_modules/@expo-google-fonts/space-grotesk/700Bold/SpaceGrotesk_700Bold.ttf'),
  join(root, 'node_modules/@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
  join(root, 'node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
];
const svgToPng = (svg) =>
  new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: 'Space Grotesk' },
  })
    .render()
    .asPng();

// Branded OG cards via the shared (unit-tested) builder.
const LANGS = ['tr', 'en'];
const CASE_LABEL = { tr: 'Örnek vaka', en: 'Case study' };
const absolute = (path, lang) => SITE.url + toLang(path, lang);
const ogDir = (lang) => (lang === 'en' ? 'og/en' : 'og');

const postOgSvg = (post, lang) =>
  ogCardSvg({
    eyebrow: 'Ecozyon Tech · Blog',
    title: post.title[lang],
    subtitle: post.excerpt[lang],
    footerLeft: `${SITE.domain.toUpperCase()}/BLOG`,
    footerRight: post.date || today,
    variant: 'post',
  });

// Index pages echo their detail-card motif so the section reads consistently.
const ROUTE_VARIANT = { blog: 'post', cases: 'case' };
const routeOgSvg = (route) =>
  ogCardSvg({
    eyebrow: 'Ecozyon Tech',
    title: route.navTitle,
    subtitle: route.desc,
    footerLeft: SITE.domain.toUpperCase(),
    footerRight: OG_FOOTER,
    variant: ROUTE_VARIANT[route.key] || 'default',
  });

const caseOgSvg = (cs, lang) =>
  ogCardSvg({
    eyebrow: `Ecozyon Tech · ${CASE_LABEL[lang]} · ${cs.city}`,
    title: cs.client[lang],
    subtitle: cs.summary[lang],
    footerLeft: `${SITE.domain.toUpperCase()}/CASES`,
    footerRight: String(cs.year),
    variant: 'case',
  });

// The list of concrete pages to prerender in one language. `path` is the bare
// (Turkish) address; the English page lives at the same path under /en.
function routesFor(lang) {
  const routes = ROUTES.filter((r) => r.path !== '*' && !r.path.includes(':')).map((r) => ({
    path: r.path,
    key: r.key,
    title: r.title[lang],
    navTitle: r.nav[lang],
    desc: r.description?.[lang] || SITE.description,
    lastmod: today,
  }));
  for (const p of BLOG_POSTS) {
    routes.push({
      path: `/blog/${p.slug}`,
      title: pageTitle(p.title[lang]),
      desc: p.excerpt[lang],
      lastmod: p.date || today,
      post: p, // carry the post so we can emit BlogPosting JSON-LD
    });
  }
  for (const tg of postTags(BLOG_POSTS)) {
    routes.push({
      path: `/blog/tag/${tagSlug(tg.id)}`,
      title: `${tg.label[lang]} — Blog — Ecozyon Tech`,
      desc: lang === 'tr' ? `${tg.label.tr} etiketli yazılar — Ecozyon Tech` : `Posts tagged ${tg.label.en} — Ecozyon Tech`,
      lastmod: today,
      tag: tg, // carry the tag so we can emit a BreadcrumbList
    });
  }
  for (const cs of CASES) {
    routes.push({
      path: `/cases/${cs.slug}`,
      title: `${cs.client[lang]} (${CASE_LABEL[lang]}) — Ecozyon Tech`,
      desc: `${CASE_LABEL[lang]}: ${cs.summary[lang]}`,
      lastmod: today,
      caseStudy: cs, // carry the case so we can emit Article JSON-LD + OG card
    });
  }
  return routes;
}

// Nav label for a parent section (used in breadcrumb trails).
const crumb = (key, lang) => ({ name: routeByKey(key)?.nav[lang] || key, path: toLang(routeByKey(key)?.path || '/', lang) });

// One Offer per pricing tier; Free/Enterprise (no numeric amount) → price 0.
const pricingOffers = (lang) => TIERS.map((tier) => ({
  name: tier.name[lang],
  price: tier.amounts?.USD ?? 0,
  currency: 'USD',
}));

// schema.org JSON-LD node(s) appropriate for a route, built from the shared
// (unit-tested) builders. Every non-home page gets a BreadcrumbList; content
// types add their own (BlogPosting/Article), and pricing/help add commerce/FAQ.
function structuredData(route, url, lang) {
  const nodes = [];
  const home = crumb('home', lang);
  const image = (name) => `${SITE.url}/${ogDir(lang)}/${name}.png`;
  const caseName = (c) => `${c.client[lang]} (${CASE_LABEL[lang]})`;
  if (route.key === 'home') {
    const node = website(SITE, lang);
    if (lang === 'en') {
      node.url = absolute('/', lang);
      node.potentialAction.target.urlTemplate = `${absolute('/search', lang)}?q={search_term_string}`;
    }
    nodes.push(node);
  } else if (route.post) {
    const p = route.post;
    const node = blogPosting({ post: p, url, site: SITE, image: image(p.slug), lang, terms: glossaryByIds(p.terms || []) });
    for (const term of node.mentions || []) term['@id'] = term['@id'].replace(`${SITE.url}/glossary`, absolute('/glossary', lang));
    nodes.push(node);
    nodes.push(breadcrumbList([home, crumb('blog', lang), { name: p.title[lang] }], SITE));
  } else if (route.caseStudy) {
    const c = route.caseStudy;
    nodes.push(article({ headline: caseName(c), description: `${CASE_LABEL[lang]}: ${c.summary[lang]}`, url, site: SITE, image: image(`case-${c.slug}`), lang }));
    nodes.push(breadcrumbList([home, crumb('cases', lang), { name: caseName(c) }], SITE));
  } else if (route.tag) {
    nodes.push(breadcrumbList([home, crumb('blog', lang), { name: route.tag.label[lang] }], SITE));
  } else if (route.key) {
    const page = { name: route.navTitle, description: route.desc, url };
    if (route.key === 'pricing') {
      nodes.push(product({ ...page, name: `${SITE.name} — ${route.navTitle}`, site: SITE, offers: pricingOffers(lang), currency: 'USD', lang }));
      nodes.push(faqPage(PRICING_FAQ, lang));
    } else if (route.key === 'help') {
      nodes.push(faqPage(HELP, lang));
    } else if (route.key === 'glossary') {
      nodes.push(definedTermSet({ ...page, terms: GLOSSARY, site: SITE, lang }));
    } else if (route.key === 'blog') {
      nodes.push(collectionPage({ ...page, items: BLOG_POSTS.map((p) => ({ name: p.title[lang], path: toLang(`/blog/${p.slug}`, lang) })), site: SITE, lang }));
    } else if (route.key === 'cases') {
      nodes.push(collectionPage({ ...page, items: CASES.map((c) => ({ name: caseName(c), path: toLang(`/cases/${c.slug}`, lang) })), site: SITE, lang }));
    }
    nodes.push(breadcrumbList([home, { name: route.navTitle }], SITE));
  }
  return nodes;
}

// Each page exists twice, so each names both addresses; Turkish is the default.
const alternates = (path) => [
  ['tr', absolute(path, 'tr')],
  ['en', absolute(path, 'en')],
  ['x-default', absolute(path, 'tr')],
];

function headFor(route, lang) {
  const url = absolute(route.path, lang);
  // Every route gets its own branded OG card: posts by slug, cases by slug,
  // pages by key.
  const ogName = route.post
    ? route.post.slug
    : route.caseStudy
      ? `case-${route.caseStudy.slug}`
      : route.key
        ? `route-${route.key}`
        : null;
  const ogImage = ogName && `${SITE.url}/${ogDir(lang)}/${ogName}.png`;
  const tags = [
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:title" content="${esc(route.title)}" />`,
    `<meta property="og:description" content="${esc(route.desc)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(route.title)}" />`,
    `<meta name="twitter:description" content="${esc(route.desc)}" />`,
  ];
  if (ogImage) {
    // Override the brand defaults from index.html so social previews show the
    // post's own card. Browsers/crawlers honor the last seen meta tag.
    tags.push(
      `<meta property="og:image" content="${esc(ogImage)}" />`,
      `<meta name="twitter:image" content="${esc(ogImage)}" />`,
    );
  }
  tags.push(...alternates(route.path).map(([hreflang, href]) => `<link rel="alternate" hreflang="${hreflang}" href="${esc(href)}" />`));
  const ld = structuredData(route, url, lang);
  if (ld.length) tags.push(ldScript(ld));
  return tags.join('\n    ');
}

// Emit branded OG SVGs to dist/og/ before HTML generation so the injected
// og:image / canonical references point at live files. Posts by slug, pages
// by route-<key>.
await mkdir(join(distDir, 'og', 'en'), { recursive: true });
let ogCount = 0;
const writeOg = async (lang, name, svg) => {
  await writeFile(join(distDir, ogDir(lang), `${name}.png`), svgToPng(svg));
  ogCount++;
};
for (const lang of LANGS) {
  for (const p of BLOG_POSTS) await writeOg(lang, p.slug, postOgSvg(p, lang));
  for (const cs of CASES) await writeOg(lang, `case-${cs.slug}`, caseOgSvg(cs, lang));
  for (const route of routesFor(lang)) {
    if (route.post || route.caseStudy || !route.key) continue;
    await writeOg(lang, `route-${route.key}`, routeOgSvg(route));
  }
}
// Default brand card referenced by index.html (og:image fallback).
await writeFile(
  join(distDir, 'og.png'),
  svgToPng(
    ogCardSvg({
      eyebrow: 'Ecozyon Tech',
      title: 'AI ile sürdürülebilirlik',
      subtitle: SITE.description,
      footerLeft: SITE.domain.toUpperCase(),
      footerRight: OG_FOOTER,
    }),
  ),
);
ogCount++;

// Unknown URLs and client-only routes (/admin) get this empty shell: serving
// them the prerendered home page would flash it and break hydration.
await writeFile(join(distDir, 'spa.html'), template.replace('<!--ssr-head-->', '').replace('<!--ssr-outlet-->', ''));

// The host answers unknown addresses with this page and status 404. It is marked
// so the client draws it afresh: the address will differ from the one built here.
const notFound = template
  .replace(/<title>[\s\S]*?<\/title>/, '<title>Sayfa bulunamadı — Ecozyon Tech</title>')
  .replace('<!--ssr-head-->', '<meta name="robots" content="noindex" />')
  .replace('<div id="root"><!--ssr-outlet--></div>', `<div id="root" data-static="404">${await render('/404')}</div>`);
await writeFile(join(distDir, '404.html'), notFound);

let count = 0;
for (const lang of LANGS) {
  const base = lang === 'en'
    ? template.replace('<html lang="tr">', '<html lang="en">').replace('href="/feed.xml"', 'href="/en/feed.xml"')
    : template;
  for (const route of routesFor(lang)) {
    const address = toLang(route.path, lang);
    const appHtml = await render(address);
    const html = base
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(route.title)}</title>`)
      .replace(
        /<meta\s+name="description"[\s\S]*?\/>/,
        `<meta name="description" content="${esc(route.desc)}" />`,
      )
      .replace('<!--ssr-head-->', headFor(route, lang))
      .replace('<!--ssr-outlet-->', appHtml);

    const outPath =
      address === '/'
        ? join(distDir, 'index.html')
        : join(distDir, address, 'index.html');
    await mkdir(dirname(outPath), { recursive: true });
    await writeFile(outPath, html);
    count++;
  }
}

// sitemap.xml — <lastmod> from the post/build date + the same alternates as the
// per-page <head>.
const urls = LANGS.flatMap((lang) =>
  routesFor(lang).map((r) => {
    const alts = alternates(r.path)
      .map(([hreflang, href]) => `    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${esc(href)}"/>`)
      .join('\n');
    return `  <url>\n    <loc>${esc(absolute(r.path, lang))}</loc>\n    <lastmod>${r.lastmod}</lastmod>\n${alts}\n  </url>`;
  }),
).join('\n');
await writeFile(
  join(distDir, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`,
);

// robots.txt
await writeFile(
  join(distDir, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${SITE.url}/sitemap.xml\n`,
);

// feed.xml — RSS 2.0 of every blog post (newest-first, as authored).
for (const lang of LANGS) {
  await writeFile(join(distDir, toLang('/feed.xml', lang)), buildFeed({ posts: BLOG_POSTS, site: SITE, lang }));
}

// Last: the cache name covers every file written above.
await stampServiceWorker(distDir);

console.log(`✓ prerendered ${count} routes + ${ogCount} OG cards + sitemap.xml + robots.txt + feed.xml`);
