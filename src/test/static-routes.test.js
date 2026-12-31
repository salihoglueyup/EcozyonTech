// The preview server answers like the deployment: a file, then a vercel.json
// rewrite, then the 404 page.
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { resolveStatic } from '../../scripts/static-routes.mjs';

const { rewrites, redirects } = JSON.parse(readFileSync('vercel.json', 'utf8'));
const files = new Set(['/index.html', '/about/index.html', '/spa.html', '/404.html', '/assets/a.js']);
const ask = (path) => resolveStatic(path, { exists: (f) => files.has(f), rewrites });

describe('static route resolution', () => {
  it('serves files and prerendered pages', () => {
    expect(ask('/')).toEqual({ file: '/index.html', status: 200 });
    expect(ask('/about')).toEqual({ file: '/about/index.html', status: 200 });
    expect(ask('/about/')).toEqual({ file: '/about/index.html', status: 200 });
    expect(ask('/assets/a.js')).toEqual({ file: '/assets/a.js', status: 200 });
  });

  it('gives the empty shell only to client-rendered routes', () => {
    for (const path of ['/admin', '/blog/new-post', '/blog/tag/ai', '/en/blog/new-post', '/en/blog/tag/ai']) {
      expect(ask(path), path).toEqual({ file: '/spa.html', status: 200 });
    }
  });

  it('sends the old ?lang=en addresses to /en', () => {
    const old = (path, query = 'lang=en') =>
      resolveStatic(path, { exists: (f) => files.has(f), rewrites, redirects, query: new URLSearchParams(query) });
    expect(old('/')).toEqual({ location: '/en', status: 308 });
    expect(old('/blog/a-post')).toEqual({ location: '/en/blog/a-post', status: 308 });
    expect(old('/energy').location).toBe('/en/energy');
    for (const [path, query] of [['/en', 'lang=en'], ['/en/about', 'lang=en'], ['/api/posts', 'lang=en'], ['/about', 'lang=tr']]) {
      expect(old(path, query).location, path).toBeUndefined();
    }
  });

  it('answers anything else with a real 404', () => {
    for (const path of ['/nope', '/cases/nope', '/logos/missing.png', '/admin/x', '/en/nope']) {
      expect(ask(path), path).toEqual({ file: '/404.html', status: 404 });
    }
  });
});
