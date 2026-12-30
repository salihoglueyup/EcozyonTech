// @vitest-environment node
// What the service worker keeps, and how a new release reaches open pages.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync, mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stampServiceWorker } from '../../scripts/stamp-sw.mjs';
import { isStale, watchForUpdate } from '../core/lib/appUpdate.js';

const file = (p) => readFileSync(new URL(`../../${p}`, import.meta.url));

function worker({ cached, status = 200 } = {}) {
  const listeners = {};
  const cache = { put: vi.fn(async () => {}), addAll: vi.fn(async () => {}) };
  const caches = { match: vi.fn(async () => cached), open: vi.fn(async () => cache) };
  const res = { ok: status < 400, status, type: 'basic', clone: () => 'copy' };
  const network = vi.fn(async () => res);
  const self = { location: { origin: 'https://site.test' }, addEventListener: (t, fn) => (listeners[t] = fn) };
  new Function('self', 'caches', 'fetch', 'URL', String(file('public/sw.js')))(self, caches, network, URL);
  return {
    network,
    cache,
    async get(path, mode = 'cors') {
      const waits = [];
      let answer;
      listeners.fetch({
        request: { method: 'GET', mode, url: `https://site.test${path}` },
        respondWith: (p) => (answer = p),
        waitUntil: (p) => waits.push(p),
      });
      const out = await answer;
      await Promise.all(waits);
      await new Promise((done) => setTimeout(done));
      return out;
    },
  };
}

describe('service worker caching', () => {
  it('serves a hashed asset from the cache without asking the network', async () => {
    const sw = worker({ cached: 'old' });
    expect(await sw.get('/assets/index-AbC_12-x.js')).toBe('old');
    expect(sw.network).not.toHaveBeenCalled();
  });

  it.each(['/feed.xml', '/logos/react.svg', '/assets/team/eyup.jpg', '/fonts/inter-latin.woff2'])(
    'serves %s from the cache and refreshes it behind',
    async (path) => {
      const sw = worker({ cached: 'old' });
      expect(await sw.get(path)).toBe('old');
      expect(sw.network).toHaveBeenCalled();
      expect(sw.cache.put).toHaveBeenCalled();
    },
  );

  it('does not keep a page that answered with an error', async () => {
    const sw = worker({ status: 500 });
    await sw.get('/about', 'navigate');
    expect(sw.cache.put).not.toHaveBeenCalled();
  });

  it('gets a new cache name whenever the built files change', async () => {
    const version = async (content) => {
      const dist = mkdtempSync(join(tmpdir(), 'sw-'));
      writeFileSync(join(dist, 'sw.js'), String(file('public/sw.js')));
      mkdirSync(join(dist, 'assets'));
      writeFileSync(join(dist, 'assets', 'a.js'), content);
      await stampServiceWorker(dist);
      return readFileSync(join(dist, 'sw.js'), 'utf8').match(/const VERSION = '([^']+)'/)[1];
    };
    const one = await version('1');
    expect(one).not.toBe('__VERSION__');
    expect(await version('1')).toBe(one);
    expect(await version('2')).not.toBe(one);
  });

  it('is not held back by a long HTTP cache on files without a hash', () => {
    const sources = JSON.parse(file('vercel.json')).headers.map((h) => h.source);
    expect(sources).toContain('/assets/:file');
    expect(sources).not.toContain('/assets/(.*)');
  });
});

describe('app icons', () => {
  const manifest = JSON.parse(file('public/manifest.webmanifest'));

  it('are PNGs of the size the manifest says', () => {
    expect(manifest.icons.map((i) => `${i.sizes} ${i.purpose}`).sort()).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
    for (const icon of manifest.icons) {
      const png = file(`public${icon.src}`);
      expect(png.subarray(1, 4).toString()).toBe('PNG');
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
    }
    expect(new Set(manifest.icons.map((i) => i.src)).size).toBe(3);
  });
});

describe('offline page', () => {
  it('speaks both languages', () => {
    const html = String(file('public/offline.html'));
    expect(html).toContain('Çevrimdışısın');
    expect(html).toMatch(/lang="en"[^>]*>\s*You are offline/);
  });
});

describe('update notice', () => {
  const page = (src) => `<script type="module" crossorigin src="${src}"></script>`;
  const doc = (src) => ({ querySelector: () => ({ getAttribute: () => src }) });
  const answer = (src) => async () => ({ ok: true, text: async () => page(src) });

  it('knows whether the open page is older than the site', async () => {
    expect(await isStale(doc('/assets/index-a.js'), answer('/assets/index-b.js'))).toBe(true);
    expect(await isStale(doc('/assets/index-b.js'), answer('/assets/index-b.js'))).toBe(false);
    expect(await isStale(doc('/assets/index-a.js'), async () => Promise.reject(new Error('offline')))).toBe(false);
  });

  it('stays quiet on the first install', () => {
    const sw = { controller: null, addEventListener: vi.fn() };
    watchForUpdate(sw, doc('/a.js'), answer('/b.js'), vi.fn());
    expect(sw.addEventListener).not.toHaveBeenCalled();
  });

  it('tells once a new worker takes over an old page', async () => {
    let change;
    const sw = { controller: {}, addEventListener: (_, fn) => (change = fn) };
    const tell = vi.fn();
    watchForUpdate(sw, doc('/a.js'), answer('/b.js'), tell);
    await change();
    expect(tell).toHaveBeenCalledTimes(1);
  });
});
