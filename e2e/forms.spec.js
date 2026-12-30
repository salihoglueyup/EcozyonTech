import { test, expect } from './fixtures';

// Forms run against the real serverless logic — the dev-api middleware is now
// mounted on the preview server too, in demo mode (no secrets).
test.describe('contact form', () => {
  const fill = async (page) => {
    await page.goto('/contact');
    const form = page.locator('main form').first();
    await form.getByPlaceholder('Şirket').fill('Acme Co');
    await form.getByPlaceholder('İsim').fill('Ada Lovelace');
    await form.getByPlaceholder('E-posta').fill('ada@acme.co');
    await form.getByPlaceholder('Nasıl yardımcı olabiliriz?').fill('Merhaba');
    await form.getByRole('button', { name: 'Gönder' }).click();
    return form;
  };

  test('submits successfully with valid input', async ({ page }) => {
    const form = await fill(page);
    await expect(form.getByRole('status')).toHaveText(/Teşekkürler! Mesajını aldık/);
  });

  test('says so and keeps the message when nothing was saved', async ({ page }) => {
    await page.route('**/api/contact', (r) =>
      r.fulfill({ status: 503, json: { ok: false, error: 'not_saved' } }));
    const form = await fill(page);
    await expect(form.getByRole('status')).toHaveText(/Gönderilemedi/);
    await expect(form.getByPlaceholder('Nasıl yardımcı olabiliriz?')).toHaveValue('Merhaba');
  });
});

test.describe('newsletter form', () => {
  test('subscribes a valid email from the footer', async ({ page }) => {
    await page.goto('/');
    const footer = page.locator('footer');
    await footer.locator('input[type="email"]').fill('ada@acme.co');
    await footer.getByRole('button', { name: /Abone ol|Subscribe/ }).click();
    // The form swaps to a success status region.
    await expect(footer.getByRole('status')).toBeVisible();
  });
});
