import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// The tagged-template client neon() hands out; each test decides how it behaves.
let query;
vi.mock('@neondatabase/serverless', () => ({ neon: () => (...args) => query(...args) }));

import { handle, _resetRateLimits } from './handlers/forms.js';

const BODY = {
  contact: { name: 'Ada', company: 'Acme', email: 'a@b.co' },
  apply: { name: 'Ada', email: 'a@b.co', role: 'ML Engineer' },
  newsletter: { email: 'a@b.co' },
};
const DB = { DATABASE_URL: 'postgres://test' };
const MAIL = { RESEND_API_KEY: 'test', CONTACT_TO: 'team@example.test' };
const NOT_SAVED = { status: 503, body: { ok: false, error: 'not_saved' } };

const insertOk = async (strings) => (strings.join('').includes('INSERT') ? [{ id: 1 }] : []);
const insertFails = async (strings) => {
  if (strings.join('').includes('INSERT')) throw new Error('insert failed');
  return [];
};
const down = async () => { throw new Error('unreachable'); };

let mail;
beforeEach(() => {
  _resetRateLimits();
  query = insertOk;
  mail = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, status: 200 });
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe.each(['contact', 'apply', 'newsletter'])('handle(%s) only says ok when it was kept', (kind) => {
  const post = (env) => handle(kind, 'POST', BODY[kind], env);

  it('answers 503 when neither a database nor email is configured', async () => {
    expect(await post({})).toEqual(NOT_SAVED);
  });

  it('answers 503 when only half of the email settings are there', async () => {
    expect(await post({ RESEND_API_KEY: 'test' })).toEqual(NOT_SAVED);
    expect(await post({ CONTACT_TO: 'team@example.test' })).toEqual(NOT_SAVED);
    expect(mail).not.toHaveBeenCalled();
  });

  it('answers ok when the database saved it', async () => {
    expect((await post(DB)).status).toBe(200);
  });

  it('answers ok when only the email went out', async () => {
    expect((await post(MAIL)).status).toBe(200);
    expect(mail).toHaveBeenCalledOnce();
  });

  it.each([['down', down], ['refusing the insert', insertFails]])(
    'still emails the team when the database is %s, and fails without email',
    async (_, impl) => {
      query = impl;
      expect((await post({ ...DB, ...MAIL })).status).toBe(200);
      expect(mail).toHaveBeenCalledOnce();
      expect(await post(DB)).toEqual(NOT_SAVED);
    },
  );

  it('answers 503 when Resend refuses or cannot be reached and nothing was saved', async () => {
    mail.mockResolvedValue({ ok: false, status: 403 });
    expect(await post(MAIL)).toEqual(NOT_SAVED);
    mail.mockRejectedValue(new Error('offline'));
    expect(await post(MAIL)).toEqual(NOT_SAVED);
  });

  it('keeps the row as success when Resend refuses', async () => {
    mail.mockResolvedValue({ ok: false, status: 403 });
    expect((await post({ ...DB, ...MAIL })).status).toBe(200);
  });

  it('answers ok in demo mode', async () => {
    expect((await post({ FORMS_DEMO: '1' })).status).toBe(200);
  });
});

describe('handle: a service that never answers', () => {
  const hang = () => new Promise(() => {});
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('still emails the team when the database hangs', async () => {
    query = hang;
    const pending = handle('contact', 'POST', BODY.contact, { ...DB, ...MAIL });
    await vi.advanceTimersByTimeAsync(8_000);
    expect((await pending).status).toBe(200);
    expect(mail).toHaveBeenCalledOnce();
  });

  it('answers ok when the row was saved but Resend hangs', async () => {
    mail.mockImplementation(hang);
    const pending = handle('contact', 'POST', BODY.contact, { ...DB, ...MAIL });
    await vi.advanceTimersByTimeAsync(8_000);
    expect((await pending).status).toBe(200);
  });
});

describe('handle: cases that are not failures', () => {
  it('answers 422, not a crash, when a field is not text', async () => {
    const r = await handle('contact', 'POST', { ...BODY.contact, name: { toString: 1 } }, DB);
    expect(r.status).toBe(422);
  });

  it('treats an address already on the list as subscribed', async () => {
    query = async () => []; // ON CONFLICT DO NOTHING returns no row
    expect((await handle('newsletter', 'POST', BODY.newsletter, DB)).status).toBe(200);
  });

  it('keeps answering ok to a filled honeypot, without saving', async () => {
    query = vi.fn(insertOk);
    const r = await handle('contact', 'POST', { company_website: 'x' }, DB);
    expect(r).toEqual({ status: 200, body: { ok: true } });
    expect(query).not.toHaveBeenCalled();
  });
});
