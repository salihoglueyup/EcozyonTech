import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleAdmin } from './admin-router.js';
import { createSession, COOKIE_NAME } from '../auth/session.js';
import { _resetRateLimits } from './forms.js';
import adminFunction from '../../admin/index.js';

// The sign-out check reads the database; an empty one means nobody signed out.
vi.mock('@neondatabase/serverless', () => ({ neon: () => async () => [] }));

const env = {
  SESSION_SECRET: 'test-only-session-secret-0123456789abcdef',
  ADMIN_EMAIL: 'owner@example.test',
  ADMIN_PASSWORD: 'test-only-password-123',
};
const cookie = `${COOKIE_NAME}=${createSession(env.ADMIN_EMAIL, env)}`;
const call = (method, path, extra = {}, deps) =>
  handleAdmin({ method, path, body: {}, cookie, env, ip: '203.0.113.9', ...extra }, deps);

beforeEach(() => _resetRateLimits());

describe('admin router', () => {
  it('signs in and reports the session', async () => {
    const body = { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD };
    expect((await call('POST', 'login', { body, cookie: '' })).status).toBe(200);
    expect((await call('GET', 'me')).status).toBe(200);
    expect((await call('POST', 'logout')).status).toBe(200);
  });

  it.each([
    ['posts', 'posts'],
    ['jobs', 'jobs'],
    ['contacts', 'contacts'],
    ['careers', 'careers'],
    ['newsletter', 'subscribers'],
  ])('lists %s for the admin and nobody else', async (path, key) => {
    const ok = await call('GET', path);
    expect(ok.status).toBe(200);
    expect(ok.body[key]).toEqual([]);
    expect((await call('GET', path, { cookie: '' })).status).toBe(401);
  });

  // Every item/action URL the admin UI calls has to reach its handler.
  it.each([
    ['PUT', 'posts/1', 422],
    ['PUT', 'jobs/1', 422],
    ['DELETE', 'posts/1', 503],
    ['DELETE', 'jobs/1', 503],
    ['DELETE', 'contacts/1', 500],
    ['DELETE', 'careers/1', 500],
    ['DELETE', 'newsletter/1', 500],
    ['POST', 'newsletter/broadcast', 400],
  ])('routes %s %s', async (method, path, status) => {
    expect((await call(method, path)).status).toBe(status);
    expect((await call(method, path, { cookie: '' })).status).toBe(401);
  });

  it('404s unknown paths', async () => {
    for (const path of ['', 'nope', 'callback', 'posts/1/extra', '__proto__', 'constructor']) {
      expect((await call('GET', path)).status).toBe(404);
    }
  });

  it('creates the table before touching it, only for the admin', async () => {
    const ensureSchema = vi.fn().mockRejectedValue(new Error('boom'));
    const withDb = { env: { ...env, DATABASE_URL: 'postgres://example.test/db' } };
    expect((await call('GET', 'jobs', { ...withDb, cookie: '' }, { ensureSchema })).status).toBe(401);
    expect(ensureSchema).not.toHaveBeenCalled();
    expect((await call('GET', 'jobs', withDb, { ensureSchema })).status).toBe(503);
    expect(ensureSchema).toHaveBeenCalledWith('jobs', withDb.env);
  });
});

describe('Vercel wiring', () => {
  it.each([['contacts/1/reply'], [['contacts', '1', 'reply']]])(
    'reads the rewritten path %j',
    async (path) => {
      const res = { setHeader() {}, end() {} };
      await adminFunction({ method: 'POST', query: { path }, headers: {} }, res);
      expect(res.statusCode).toBe(401); // routed and gated, not 404
    },
  );

  it('rewrites /api/admin/* to the single function before the SPA fallback', () => {
    const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8'));
    expect(rewrites[0]).toEqual({
      source: '/api/admin/:path*',
      destination: '/api/admin?path=:path*',
    });
  });

  it('stays within the 12-function limit of the Hobby plan', () => {
    const count = (dir) =>
      readdirSync(dir, { withFileTypes: true }).reduce((n, e) => {
        if (e.name.startsWith('_') || e.name.endsWith('.test.js')) return n;
        return n + (e.isDirectory() ? count(join(dir, e.name)) : 1);
      }, 0);
    expect(count('api')).toBeLessThanOrEqual(12);
  });
});
