// The English pages are real documents, not a Turkish page switched by script.
import { test, expect } from './fixtures';

const watch = (page) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/status of (404|429)/.test(m.text()) && errors.push(m.text()));
  return errors;
};

test('the HTML of an English page is already English', async ({ request }) => {
  const html = await (await request.get('/en/about')).text();
  expect(html).toContain('<html lang="en">');
  expect(html).toContain('<link rel="canonical" href="https://ecozyon-tech.vercel.app/en/about" />');
  expect(html).toContain('hreflang="tr" href="https://ecozyon-tech.vercel.app/about"');
  expect(html).toMatch(/href="\/en\/contact"/);
});

test('English pages hydrate cleanly', async ({ page }) => {
  const errors = watch(page);
  for (const path of ['/en', '/en/services', '/en/impact', '/en/blog', '/en/contact', '/en/nope']) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  }
  expect(errors).toEqual([]);
});

test('switching language keeps the half-written form, without a reload', async ({ page }) => {
  await page.goto('/contact');
  await page.evaluate(() => { window.sameDocument = true; });
  await page.getByRole('textbox', { name: 'Mesaj' }).fill('yarım kalan');
  await page.getByRole('button', { name: 'EN · English' }).click();
  await expect(page).toHaveURL(/\/en\/contact$/);
  await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue('yarım kalan');
  expect(await page.evaluate(() => window.sameDocument)).toBe(true);
});
