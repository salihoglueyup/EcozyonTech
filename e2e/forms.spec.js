import { test, expect } from './fixtures';

// Forms run against the real serverless logic — the dev-api middleware is now
// mounted on the preview server too, in demo mode (no secrets).
test.describe('contact form', () => {
  const fill = async (page, email) => {
    const main = page.locator('main#main');
    await main.getByRole('textbox', { name: 'İsim' }).fill('Ada Lovelace');
    await main.getByRole('textbox', { name: 'Şirket' }).fill('Acme Co');
    await main.getByRole('textbox', { name: 'E-posta' }).fill(email);
    await main.getByRole('textbox', { name: 'Mesaj' }).fill('Pilot program hakkında bilgi almak istiyoruz.');
    return main;
  };

  test('does not send when a field is missing', async ({ page }) => {
    await page.goto('/contact');
    const posts = [];
    page.on('request', (r) => r.url().includes('/api/contact') && posts.push(r));
    const main = await fill(page, '');
    await main.getByRole('button', { name: 'Gönder' }).click();
    await expect(main.getByRole('button', { name: 'Gönder' })).toBeEnabled();
    expect(posts).toHaveLength(0);
  });

  test('submits successfully with valid input', async ({ page }) => {
    await page.goto('/contact');
    const main = await fill(page, 'ada@acme.co');
    await main.getByRole('button', { name: 'Gönder' }).click();
    await expect(main.getByText('Teşekkürler! Mesajını aldık.')).toBeVisible();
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
