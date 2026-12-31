// English lives at /en/…: the address decides the language, and switching moves
// to the twin address without reloading the page.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { langOf, toLang } from '@/core/lib/langPath';
import { findLoader } from '@/app/routePrefetch';
import { buildFeed } from '@/core/lib/feed';
import App from '@/app/App';

vi.mock('@/shared/3d/LazyGlobes', () => ({ EcoGlobe: () => null, WorldGlobe: () => null }));

const open = (url) => {
  window.history.replaceState(null, '', url);
  return render(<App />);
};

afterEach(() => window.history.replaceState(null, '', '/'));

describe('language paths', () => {
  it('reads and moves the /en prefix', () => {
    expect([langOf('/'), langOf('/about'), langOf('/en'), langOf('/en/about'), langOf('/energy')]).toEqual(['tr', 'tr', 'en', 'en', 'tr']);
    expect(toLang('/', 'en')).toBe('/en');
    expect(toLang('/en', 'tr')).toBe('/');
    expect(toLang('/roi?team=5#x', 'en')).toBe('/en/roi?team=5#x');
    expect(toLang('/en/roi?team=5', 'en')).toBe('/en/roi?team=5');
    expect(toLang('/en/about', 'tr')).toBe('/about');
  });

  it('prefetches the chunk behind an English address', () => {
    expect(findLoader('/en/about')).toBe(findLoader('/about'));
    expect(findLoader('/en')).toBe(findLoader('/'));
  });
});

describe('the English feed', () => {
  it('points at the English pages', () => {
    const site = { url: 'https://x.test', name: 'X', description: 'd' };
    const posts = [{ slug: 'a', date: '2026-01-01', title: { tr: 'T', en: 'E' }, excerpt: { tr: 't', en: 'e' } }];
    const xml = buildFeed({ posts, site, lang: 'en' });
    expect(xml).toContain('<link>https://x.test/en/blog/a</link>');
    expect(xml).toContain('href="https://x.test/en/feed.xml"');
    expect(buildFeed({ posts, site })).toContain('<link>https://x.test/blog/a</link>');
  });
});

describe('the address decides the language', () => {
  it('renders /en in English even when Turkish is saved, and prefixes links', async () => {
    localStorage.setItem('ecozyon.prefs', JSON.stringify({ lang: 'tr' }));
    open('/en/contact');
    await screen.findByRole('textbox', { name: 'Message' });
    expect(document.documentElement.lang).toBe('en');
    expect(document.querySelector('footer a[href="/en/about"]')).not.toBeNull();
  });

  it('keeps what was typed when the language changes', async () => {
    open('/contact?plan=x#form');
    const box = await screen.findByRole('textbox', { name: 'Mesaj' });
    fireEvent.change(box, { target: { value: 'yarım kalan mesaj' } });
    fireEvent.click(screen.getByRole('button', { name: 'EN · English' }));
    await waitFor(() => expect(window.location.pathname).toBe('/en/contact'));
    expect(window.location.search + window.location.hash).toBe('?plan=x#form');
    expect(screen.getByRole('textbox', { name: 'Message' })).toBe(box);
    expect(box.value).toBe('yarım kalan mesaj');
  });

  it('follows the back button to the other language', async () => {
    open('/en/contact');
    await screen.findByRole('textbox', { name: 'Message' });
    window.history.pushState(null, '', '/contact');
    fireEvent.popState(window);
    await screen.findByRole('textbox', { name: 'Mesaj' });
  });
});
