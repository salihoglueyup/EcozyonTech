// An unknown address says so with its status, not with the home page and 200.
import { test, expect } from '@playwright/test';

test('an unknown address answers 404 and shows the 404 page', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/status of (404|429)/.test(m.text()) && errors.push(m.text()));
  const res = await page.goto('/boyle-bir-sayfa-yok');
  expect(res.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bu sayfa yok');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  expect(errors).toEqual([]);
});

test('a missing file is not answered with a page and 200', async ({ request }) => {
  expect((await request.get('/logos/missing.png')).status()).toBe(404);
  expect((await request.get('/about')).status()).toBe(200);
});
