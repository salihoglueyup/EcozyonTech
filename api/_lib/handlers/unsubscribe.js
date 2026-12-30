// One-click newsletter unsubscribe. The link carries the address and an HMAC of
// it, so no token table is needed and nobody can remove someone else's address.
// GET only asks for confirmation: mail scanners follow links on their own.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { removeByEmail } from '../db/newsletter.db.js';
import { MIN_SECRET_LENGTH } from '../auth/session.js';
import { SITE } from '../../../src/core/config/site.js';

const macOf = (email, secret) => createHmac('sha256', secret).update(`unsubscribe:${email}`).digest('base64url');

export function unsubscribeToken(email, env = process.env) {
  const secret = env.SESSION_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) return null;
  return `${Buffer.from(email).toString('base64url')}.${macOf(email, secret)}`;
}

export function unsubscribeUrl(email, env = process.env) {
  const token = unsubscribeToken(email, env);
  if (!token) return null;
  const host = env.VERCEL_PROJECT_PRODUCTION_URL;
  const base = env.SITE_URL || (host ? `https://${host}` : SITE.url);
  return `${base.replace(/\/+$/, '')}/api/newsletter?unsubscribe=${token}`;
}

function emailFrom(token, env) {
  const email = Buffer.from(String(token).split('.')[0], 'base64url').toString('utf8');
  const expected = email ? unsubscribeToken(email, env) : null;
  if (!expected) return null;
  const a = Buffer.from(String(token));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b) ? email : null;
}

// Fixed strings only: nothing from the request is written into the page.
const page = (status, title, extra = '') => ({
  status,
  html: `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><body style="font-family:system-ui,sans-serif;max-width:28rem;margin:4rem auto;padding:0 1rem"><h1 style="font-size:1.25rem">${title}</h1>${extra}</body></html>`,
});

export async function handleUnsubscribe(method, token, env = process.env) {
  const email = emailFrom(token, env);
  if (!email) return page(400, 'Bağlantı geçersiz / Invalid link');
  if (method !== 'POST') {
    // An empty action posts back to this same URL, token included.
    return page(200, 'Bültenden çıkılsın mı? / Unsubscribe?', '<form method="post" action=""><button type="submit">Evet, çıkar / Yes, unsubscribe</button></form>');
  }
  try {
    await removeByEmail(email, env);
  } catch (err) {
    console.error('[unsubscribe] error', err);
    return page(503, 'Şu an işlem yapılamadı, tekrar deneyin. / Please try again.');
  }
  return page(200, 'Aboneliğiniz sonlandırıldı. / You are unsubscribed.');
}
