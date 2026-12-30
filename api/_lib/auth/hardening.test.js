// Session revocation, the Origin check, two-step sign-in and the admin write
// paths. A fake Neon client stands in for the database.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleAdmin } from '../handlers/admin-router.js';
import { handlePosts } from '../db/posts.db.js';
import { handleAdminContacts } from '../handlers/admin-contacts.js';
import { handleAdminCareers } from '../handlers/admin-careers.js';
import { handleAdminPosts } from '../handlers/admin-posts.js';
import { handleAdminJob } from '../handlers/admin-jobs.js';
import { _resetRateLimits } from '../handlers/forms.js';
import { sign, createSession, requireAdmin, COOKIE_NAME } from './session.js';
import { totpAt, _resetTotp } from './totp.js';

const db = vi.hoisted(() => ({ state: new Map(), queries: [], contact: null, down: false }));

vi.mock('@neondatabase/serverless', () => ({
  neon: () => async (strings, ...values) => {
    if (db.down) throw new Error('db down');
    const text = strings.join('?').trim();
    db.queries.push({ text, values });
    if (/^INSERT INTO admin_state/.test(text)) {
      const [key, value] = values;
      if (db.state.has(key) && db.state.get(key) >= value) return [];
      db.state.set(key, value);
      return [{ value }];
    }
    if (/^SELECT value FROM admin_state/.test(text)) {
      return db.state.has(values[0]) ? [{ value: db.state.get(values[0]) }] : [];
    }
    if (/^SELECT .* FROM contacts WHERE id/s.test(text)) return db.contact ? [db.contact] : [];
    if (/^(UPDATE|DELETE)/.test(text)) return [{ id: 1 }];
    return [];
  },
}));

const env = {
  SESSION_SECRET: 'test-only-session-secret-0123456789abcdef',
  ADMIN_EMAIL: 'owner@example.test',
  ADMIN_PASSWORD: 'test-only-password-123',
};
const dbEnv = { ...env, DATABASE_URL: 'postgres://fake.invalid/db' };
const credentials = { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD };
const cookieFor = (e = env, now) => `${COOKIE_NAME}=${createSession(e.ADMIN_EMAIL, e, now)}`;
const call = (method, path, extra = {}) =>
  handleAdmin({ method, path, body: {}, cookie: cookieFor(), env, ip: '203.0.113.9', ...extra });

beforeEach(() => {
  db.state.clear();
  db.queries = [];
  db.contact = null;
  db.down = false;
  _resetRateLimits();
  _resetTotp();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

describe('session', () => {
  it('ends every session when the password changes', () => {
    const cookie = cookieFor();
    expect(requireAdmin(cookie, env)).not.toBeNull();
    expect(requireAdmin(cookie, { ...env, ADMIN_PASSWORD: 'another-password-456' })).toBeNull();
  });

  it('refuses a signed token that never expires', () => {
    const token = sign({ login: env.ADMIN_EMAIL }, env);
    expect(requireAdmin(`${COOKIE_NAME}=${token}`, env)).toBeNull();
  });

  it('issues a SameSite=Strict cookie', async () => {
    const res = await call('POST', 'login', { body: credentials });
    expect(res.headers['Set-Cookie']).toContain('SameSite=Strict');
  });
});

describe('sign-out', () => {
  it('invalidates a copied cookie once the admin signs out', async () => {
    const stolen = cookieFor(dbEnv, Date.now() - 60_000);
    const as = (path, method = 'GET') => call(method, path, { env: dbEnv, cookie: stolen });
    expect((await as('me')).status).toBe(200);
    expect((await as('logout', 'POST')).status).toBe(200);
    expect((await as('me')).status).toBe(401);
    expect((await as('posts')).status).toBe(401);
    const preview = await handlePosts('GET', { preview: 'true', slug: 'x' }, stolen, dbEnv);
    expect(preview.status).toBe(404);
    expect(db.queries.some((q) => /FROM posts ORDER BY/.test(q.text))).toBe(false);
  });

  it('accepts a session created after the sign-out', async () => {
    await call('POST', 'logout', { env: dbEnv, cookie: cookieFor(dbEnv, Date.now() - 60_000) });
    const fresh = cookieFor(dbEnv, Date.now() + 1);
    expect((await call('GET', 'me', { env: dbEnv, cookie: fresh })).status).toBe(200);
  });

  it('cannot be triggered by someone who is not signed in', async () => {
    await call('POST', 'logout', { env: dbEnv, cookie: '' });
    expect(db.state.size).toBe(0);
  });

  it('needs a POST', async () => {
    expect((await call('GET', 'logout')).status).toBe(405);
  });

  it('refuses the session when it cannot check for a sign-out', async () => {
    db.down = true;
    expect((await call('GET', 'me', { env: dbEnv, cookie: cookieFor(dbEnv) })).status).toBe(503);
  });
});

describe('origin check', () => {
  const host = 'site.example.test';

  it.each(['https://evil.example.test', 'null'])('refuses a write from %s', async (origin) => {
    for (const path of ['login', 'logout', 'contacts/1']) {
      expect((await call('DELETE', path, { origin, host })).status).toBe(403);
    }
  });

  it('allows the site itself, clients without an Origin, and any read', async () => {
    const own = `https://${host}`;
    expect((await call('POST', 'login', { body: credentials, origin: own, host })).status).toBe(200);
    expect((await call('POST', 'login', { body: credentials })).status).toBe(200);
    const read = await call('GET', 'me', { origin: 'https://evil.example.test', host });
    expect(read.status).toBe(200);
  });
});

describe('two-step sign-in', () => {
  // RFC 6238 test key ("12345678901234567890" in base32) and its 59 s code.
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  const totpEnv = { ...env, ADMIN_TOTP_SECRET: secret };
  const login = (code, e = totpEnv) =>
    call('POST', 'login', { env: e, body: { ...credentials, ...(code && { code }) } });
  const now = () => totpAt(secret, Date.now());

  it('matches the published test vector', () => {
    expect(totpAt(secret, 59_000)).toBe('287082');
  });

  it('asks for a valid code', async () => {
    expect((await login()).status).toBe(401);
    expect((await login(totpAt(secret, Date.now() - 10 * 60_000))).status).toBe(401);
    expect((await login(now())).status).toBe(200);
  });

  it('accepts a code only once, also across instances', async () => {
    const e = { ...totpEnv, DATABASE_URL: dbEnv.DATABASE_URL };
    const code = now();
    expect((await login(code, e)).status).toBe(200);
    _resetTotp(); // a fresh serverless instance
    expect((await login(code, e)).status).toBe(401);
  });

  it('accepts a code only once without a database', async () => {
    const code = now();
    expect((await login(code)).status).toBe(200);
    expect((await login(code)).status).toBe(401);
  });

  it('disables sign-in rather than skip the step when the key is unusable', async () => {
    expect((await login('123456', { ...env, ADMIN_TOTP_SECRET: 'short' })).status).toBe(503);
  });
});

describe('admin writes', () => {
  const sent = () => {
    const fetchMock = vi.fn(async () => ({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };
  const mailEnv = { ...dbEnv, RESEND_API_KEY: 'test-only-key' };
  const reply = (body) => handleAdminContacts('POST', '1/reply', body, cookieFor(mailEnv), mailEnv);

  it('replies to the stored address, not the one the client sends', async () => {
    const fetchMock = sent();
    db.contact = { id: 1, email: 'sender@example.test' };
    expect((await reply({ email: 'victim@example.test', message: 'Hello' })).status).toBe(200);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).to).toBe('sender@example.test');
  });

  it('refuses an empty or oversized reply and an unknown message', async () => {
    const fetchMock = sent();
    db.contact = { id: 1, email: 'sender@example.test' };
    expect((await reply({ message: '  ' })).status).toBe(422);
    expect((await reply({ message: 'x'.repeat(5001) })).status).toBe(422);
    db.contact = null;
    expect((await reply({ message: 'Hello' })).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['contacts', handleAdminContacts],
    ['applications', handleAdminCareers],
  ])('refuses an unknown status for %s', async (_, handler) => {
    const res = await handler('PUT', '1', { status: '<b>x</b>' }, cookieFor(dbEnv), dbEnv);
    expect(res.status).toBe(422);
    expect(db.queries).toEqual([]);
  });

  it('does not return database error text', async () => {
    const boom = async () => {
      throw new Error('duplicate key value violates constraint "posts_slug_key"');
    };
    const post = {
      slug: 'a', status: 'draft', date: '2026-01-01',
      title: { tr: 'a', en: 'a' }, excerpt: { tr: 'a', en: 'a' }, tag: { tr: 'a', en: 'a' },
      author: { name: 'a' }, body: { tr: ['a'], en: ['a'] },
    };
    const created = await handleAdminPosts('POST', post, cookieFor(), env, { create: boom });
    const removed = await handleAdminJob('DELETE', '1', {}, cookieFor(), env, { remove: boom });
    for (const res of [created, removed]) {
      expect(res.status).toBe(503);
      expect(res.body.error).toBe('db_error');
    }
  });
});
