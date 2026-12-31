// What a reader can see and bear: contrast in both themes, no motion when the
// system asks for none, and nothing wider than a narrow phone.
import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const ROUTES = ['/', '/services', '/impact', '/about', '/contact', '/pricing', '/blog', '/careers', '/press', '/developers', '/help', '/glossary', '/assessment', '/roi', '/legal', '/status', '/integrations', '/cases', '/changelog', '/accessibility', '/sitemap', '/search?q=karbon', '/blog/reality-lies-within-data'];

// Measure the settled page, not a fade on its way in.
const SETTLED = '*{transition:none!important}[data-reveal],[data-reveal] *{animation:none!important}[data-reveal]{opacity:1!important;transform:none!important}';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

async function prefs(page, theme) {
  await page.addInitScript((t) => {
    localStorage.setItem('ecozyon.prefs', JSON.stringify({ lang: 'tr', theme: t }));
    localStorage.setItem('ecozyon.tour', 'done');
    localStorage.setItem('ecozyon.cookies.ack', '1');
  }, theme);
}

async function visit(page, route) {
  // A page that crashed has nothing to fail on, so a crash is a failure too.
  const crashes = [];
  page.on('console', (m) => m.type() === 'error' && /ErrorBoundary|ReferenceError|TypeError/.test(m.text()) && crashes.push(m.text()));
  page.on('pageerror', (e) => crashes.push(e.message));
  await page.goto(route);
  await page.waitForLoadState('networkidle');
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 900);
  await page.waitForTimeout(300);
  expect(crashes, route).toEqual([]);
}

for (const theme of ['light', 'dark']) {
  test(`text is readable in the ${theme} theme`, async ({ page }) => {
    test.setTimeout(180_000);
    await prefs(page, theme);
    const found = new Set();
    for (const route of ROUTES) {
      await visit(page, route);
      await page.addStyleTag({ content: SETTLED });
      await page.waitForTimeout(200);
      await page.addScriptTag({ path: AXE });
      const low = await page.evaluate(async () =>
        (await window.axe.run(document, { runOnly: ['color-contrast'] })).violations.flatMap((v) =>
          v.nodes.map((n) => `${n.any[0].data.fgColor} on ${n.any[0].data.bgColor} ${n.html.slice(0, 120)}`),
        ),
      );
      for (const line of low) found.add(`${route}: ${line}`);
    }
    expect([...found]).toEqual([]);
  });
}

test('nothing keeps moving when reduced motion is asked for', async ({ page }) => {
  test.setTimeout(90_000);
  await prefs(page, 'light');
  const moving = [];
  for (const route of ['/', '/services', '/impact', '/about']) {
    await visit(page, route);
    const count = await page.evaluate(() => document.querySelectorAll('animate, animateTransform, animateMotion').length);
    if (count) moving.push(`${route}: ${count}`);
  }
  expect(moving).toEqual([]);
});

test('no page is wider than a 320px screen', async ({ page }) => {
  test.setTimeout(90_000);
  await prefs(page, 'light');
  await page.setViewportSize({ width: 320, height: 700 });
  const wide = [];
  for (const route of ROUTES) {
    await visit(page, route);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    if (width > 320) wide.push(`${route}: ${width}`);
  }
  expect(wide).toEqual([]);
});
