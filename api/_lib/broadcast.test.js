// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { handleAdminNewsletter } from './handlers/admin-newsletter.js';
import { createSession, COOKIE_NAME } from './auth/session.js';

const { listAll } = vi.hoisted(() => ({ listAll: vi.fn() }));
vi.mock('./db/newsletter.db.js', () => ({ listAll, remove: vi.fn() }));

const env = { SESSION_SECRET: 'test-only-session-secret-0123456789abcdef', ADMIN_EMAIL: 'ada', RESEND_API_KEY: 'k' };
const cookie = `${COOKIE_NAME}=${createSession('ada', env)}`;
const send = (body) => handleAdminNewsletter('POST', 'broadcast', body, cookie, env);
const people = (n) => Array.from({ length: n }, (_, i) => ({ email: `p${i}@example.com`, confirmed_at: 'x' }));
const ok = () => ({ ok: true, status: 200, headers: new Headers() });
const busy = () => ({ ok: false, status: 429, headers: new Headers({ 'retry-after': '0' }) });

let fetch;
const keys = () => fetch.mock.calls.map(([, init]) => init.headers['Idempotency-Key']);

beforeEach(() => {
  listAll.mockResolvedValue(people(60));
  fetch = vi.fn(async () => ok());
  vi.stubGlobal('fetch', fetch);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('newsletter broadcast', () => {
  it('refuses a subject or message that is too long', async () => {
    expect((await send({ subject: 'a'.repeat(201), message: 'm' })).status).toBe(422);
    expect((await send({ subject: 's', message: 'm'.repeat(10_001) })).status).toBe(422);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('gives each batch a key, the same when the same send is repeated', async () => {
    await send({ subject: 's', message: 'm', id: 'abc' });
    await send({ subject: 's', message: 'm', id: 'abc' });
    const [a, b, c, d] = keys();
    expect(a).toMatch(/^abc\//);
    expect(a).not.toBe(b);
    expect([c, d]).toEqual([a, b]);
  });

  it('waits and tries again when the mail service is busy', async () => {
    listAll.mockResolvedValue(people(1));
    fetch.mockResolvedValueOnce(busy());
    const res = await send({ subject: 's', message: 'm', id: 'abc' });
    expect(res.body).toEqual({ ok: true, count: 1 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('names the addresses it could not send to', async () => {
    fetch.mockResolvedValueOnce(ok()).mockResolvedValue({ ok: false, status: 500, headers: new Headers() });
    const res = await send({ subject: 's', message: 'm' });
    expect(res.body).toMatchObject({ ok: true, count: 50, failed: 10 });
    expect(res.body.failedAddresses).toHaveLength(10);
  });
});
