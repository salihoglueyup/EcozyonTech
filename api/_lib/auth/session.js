// Stateless admin session — an HMAC-signed cookie, no JWT/auth dependency.
//
// The session payload is `${base64url(json)}.${hmac-sha256}` signed with
// SESSION_SECRET: verify() re-derives the MAC and checks expiry. A session also
// ends when the password or two-step key changes and, with a database, when the
// admin signs out. There is deliberately NO fallback secret: with SESSION_SECRET unset
// or too short, sign/verify return null (nobody can be authenticated) and the
// public site is unaffected.
import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto';
import { isConfigured, raise, read } from '../db/admin-state.db.js';

export const COOKIE_NAME = 'eco_admin';
export const MAX_AGE = 60 * 60 * 8; // 8 hours, in seconds
export const MIN_SECRET_LENGTH = 32;

const b64url = (input) => Buffer.from(input).toString('base64url');
const secretOf = (env) =>
  env.SESSION_SECRET?.length >= MIN_SECRET_LENGTH ? env.SESSION_SECRET : null;

/** Sign a JSON-serializable payload → `body.mac`, or null if no secret. */
export function sign(payload, env = process.env) {
  const secret = secretOf(env);
  if (!secret) return null;
  const body = b64url(JSON.stringify(payload));
  const mac = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${mac}`;
}

/** Verify a token's MAC + expiry; returns the payload or null. Constant-time. */
export function verify(token, env = process.env) {
  const secret = secretOf(env);
  if (!secret || typeof token !== 'string') return null;
  const dot = token.lastIndexOf('.');
  if (dot < 1) return null;
  const body = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  const expected = createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (typeof payload?.exp !== 'number' || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Parse a Cookie header into a `{ name: value }` map. */
export function parseCookies(header = '') {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (!k) continue;
    try {
      out[k] = decodeURIComponent(part.slice(i + 1).trim());
    } catch {
      // malformed percent-encoding: ignore this cookie rather than throwing
    }
  }
  return out;
}

/** Serialize a Set-Cookie value. Secure + HttpOnly + SameSite=Strict by default. */
export function serializeCookie(name, value, opts = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  if (opts.maxAge != null) parts.push(`Max-Age=${opts.maxAge}`);
  parts.push(`Path=${opts.path || '/'}`);
  if (opts.httpOnly !== false) parts.push('HttpOnly');
  parts.push(`SameSite=${opts.sameSite || 'Strict'}`);
  if (opts.secure !== false) parts.push('Secure');
  return parts.join('; ');
}

/** A Set-Cookie that immediately clears `name`. */
export const clearCookie = (name) => serializeCookie(name, '', { maxAge: 0 });

/** Is `login` the configured admin (ADMIN_EMAIL)? False when it is unset. */
export function isAllowed(login, env = process.env) {
  const admin = String(env.ADMIN_EMAIL || '').trim().toLowerCase();
  return Boolean(admin) && String(login || '').toLowerCase() === admin;
}

/** Build a signed session token for an authenticated admin login. */
export function createSession(login, env = process.env, now = Date.now()) {
  if (!secretOf(env)) return null;
  return sign({ login, pw: credentialMark(env), iat: now, exp: now + MAX_AGE * 1000 }, env);
}

/** Slow, salted derivation for anything made from the password. */
export const stretch = (text, salt) => scryptSync(String(text), salt, 32);

// Ties a session to the current credentials without putting them in the cookie.
// The mark travels in the cookie, so it must be costly to guess from. It only
// changes with the settings, hence the one-entry memo.
let memo = {};
function credentialMark(env) {
  const secret = secretOf(env);
  const source = `credentials:${env.ADMIN_PASSWORD || ''}:${env.ADMIN_TOTP_SECRET || ''}`;
  if (memo.secret !== secret || memo.source !== source) {
    memo = { secret, source, mark: stretch(source, secret).toString('base64url').slice(0, 16) };
  }
  return memo.mark;
}

/** Read + verify the session cookie from a request's Cookie header. */
export function readSession(cookieHeader = '', env = process.env) {
  const cookies = parseCookies(cookieHeader);
  return verify(cookies[COOKIE_NAME], env);
}

/**
 * The gate for every admin endpoint: returns the session payload only when the
 * cookie is valid AND its login is still the configured admin; otherwise null.
 */
export function requireAdmin(cookieHeader = '', env = process.env) {
  const session = readSession(cookieHeader, env);
  if (!session || !isAllowed(session.login, env)) return null;
  return session.pw === credentialMark(env) ? session : null;
}

/** Has the admin signed out since this session began? Throws if unknown. */
export async function isRevoked(session, env = process.env) {
  if (!isConfigured(env)) return false;
  return session.iat <= (await read('signed_out_at', env));
}

/** End every session that exists now. Needs a database to outlive the instance. */
export async function revokeSessions(env = process.env, now = Date.now()) {
  if (isConfigured(env)) await raise('signed_out_at', now, env);
}
