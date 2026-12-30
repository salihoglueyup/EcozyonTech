// The admin panel says what went wrong, and asks in the page rather than in
// browser dialogs.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'jest-axe';
import { AppProvider } from '@/app/providers/AppProvider';
import { ToastProvider } from '@/shared/ui/Toast';
import Admin from '@/pages/Admin';

const contact = { id: 3, name: 'Ada', company: 'Acme', email: 'ada@example.test', purpose: 'demo', message: 'Hi', status: 'unread' };

let replies;
function serve(overrides = {}) {
  replies = {
    '/api/admin/me': { body: { login: 'owner@example.test' } },
    '/api/admin/contacts': { body: { contacts: [contact] } },
    '/api/admin/newsletter': { body: { subscribers: [{ id: 1, email: 'a@example.test', confirmed_at: 'x', created_at: '2026-01-01' }] } },
    ...overrides,
  };
  const fetch = vi.fn(async (url) => {
    const { status = 200, body = { ok: true } } = replies[url] || {};
    return { ok: status < 400, status, json: async () => body };
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
const open = () =>
  render(
    <AppProvider>
      <ToastProvider>
        <MemoryRouter>
          <Admin />
        </MemoryRouter>
      </ToastProvider>
    </AppProvider>,
  );
const tab = async (name) => fireEvent.click(await screen.findByRole('button', { name }));
const posted = (fetch, url) => JSON.parse(fetch.mock.calls.find(([u]) => u === url)[1].body);

beforeEach(() => {
  for (const name of ['alert', 'prompt', 'confirm']) {
    vi.spyOn(window, name).mockImplementation(() => {
      throw new Error(`${name} must not be used`);
    });
  }
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('sign-in', () => {
  it('shows a wrong password in the form', async () => {
    serve({ '/api/admin/me': { status: 401 }, '/api/admin/login': { status: 401 } });
    open();
    fireEvent.change(await screen.findByLabelText('E-posta'), { target: { value: 'a@b.co' } });
    fireEvent.change(screen.getByLabelText('Şifre'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: /Giriş yap/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Hatalı giriş');
  });

  it('is offered again when the session has ended', async () => {
    serve({ '/api/admin/contacts': { status: 401 } });
    open();
    expect(await screen.findByLabelText('Şifre')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Oturumun sona erdi');
  });
});

describe('lists', () => {
  it('tell "could not load" apart from "nothing there", and can retry', async () => {
    serve({ '/api/admin/contacts': { status: 503 } });
    open();
    await tab(/Gelen Mesajlar/);
    expect(await screen.findByRole('alert')).toHaveTextContent('Yüklenemedi');
    replies['/api/admin/contacts'] = { body: { contacts: [] } };
    fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }));
    expect(await screen.findByText('Henüz kayıt yok.')).toBeInTheDocument();
  });

  it('are shown a page at a time', async () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ ...contact, id: i + 1, name: `Kişi ${i + 1}` }));
    serve({ '/api/admin/contacts': { body: { contacts: many } } });
    open();
    await tab(/Gelen Mesajlar/);
    expect(await screen.findByText('Kişi 20')).toBeInTheDocument();
    expect(screen.queryByText('Kişi 21')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Sonraki' }));
    expect(screen.getByText('Kişi 21')).toBeInTheDocument();
  });

  it('are written in English when the site is in English', async () => {
    localStorage.setItem('ecozyon.prefs', JSON.stringify({ lang: 'en' }));
    serve();
    open();
    await tab(/Messages/);
    expect(await screen.findByRole('button', { name: 'Reply' })).toBeInTheDocument();
  });
});

describe('writing e-mail', () => {
  it('replies from a dialog', async () => {
    const fetch = serve();
    open();
    await tab(/Gelen Mesajlar/);
    fireEvent.click(await screen.findByRole('button', { name: 'Yanıtla' }));
    fireEvent.change(screen.getByLabelText('Mesaj'), { target: { value: 'Merhaba' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gönder' }));
    await waitFor(() => expect(posted(fetch, '/api/admin/contacts/3/reply').message).toBe('Merhaba'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('asks before a broadcast and cannot send it twice', async () => {
    const url = '/api/admin/newsletter/broadcast';
    const fetch = serve({ [url]: { body: { ok: true, count: 1, failed: 1, failedAddresses: ['z@example.test'] } } });
    open();
    await tab(/E-Bülten Aboneleri/);
    fireEvent.click(await screen.findByRole('button', { name: /Toplu e-posta/ }));
    fireEvent.change(screen.getByLabelText('Konu'), { target: { value: 'S' } });
    fireEvent.change(screen.getByLabelText('Mesaj'), { target: { value: 'M' } });
    fireEvent.click(screen.getByRole('button', { name: 'Devam' }));
    expect(fetch.mock.calls.some(([u]) => u === url)).toBe(false);
    const send = screen.getByRole('button', { name: 'Tüm abonelere gönder' });
    fireEvent.click(send);
    fireEvent.click(send);
    expect(await screen.findByText(/z@example.test/)).toBeInTheDocument();
    expect(fetch.mock.calls.filter(([u]) => u === url)).toHaveLength(1);
    expect(posted(fetch, url)).toMatchObject({ subject: 'S', message: 'M', id: expect.any(String) });
  });
});

describe('accessibility', () => {
  it('has no violations signed out, or on the message and newsletter tabs', async () => {
    serve({ '/api/admin/me': { status: 401 } });
    const out = open();
    await screen.findByLabelText('Şifre');
    expect((await axe(out.container)).violations).toEqual([]);
    out.unmount();

    serve();
    const { container } = open();
    await tab(/Gelen Mesajlar/);
    await screen.findByText('Ada');
    expect((await axe(container)).violations).toEqual([]);
    await tab(/E-Bülten Aboneleri/);
    expect((await axe(container)).violations).toEqual([]);
  }, 20_000);
});
