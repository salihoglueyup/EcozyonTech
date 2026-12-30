import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NewsletterBlock } from './index';

vi.mock('@/app/providers/AppProvider', () => ({ useApp: () => ({ lang: 'en' }) }));

afterEach(() => vi.restoreAllMocks());

const mockFetch = (impl) => vi.spyOn(globalThis, 'fetch').mockImplementation(impl);

function submit() {
  render(<NewsletterBlock />);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.com' } });
  fireEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
}

describe('NewsletterBlock', () => {
  it('posts the address to /api/newsletter and then shows success', async () => {
    const fetchSpy = mockFetch(async () => ({ ok: true, json: async () => ({ ok: true }) }));
    submit();
    expect(await screen.findByText(/Subscribed/)).toBeInTheDocument();
    const call = fetchSpy.mock.calls.find(([url]) => url === '/api/newsletter');
    expect(JSON.parse(call[1].body)).toEqual({ email: 'a@b.com', company_website: '' });
  });

  it('says so when the server fails instead of confirming, and keeps the address', async () => {
    mockFetch(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('hello@ecozyon.tech');
    expect(screen.queryByText(/Subscribed/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('a@b.com');
  });

  it('points at the address when the server rejects it, until it is edited', async () => {
    mockFetch(async () => ({ ok: false, status: 422, json: async () => ({ errors: { email: 'invalid' } }) }));
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(/does not look valid/i);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(input, { target: { value: 'new@b.com' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  it('shows how long to wait on a 429', async () => {
    mockFetch(async () => ({ ok: false, status: 429, json: async () => ({ retryAfterMs: 30000 }) }));
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('30');
  });
});
