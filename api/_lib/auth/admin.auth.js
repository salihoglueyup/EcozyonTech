// Single-admin e-mail + password sign-in. Credentials live only in the
// environment (ADMIN_EMAIL, ADMIN_PASSWORD, SESSION_SECRET) — never in the
// repository. If any of them is missing or too weak, sign-in is disabled.
import { createHash, timingSafeEqual } from 'node:crypto';
import {
  COOKIE_NAME,
  MAX_AGE,
  serializeCookie,
  clearCookie,
  createSession,
  requireAdmin,
} from './session.js';
import { checkRate } from '../handlers/forms.js';

export const MIN_PASSWORD_LENGTH = 12;

const json = (status, body, headers = {}) => ({ status, headers, body });

// Compare digests so the check is constant-time regardless of input length.
const digest = (s) => createHash('sha256').update(s).digest();
const sameText = (a, b) => timingSafeEqual(digest(a), digest(b));

/** POST /api/admin/login with `{ email, password }`. */
export function handleLogin(method, body, env = process.env, ip) {
  if (method !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' });

  const rate = checkRate('login', ip);
  if (!rate.ok) {
    return json(429, { ok: false, error: 'rate_limited', retryAfterMs: rate.retryAfterMs });
  }

  const adminEmail = String(env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = String(env.ADMIN_PASSWORD || '');
  const session = adminEmail ? createSession(adminEmail, env) : null;
  if (!session || adminPassword.length < MIN_PASSWORD_LENGTH) {
    return json(503, { ok: false, error: 'unconfigured' });
  }

  const { email, password } = body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return json(401, { ok: false, error: 'invalid_credentials' });
  }
  // Evaluate both so timing does not reveal which one was wrong.
  const emailOk = sameText(email.trim().toLowerCase(), adminEmail);
  const passwordOk = sameText(password, adminPassword);
  if (!emailOk || !passwordOk) {
    return json(401, { ok: false, error: 'invalid_credentials' });
  }

  return json(200, { ok: true }, {
    'Set-Cookie': serializeCookie(COOKIE_NAME, session, { maxAge: MAX_AGE }),
  });
}

/** GET /api/admin/me → `{ login }` for a valid admin session, else 401. */
export function handleMe(cookieHeader = '', env = process.env) {
  const session = requireAdmin(cookieHeader, env);
  if (!session) return json(401, { ok: false, authenticated: false });
  return json(200, { ok: true, authenticated: true, login: session.login });
}

/** POST /api/admin/logout → clear the session cookie. */
export function handleLogout() {
  return json(200, { ok: true }, { 'Set-Cookie': clearCookie(COOKIE_NAME) });
}
