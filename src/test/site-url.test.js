import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { SITE } from '@/core/config/site';
import { API_INTRO, ENDPOINTS } from '@/core/data/apiDocs';

const read = (file) => readFileSync(resolve(process.cwd(), file), 'utf8');

describe('public site address', () => {
  // ecozyon.tech does not serve this site yet: canonical links, previews and the
  // sitemap must point at the deployment that does.
  it('is the address that serves the site', () => {
    expect(SITE.url).toBe('https://ecozyon-tech.vercel.app');
    expect(SITE.domain).toBe(new URL(SITE.url).host);
  });

  it('is not written out by hand in the head, the API docs or the OG cards', () => {
    for (const file of ['index.html', 'src/core/data/apiDocs.js', 'scripts/prerender.mjs', 'src/core/lib/og.js']) {
      expect(read(file).toLowerCase(), file).not.toMatch(/https:\/\/ecozyon\.tech|'ecozyon\.tech/);
    }
    expect(read('index.html')).toContain('content="%SITE_URL%/og.png"');
    expect(API_INTRO.baseUrl).toBe(SITE.url);
    expect(ENDPOINTS.every((e) => e.curl.includes(SITE.url))).toBe(true);
  });
});
