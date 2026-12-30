// Single-admin e-mail + password sign-in. Credentials live only in the
// environment (ADMIN_EMAIL, ADMIN_PASSWORD, SESSION_SECRET) — never in the
// repository. If any of them is missing or too weak, sign-in is disabled.
import { timingSafeEqual } from 'node:crypto';
import {
  COOKIE_NAME,
  MAX_AGE,
  serializeCookie,
  clearCookie,
  createSession,
  requireAdmin,
  isRevoked,
  revokeSessions,
  stretch,
} from './session.js';
import { decodeSecret, redeemCode } from './totp.js';
import { limit } from '../handlers/forms.js';

export const MIN_PASSWORD_LENGTH = 12;

const json = (status, body, headers = {}) => ({ status, headers, body });

// Compare derived keys so the check is constant-time regardless of input length.
const sameText = (a, b, salt) => timingSafeEqual(stretch(a, salt), stretch(b, salt));

/** POST /api/admin/login with `{ email, password, code? }`. */
export async function handleLogin(method, body, env = process.env, ip) {
  if (method !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' });

  const rate = await limit('login', ip, env);
  if (!rate.ok) {
    return json(429, { ok: false, error: 'rate_limited', retryAfterMs: rate.retryAfterMs });
  }

  const adminEmail = String(env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = String(env.ADMIN_PASSWORD || '');
  const session = adminEmail ? createSession(adminEmail, env) : null;
  // A two-step key that cannot be read disables sign-in instead of skipping the step.
  const twoStep = Boolean(env.ADMIN_TOTP_SECRET);
  const unusableKey = twoStep && !decodeSecret(env.ADMIN_TOTP_SECRET);
  if (!session || adminPassword.length < MIN_PASSWORD_LENGTH || unusableKey) {
    return json(503, { ok: false, error: 'unconfigured' });
  }

  const { email, password, code } = body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return json(401, { ok: false, error: 'invalid_credentials' });
  }
  // Evaluate both so timing does not reveal which one was wrong.
  const emailOk = sameText(email.trim().toLowerCase(), adminEmail, env.SESSION_SECRET);
  const passwordOk = sameText(password, adminPassword, env.SESSION_SECRET);
  // The code is only looked at once the password is right.
  if (!emailOk || !passwordOk || (twoStep && !(await redeemCode(code, env)))) {
    return json(401, { ok: false, error: 'invalid_credentials' });
  }

  return json(200, { ok: true }, {
    'Set-Cookie': serializeCookie(COOKIE_NAME, session, { maxAge: MAX_AGE }),
  });
}

/** GET /api/admin/me → `{ login }` for a valid admin session, else 401. */
export async function handleMe(cookieHeader = '', env = process.env) {
  const session = requireAdmin(cookieHeader, env);
  if (!session) return json(401, { ok: false, authenticated: false });
  try {
    if (await isRevoked(session, env)) return json(401, { ok: false, authenticated: false });
  } catch (err) {
    console.error('[me] session store failed', err);
    return json(503, { ok: false, error: 'db_error' });
  }
  return json(200, { ok: true, authenticated: true, login: session.login });
}

/**
 * POST /api/admin/logout → clear the cookie and, for a live session, end every
 * copy of it. A dead or missing session cannot sign the admin out.
 */
export async function handleLogout(method, cookieHeader = '', env = process.env) {
  if (method !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' });
  const cleared = { 'Set-Cookie': clearCookie(COOKIE_NAME) };
  const session = requireAdmin(cookieHeader, env);
  try {
    if (session && !(await isRevoked(session, env))) await revokeSessions(env);
  } catch (err) {
    console.error('[logout] session store failed', err);
    return json(503, { ok: false, error: 'db_error' }, cleared);
  }
  return json(200, { ok: true }, cleared);
}
