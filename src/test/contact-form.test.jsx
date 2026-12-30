import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { BentoForm } from '@/features/contact';
import { ECO_I18N } from '@/core/i18n/dictionary';

const t = ECO_I18N.tr;

const setup = (url = '/contact') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <BentoForm t={t} lang="tr" />
    </MemoryRouter>,
  );

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('İsim'), 'Ada Lovelace');
  await user.type(screen.getByPlaceholderText('Şirket'), 'Acme');
  await user.type(screen.getByPlaceholderText('E-posta'), 'ada@example.test');
  await user.type(screen.getByPlaceholderText('Nasıl yardımcı olabiliriz?'), 'Merhaba');
  await user.click(screen.getByRole('button', { name: /gönder/i }));
}

// Restore only fetch: restoreAllMocks would also reset the matchMedia stub.
afterEach(() => globalThis.fetch.mockRestore?.());

describe('Contact form', () => {
  it('sends the message to /api/contact and only then reports success', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, status: 200, json: async () => ({ ok: true }) });
    setup();
    await fillAndSubmit();

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/teşekkürler/i));
    const [url, init] = fetchMock.mock.calls[0];
    expect(screen.getByPlaceholderText('Nasıl yardımcı olabiliriz?')).toHaveValue('');
    expect(url).toBe('/api/contact');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toMatchObject({
      name: 'Ada Lovelace',
      company: 'Acme',
      email: 'ada@example.test',
      message: 'Merhaba',
      purpose: 'Satış',
    });
  });

  it('keeps the typed text and says so when nothing was saved', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 503, json: async () => ({ ok: false, error: 'not_saved' }) });
    setup();
    await fillAndSubmit();

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(t.contact.sendError));
    expect(screen.getByPlaceholderText('Nasıl yardımcı olabiliriz?')).toHaveValue('Merhaba');
  });

  it('says which field to fix when the API rejects the email', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 422, json: async () => ({ errors: { email: 'invalid' } }) });
    setup();
    await fillAndSubmit();

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(t.contact.emailError));
    const email = screen.getByPlaceholderText('E-posta');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    await userEvent.type(email, 'x');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('does not take a 200 that is not from the form handler for success', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, status: 200, json: async () => { throw new Error('html'); } });
    setup();
    await fillAndSubmit();

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(t.contact.sendError));
  });

  it('reports a network failure instead of success', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    setup();
    await fillAndSubmit();

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(t.contact.sendError));
  });

  it('prefills the message when arriving from a plan link', async () => {
    setup('/contact?plan=team');
    await waitFor(() =>
      expect(screen.getByPlaceholderText('Nasıl yardımcı olabiliriz?').value).toContain(
        t.contact.planNames.team,
      ),
    );
  });
});
