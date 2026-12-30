// @vitest-environment node
// The CSP allows no inline scripts, so prerendered markup must not need any:
// React otherwise "outlines" large Suspense content behind a swap script.
import { describe, it, expect } from 'vitest';
import { render } from '@/entry-server';

describe('prerendered HTML', () => {
  it.each(['/', '/impact', '/blog', '/about'])('%s is complete without inline scripts', async (url) => {
    const html = await render(url);
    expect(html).toContain('<h1');
    expect(html).not.toContain('<script');
  }, 20000);
});
