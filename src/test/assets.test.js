// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import about from '@/core/i18n/ns/about';

describe('what a visitor downloads', () => {
  it('team photos are small', () => {
    const images = [...JSON.stringify(about).matchAll(/"(\/assets\/team\/[^"]+)"/g)].map((m) => m[1]);
    expect(images.length).toBeGreaterThan(0);
    for (const image of new Set(images)) expect(statSync(`public${image}`).size, image).toBeLessThan(60_000);
  });

  it('fonts are cached for a month, not asked for on every visit', () => {
    const rule = JSON.parse(readFileSync('vercel.json', 'utf8')).headers.find((h) => h.source === '/fonts/:file');
    expect(rule?.headers[0].value).toContain('max-age=2592000');
  });
});
