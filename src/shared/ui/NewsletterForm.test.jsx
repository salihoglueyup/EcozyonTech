import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import NewsletterForm from './NewsletterForm';

afterEach(() => vi.restoreAllMocks());

const mockFetch = (impl) => vi.spyOn(globalThis, 'fetch').mockImplementation(impl);

function submit(email = 'a@b.com') {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
}

describe('NewsletterForm', () => {
  it('shows a success state after a successful subscribe', async () => {
    mockFetch(async () => ({ ok: true, json: async () => ({ ok: true }) }));
    render(<NewsletterForm lang="en" placeholder="Email" />);
    submit();
    expect(await screen.findByText(/Subscribed/i)).toBeInTheDocument();
  });

  it('says it was not saved on a server error, without blaming the address', async () => {
    mockFetch(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    render(<NewsletterForm lang="en" placeholder="Email" />);
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('hello@ecozyon.tech');
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'false');
  });

  it('surfaces a rate-limit message on a 429', async () => {
    mockFetch(async () => ({ ok: false, status: 429, json: async () => ({ retryAfterMs: 30000 }) }));
    render(<NewsletterForm lang="en" placeholder="Email" />);
    submit();
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveAttribute('aria-describedby'));
    expect(screen.getByRole('alert')).toHaveTextContent('30');
  });

  it('recovers to idle when the user edits after an error', async () => {
    mockFetch(async () => ({ ok: false, status: 422, json: async () => ({ errors: { email: 'invalid' } }) }));
    render(<NewsletterForm lang="en" placeholder="Email" />);
    submit();
    const input = screen.getByLabelText('Email');
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'));
    fireEvent.change(input, { target: { value: 'new@b.com' } });
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });
});
