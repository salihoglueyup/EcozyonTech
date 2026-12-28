import { describe, it, expect } from 'vitest';
import { ECO_I18N } from '@/core/i18n/dictionary';
import { formError } from './formError';

describe.each(['tr', 'en'])('formError (%s)', (lang) => {
  const t = ECO_I18N[lang];

  it('asks to correct the email only when the server rejected the email', () => {
    expect(formError(t, 422, { errors: { email: 'invalid' } })).toBe(t.contact.emailError);
    expect(formError(t, 422, { errors: { name: 'required' } })).toBe(t.contact.fieldsError);
  });

  it('says how long to wait on a 429', () => {
    expect(formError(t, 429, { retryAfterMs: 30_000 })).toContain('30');
    expect(formError(t, 429)).toContain('60');
  });

  it('offers the email address when nothing was saved', () => {
    expect(formError(t, 503, { error: 'not_saved' })).toContain('hello@ecozyon.tech');
    expect(formError(t, 0)).toBe(t.contact.sendError);
  });
});
