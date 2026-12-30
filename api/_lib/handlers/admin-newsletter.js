import { createHash } from 'node:crypto';
import { listAll, remove } from '../db/newsletter.db.js';
import { requireAdmin } from '../auth/session.js';
import { unsubscribeUrl } from './unsubscribe.js';
import { LIMITS } from '../../../src/core/config/formLimits.js';

const json = (status, body) => ({ status, body });

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 24);

// The mail service allows a few calls a second: when it says so, wait and repeat.
async function postBatch(init, tries = 3) {
  for (let left = tries; ; left -= 1) {
    const res = await fetch('https://api.resend.com/emails/batch', { ...init, signal: AbortSignal.timeout(8_000) });
    if (res.status !== 429 || left <= 1) return res;
    const wait = Number(res.headers.get('retry-after') ?? 1);
    await sleep(Math.min(Number.isFinite(wait) ? wait : 1, 5) * 1000);
  }
}

export async function handleAdminNewsletter(method, route = '', body = {}, cookieHeader = '', env = process.env) {
  if (!requireAdmin(cookieHeader, env)) {
    return json(401, { ok: false, error: 'unauthorized' });
  }

  try {
    if (method === 'GET') {
      const subscribers = await listAll(env);
      return json(200, { ok: true, subscribers });
    }

    if (method === 'DELETE' && route) { 
      const id = parseInt(route, 10);
      const deleted = await remove(id, env);
      if (!deleted) return json(404, { ok: false, error: 'not_found' });
      return json(200, { ok: true });
    }

    if (method === 'POST' && route === 'broadcast') {
      const { subject, message, id } = body;
      if (!subject || !message) return json(400, { ok: false, error: 'missing_fields' });
      if (String(subject).length > LIMITS.subject || String(message).length > LIMITS.broadcast) {
        return json(422, { ok: false, error: 'too_long' });
      }
      // One id per send dialog: the mail service then ignores a repeated batch.
      const sendId = /^[\w-]{1,64}$/.test(id) ? id : '';

      // Addresses still waiting for their confirmation click get nothing.
      const subscribers = (await listAll(env)).filter((s) => s.confirmed_at !== null);
      if (!subscribers.length) return json(400, { ok: false, error: 'no_subscribers' });

      if (!env.RESEND_API_KEY) {
        console.log(`[admin-newsletter] demo-mode broadcast: "${subject}" to ${subscribers.length} subscribers.`);
        return json(200, { ok: true, demo: true, count: subscribers.length });
      }

      const emails = subscribers.map(s => s.email);
      // Resend allows batch sending, up to 100 at a time.
      const BATCH_SIZE = 50;
      let sentCount = 0;
      const failedAddresses = [];

      for (let i = 0; i < emails.length; i += BATCH_SIZE) {
        const batchEmails = emails.slice(i, i + BATCH_SIZE);
        const batchPayload = batchEmails.map((to) => {
          const link = unsubscribeUrl(to, env);
          return {
            from: env.CONTACT_FROM || 'Ecozyon Tech <onboarding@resend.dev>',
            to: [to],
            subject,
            ...(link
              ? {
                  text: `${message}\n\n—\nBültenden çıkmak için / Unsubscribe: ${link}`,
                  headers: { 'List-Unsubscribe': `<${link}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
                }
              : { text: message }),
          };
        });

        const payload = JSON.stringify(batchPayload);
        // One refused batch must not be counted as sent, nor stop the others.
        try {
          const res = await postBatch({
            method: 'POST',
            headers: {
              Authorization: `Bearer ${env.RESEND_API_KEY}`,
              'Content-Type': 'application/json',
              ...(sendId ? { 'Idempotency-Key': `${sendId}/${hash(payload)}` } : {}),
            },
            body: payload,
          });
          if (res.ok) {
            sentCount += batchEmails.length;
          } else {
            failedAddresses.push(...batchEmails);
            console.error(`[admin-newsletter] Resend refused a batch: ${res.status}`);
          }
        } catch (err) {
          failedAddresses.push(...batchEmails);
          console.error('[admin-newsletter] batch failed', err);
        }
      }

      if (!sentCount) return json(502, { ok: false, error: 'delivery_failed' });
      const failed = failedAddresses.length;
      return json(200, { ok: true, count: sentCount, ...(failed ? { failed, failedAddresses } : {}) });
    }

    return json(405, { ok: false, error: 'method_not_allowed' });
  } catch (err) {
    console.error('[admin-newsletter] error', err);
    return json(500, { ok: false, error: 'internal_error' });
  }
}
