import { createHmac } from 'node:crypto';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  sign,
  verify,
  parseCookies,
  serializeCookie,
  clearCookie,
  createSession,
  requireAdmin,
  COOKIE_NAME,
} from './session.js';
import { handleLogin, handleMe, handleLogout } from './admin.auth.js';
import { _resetRateLimits } from '../handlers/forms.js';
import { handleAdminContacts } from '../handlers/admin-contacts.js';
import { handleAdminCareers } from '../handlers/admin-careers.js';
import { handleAdminNewsletter } from '../handlers/admin-newsletter.js';
import adminFunction from '../../admin/index.js';

const env = {
  SESSION_SECRET: 'test-only-session-secret-0123456789abcdef',
  ADMIN_EMAIL: 'owner@example.test',
  ADMIN_PASSWORD: 'test-only-password-123',
};
const credentials = { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD };
const cookieFor = (login, e = env) => `${COOKIE_NAME}=${createSession(login, e)}`;

// A cookie signed by hand, the way an outsider who read the source would do it.
function forge(secret, login) {
  const body = Buffer.from(JSON.stringify({ login, exp: Date.now() + 60_000 })).toString('base64url');
  const mac = createHmac('sha256', secret).update(body).digest('base64url');
  return `${COOKIE_NAME}=${body}.${mac}`;
}

beforeEach(() => _resetRateLimits());

describe('session secret', () => {
  it('has no built-in fallback', () => {
    expect(sign({ login: 'x' }, {})).toBeNull();
    for (const login of ['Ecozyon Admin', env.ADMIN_EMAIL]) {
      const cookie = forge('ecozyon-local-dev-secret', login);
      expect(requireAdmin(cookie, { ADMIN_EMAIL: env.ADMIN_EMAIL })).toBeNull();
    }
  });
  it('refuses a secret shorter than 32 characters', () => {
    expect(sign({ login: 'x' }, { SESSION_SECRET: 'short' })).toBeNull();
  });
});

describe('sign/verify', () => {
  it('round-trips a payload', () => {
    const token = sign({ login: 'x', exp: Date.now() + 60_000 }, env);
    expect(verify(token, env)).toMatchObject({ login: 'x' });
  });
  it('rejects tampered, malformed and expired tokens', () => {
    const [body, mac] = sign({ login: 'x' }, env).split('.');
    const otherBody = sign({ login: 'y' }, env).split('.')[0];
    expect(verify(`${otherBody}.${mac}`, env)).toBeNull();
    expect(verify(`${body}.${mac}x`, env)).toBeNull();
    expect(verify('no-dot', env)).toBeNull();
    expect(verify(42, env)).toBeNull();
    expect(verify(sign({ login: 'x', exp: Date.now() - 1000 }, env), env)).toBeNull();
  });
});

describe('cookies', () => {
  it('parses, serializes securely and clears', () => {
    expect(parseCookies('a=1; b=hello%20world')).toEqual({ a: '1', b: 'hello world' });
    const c = serializeCookie('x', 'y', { maxAge: 60 });
    for (const part of ['x=y', 'Max-Age=60', 'HttpOnly', 'SameSite=Strict', 'Secure']) {
      expect(c).toContain(part);
    }
    expect(clearCookie('x')).toContain('Max-Age=0');
  });
  it('treats an undecodable cookie as absent instead of throwing', () => {
    expect(parseCookies('a=%E0%A4%A; b=2')).toEqual({ b: '2' });
  });
});

describe('requireAdmin', () => {
  it('passes only for the configured admin email', () => {
    expect(requireAdmin(cookieFor(env.ADMIN_EMAIL), env)).toMatchObject({ login: env.ADMIN_EMAIL });
    expect(requireAdmin(cookieFor('someone@example.test'), env)).toBeNull();
    expect(requireAdmin(cookieFor('Ecozyon Admin'), env)).toBeNull();
    expect(requireAdmin('', env)).toBeNull();
  });
  it('fails closed when ADMIN_EMAIL is unset', () => {
    const noEmail = { SESSION_SECRET: env.SESSION_SECRET };
    expect(requireAdmin(cookieFor(env.ADMIN_EMAIL), noEmail)).toBeNull();
  });
});

describe('handleLogin', () => {
  const login = (body, e = env, ip = '203.0.113.1') => handleLogin('POST', body, e, ip);

  it('issues an admin session for the configured credentials', async () => {
    const r = await login(credentials);
    expect(r.status).toBe(200);
    const cookie = r.headers['Set-Cookie'].split(';')[0];
    expect(requireAdmin(cookie, env)).toMatchObject({ login: env.ADMIN_EMAIL });
  });
  it('rejects wrong, missing and non-string credentials', async () => {
    expect((await login({ ...credentials, password: 'nope' })).status).toBe(401);
    expect((await login({ ...credentials, email: 'a@b.test' })).status).toBe(401);
    expect((await login({})).status).toBe(401);
    expect((await login(undefined)).status).toBe(401);
    expect((await login({ ...credentials, password: [env.ADMIN_PASSWORD] })).status).toBe(401);
  });
  it('only accepts POST', async () => {
    expect((await handleLogin('GET', credentials, env, '203.0.113.1')).status).toBe(405);
  });
  it('is disabled until all three variables are set and strong enough', async () => {
    for (const patch of [
      { SESSION_SECRET: undefined },
      { SESSION_SECRET: 'short' },
      { ADMIN_EMAIL: undefined },
      { ADMIN_PASSWORD: undefined },
      { ADMIN_PASSWORD: 'tooshort' },
    ]) {
      const r = await login(credentials, { ...env, ...patch });
      expect(r.status).toBe(503);
      expect(r.headers['Set-Cookie']).toBeUndefined();
    }
  });
  it('rate-limits repeated attempts from one address', async () => {
    for (let i = 0; i < 5; i++) expect((await login({})).status).toBe(401);
    expect((await login(credentials)).status).toBe(429);
    expect((await login(credentials, env, '203.0.113.2')).status).toBe(200);
  });
});

describe('handleMe / handleLogout', () => {
  it('reports only the configured admin as signed in', async () => {
    expect((await handleMe('', env)).status).toBe(401);
    expect((await handleMe(cookieFor('someone@example.test'), env)).status).toBe(401);
    expect((await handleMe(cookieFor(env.ADMIN_EMAIL), env)).body.login).toBe(env.ADMIN_EMAIL);
  });
  it('clears the cookie', async () => {
    const res = await handleLogout('POST', '', env);
    expect(res.headers['Set-Cookie']).toContain('Max-Age=0');
  });
});

describe('admin data handlers', () => {
  it.each([
    ['contacts', handleAdminContacts],
    ['careers', handleAdminCareers],
    ['newsletter', handleAdminNewsletter],
  ])('%s rejects a session that is not the admin', async (_name, handler) => {
    const r = await handler('GET', '', {}, cookieFor('someone@example.test'), env);
    expect(r.status).toBe(401);
  });
});

describe('/api/admin adapter', () => {
  it('passes the request body to the login handler', async () => {
    const saved = { ...process.env };
    Object.assign(process.env, env);
    const headers = {};
    const res = { setHeader: (k, v) => (headers[k] = v), end() {} };
    try {
      await adminFunction(
        { method: 'POST', query: { path: 'login' }, body: credentials, headers: {} },
        res,
      );
    } finally {
      process.env = saved;
    }
    expect(res.statusCode).toBe(200);
    expect(headers['Set-Cookie']).toContain(COOKIE_NAME);
  });
});
