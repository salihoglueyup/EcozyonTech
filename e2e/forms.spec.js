import { test, expect } from './fixtures';

// Forms run against the real serverless logic — the dev-api middleware is now
// mounted on the preview server too, in demo mode (no secrets).
test.describe('contact form', () => {
  const fill = async (page, email = 'ada@acme.co') => {
    await page.goto('/contact');
    const form = page.locator('main form').first();
    await form.getByRole('textbox', { name: 'İsim' }).fill('Ada Lovelace');
    await form.getByRole('textbox', { name: 'Şirket' }).fill('Acme Co');
    await form.getByRole('textbox', { name: 'E-posta' }).fill(email);
    await form.getByRole('textbox', { name: 'Mesaj' }).fill('Pilot program hakkında bilgi almak istiyoruz.');
    return form;
  };
  const send = (form) => form.getByRole('button', { name: 'Gönder' }).click();

  test('does not send when a field is missing', async ({ page }) => {
    const posts = [];
    page.on('request', (r) => r.url().includes('/api/contact') && posts.push(r));
    const form = await fill(page, '');
    await send(form);
    await expect(form.getByRole('button', { name: 'Gönder' })).toBeEnabled();
    expect(posts).toHaveLength(0);
  });

  test('submits successfully with valid input', async ({ page }) => {
    const form = await fill(page);
    await send(form);
    await expect(form.getByRole('status')).toHaveText(/Teşekkürler! Mesajını aldık/);
  });

  test('says so and keeps the message when nothing was saved', async ({ page }) => {
    await page.route('**/api/contact', (r) =>
      r.fulfill({ status: 503, json: { ok: false, error: 'not_saved' } }));
    const form = await fill(page);
    await send(form);
    await expect(form.getByRole('status')).toHaveText(/Gönderilemedi/);
    await expect(form.getByRole('textbox', { name: 'Mesaj' })).toHaveValue(/Pilot program/);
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
