// The preview server answers like the deployment: a file, then a vercel.json
// rewrite, then the 404 page.
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { resolveStatic } from '../../scripts/static-routes.mjs';

const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8'));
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

  it('answers anything else with a real 404', () => {
    for (const path of ['/nope', '/cases/nope', '/logos/missing.png', '/admin/x', '/en/nope']) {
      expect(ask(path), path).toEqual({ file: '/404.html', status: 404 });
    }
  });
});
