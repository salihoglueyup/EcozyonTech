import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { test, expect } from './fixtures';

// Every internal link in the built pages must lead to a file the build wrote.
// Unknown addresses are answered with 200 by the SPA fallback, so a browser
// visit would not notice.
const dist = resolve(process.cwd(), 'dist');

const pages = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name === 'index.html' ? [path] : [];
  });

const exists = (href) => {
  const path = decodeURIComponent(href.split(/[?#]/)[0]);
  const file = join(dist, path);
  return path === '/' || existsSync(join(file, 'index.html')) || (existsSync(file) && statSync(file).isFile());
};

// The culture photos have not been added yet (roadmap F9.8); the gallery hides
// itself while they are missing. Remove this with the photos.
const AWAITED = /^\/assets\/culture\//;

test('no built page links to a missing page or file', () => {
  const broken = new Set();
  let checked = 0;
  for (const page of pages(dist)) {
    const html = readFileSync(page, 'utf8');
    for (const [, href] of html.matchAll(/<(?:a|link|img|script)\b[^>]*?\s(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
      checked += 1;
      if (!exists(href) && !AWAITED.test(href)) broken.add(`${href} (in ${relative(dist, page).replace(/\\/g, '/')})`);
    }
  }
  expect(checked).toBeGreaterThan(1000);
  expect([...broken]).toEqual([]);
});
