// What a visitor sees before any script has run, and what they are not made to
// download. Reads the prerendered files, so it needs a build.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const ROUTES = ['about', 'impact', 'blog', 'careers', 'cases', 'changelog', 'developers', 'glossary', 'help', 'legal', 'roi', 'search'];

test('page titles are not waiting for a script to appear', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const hidden = [];
  for (const route of ROUTES) {
    await page.setContent(readFileSync(`dist/${route}/index.html`, 'utf8'));
    if (await page.locator('[data-reveal] h1').count()) hidden.push(route);
  }
  expect(hidden).toEqual([]);
  await context.close();
});

test('a page whose globe is off screen does not fetch the 3D library', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const fetched = [];
  page.on('request', (r) => /three/.test(r.url()) && fetched.push(r.url()));
  await page.goto('/about');
  await page.waitForLoadState('networkidle');
  expect(fetched).toEqual([]);
});

test('every page arrives with exactly one main heading', () => {
  const wrong = [];
  for (const route of ['', 'services/', 'pricing/', 'contact/', 'press/', 'status/', 'integrations/', 'assessment/', ...ROUTES.map((r) => `${r}/`)]) {
    let html;
    try { html = readFileSync(`dist/${route}index.html`, 'utf8'); } catch { continue; }
    const count = (html.match(/<h1[\s>]/g) || []).length;
    if (count !== 1) wrong.push(`/${route}: ${count}`);
  }
  expect(wrong).toEqual([]);
});
