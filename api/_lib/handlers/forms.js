// Pure, framework-neutral form processing — shared by the Vercel functions
// and the Vite dev middleware, and unit-tested directly.
import { createContact } from '../db/contacts.db.js';
import { createApplication } from '../db/careers.db.js';
import { addSubscriber } from '../db/newsletter.db.js';
import { isConfigured, recordAttempt } from '../db/login-attempts.db.js';
import { confirmToken, confirmUrl } from './unsubscribe.js';
import { LIMITS } from '../../../src/core/config/formLimits.js';

const EMAIL_RE = /^[\w.+-]+@[\w-]+\.[\w.-]+$/;

const clamp = (v, max) => (typeof v === 'string' ? v : '').trim().slice(0, max);

function json(status, body) {
  return { status, body };
}

// ── Rate limiting ──────────────────────────────────────────────────────────
// Sliding window per caller. With a database `limit` counts across instances;
// otherwise `checkRate` counts in this instance's memory, which is best-effort.
// Either way a caller who cycles addresses gets through.
export const WINDOWS = {
  contact:    { ms: 60_000, max: 5 },
  newsletter: { ms: 60_000, max: 3 },
  apply:      { ms: 60_000, max: 3 },
  login:      { ms: 15 * 60_000, max: 5 }, // admin sign-in attempts
  confirm:    { ms: 15 * 60_000, max: 2 }, // confirmation mails to one address
  vitals:     { ms: 60_000, max: 60 },
  telemetry:  { ms: 60_000, max: 60 },
};
const HITS = new Map(); // key: `${kind}:${ip}` → array of timestamps

// Drop keys whose every timestamp has expired. Run occasionally so the Map
// doesn't grow unbounded with one-shot IPs over a long-lived instance (each
// checkRate only prunes its own key, never the abandoned ones).
let _sweepCounter = 0;
function sweepExpired(now) {
  for (const [key, arr] of HITS) {
    const ms = WINDOWS[key.slice(0, key.indexOf(':'))]?.ms ?? 60_000;
    if (!arr.some((t) => now - t < ms)) HITS.delete(key);
  }
}

export function checkRate(kind, ip, now = Date.now()) {
  const cfg = WINDOWS[kind];
  if (!cfg || !ip) return { ok: true };
  if (++_sweepCounter >= 1000) {
    _sweepCounter = 0;
    sweepExpired(now);
  }
  const key = `${kind}:${ip}`;
  const arr = (HITS.get(key) || []).filter((t) => now - t < cfg.ms);
  if (arr.length >= cfg.max) {
    return { ok: false, retryAfterMs: cfg.ms - (now - arr[0]) };
  }
  arr.push(now);
  HITS.set(key, arr);
  return { ok: true };
}

export function _resetRateLimits() {
  HITS.clear(); // test-only helper, exported for unit tests
}

export const ipOf = (req) =>
  (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
  req.socket?.remoteAddress ||
  '';

/**
 * checkRate, counted in the database when there is one. A database failure falls
 * back to memory, so it can neither lift the limit nor block everyone.
 */
export async function limit(kind, caller, env = process.env) {
  if (caller && isConfigured(env)) {
    try {
      return await withTimeout(recordAttempt(`${kind}:${caller}`, WINDOWS[kind], env), 3_000);
    } catch (err) {
      console.error(`[rate:${kind}] store failed`, err);
    }
  }
  return checkRate(kind, caller);
}

/**
 * Validate + normalize a contact submission.
 * Honeypot: a non-empty `company_website` means a bot — we pretend success.
 */
export function processContact(input = {}) {
  if (input.company_website) return json(200, { ok: true }); // silent honeypot

  const name = clamp(input.name, LIMITS.name);
  const company = clamp(input.company, LIMITS.company);
  const email = clamp(input.email, LIMITS.email);
  const message = clamp(input.message, LIMITS.message);
  const purpose = clamp(input.purpose, LIMITS.purpose);

  const errors = {};
  if (name.length < 2) errors.name = 'required';
  if (company.length < 1) errors.company = 'required';
  if (!EMAIL_RE.test(email)) errors.email = 'invalid';

  if (Object.keys(errors).length) {
    return json(422, { ok: false, errors });
  }
  return json(200, {
    ok: true,
    data: { name, company, email, message, purpose },
  });
}

/** Validate + normalize a job application. `role` is the position applied for. */
export function processApply(input = {}) {
  if (input.company_website) return json(200, { ok: true }); // silent honeypot

  const name = clamp(input.name, LIMITS.name);
  const email = clamp(input.email, LIMITS.email);
  const role = clamp(input.role, LIMITS.role);
  const note = clamp(input.note, LIMITS.message);

  const errors = {};
  if (name.length < 2) errors.name = 'required';
  if (!EMAIL_RE.test(email)) errors.email = 'invalid';
  if (role.length < 1) errors.role = 'required';

  if (Object.keys(errors).length) {
    return json(422, { ok: false, errors });
  }
  return json(200, { ok: true, data: { name, email, role, note } });
}

/** Validate a newsletter subscription. */
export function processNewsletter(input = {}) {
  if (input.company_website) return json(200, { ok: true });
  const email = clamp(input.email, LIMITS.email);
  if (!EMAIL_RE.test(email)) {
    return json(422, { ok: false, errors: { email: 'invalid' } });
  }
  return json(200, { ok: true, data: { email } });
}

/**
 * Email the submission to the team via Resend. Needs both RESEND_API_KEY and
 * CONTACT_TO; without them it only logs and reports `delivered: false`.
 */
export async function deliver(kind, data, env = process.env) {
  if (!env.RESEND_API_KEY || !env.CONTACT_TO) {
    console.log(`[forms:${kind}] no email sent (RESEND_API_KEY or CONTACT_TO missing)`);
    return { delivered: false, demo: true };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.CONTACT_FROM || 'Ecozyon Site <onboarding@resend.dev>',
      to: env.CONTACT_TO,
      subject: `[Ecozyon] ${kind} — ${data.email}`,
      text: JSON.stringify(data, null, 2),
    }),
  });
  if (!res.ok) console.error(`[forms:${kind}] Resend refused the email: ${res.status}`);
  return { delivered: res.ok, demo: false };
}

// A database or mail service that hangs must not keep the visitor waiting until
// the platform kills the request.
const TIMEOUT_MS = 8_000;
function withTimeout(promise, ms = TIMEOUT_MS) {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

// Each returns null when no database is configured and throws when saving fails.
const SAVE = {
  contact: createContact,
  apply: createApplication,
  newsletter: (data, env) => addSubscriber(data.email, env),
};

// Double opt-in needs somewhere to keep the pending address, a verified sender
// (the test sender only reaches the account owner) and a secret for the link.
const needsConfirmation = (env) =>
  Boolean(env.DATABASE_URL && env.RESEND_API_KEY && env.CONTACT_FROM && confirmToken('x', env));

// True when the visitor can be told to check their inbox. The answer is the same
// for an address already on the list, so the form does not reveal who is.
async function subscribePending(email, env) {
  const row = await addSubscriber(email, env, { pending: true });
  if (row?.confirmed) return true;
  // Caps how often one inbox can be mailed by someone typing its address.
  if (!(await limit('confirm', email, env)).ok) return true;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.CONTACT_FROM,
      to: email,
      subject: 'Bülten aboneliğini onayla / Confirm your subscription',
      text: `Aboneliği tamamlamak için bağlantıyı aç / Open this link to finish subscribing:\n${confirmUrl(email, env)}\n\nBu isteği sen yapmadıysan bir şey yapman gerekmez. / If you did not ask for this, ignore it.`,
    }),
  });
  if (!res.ok) console.error(`[forms:newsletter] Resend refused the confirmation: ${res.status}`);
  return res.ok;
}

/**
 * Shared HTTP entry used by both the Vercel adapter and the dev middleware.
 * Answers ok only when the submission was saved or emailed; otherwise 503, so a
 * visitor is never told "we got it" about something that was lost. FORMS_DEMO=1
 * (set by the Vite dev/preview middleware, never in production) skips that check.
 */
export async function handle(kind, method, body, env, ip) {
  if (method !== 'POST') {
    return json(405, { ok: false, error: 'method_not_allowed' });
  }
  const rate = await limit(kind, ip, env);
  if (!rate.ok) {
    return json(429, {
      ok: false,
      error: 'rate_limited',
      retryAfterMs: rate.retryAfterMs,
    });
  }
  const process =
    kind === 'contact' ? processContact : kind === 'apply' ? processApply : processNewsletter;
  const result = process(body || {});
  if (result.status === 200 && result.body.data) {
    const { data } = result.body;
    if (kind === 'newsletter' && needsConfirmation(env)) {
      try {
        if (await withTimeout(subscribePending(data.email, env))) {
          return json(200, { ...result.body, confirm: true });
        }
      } catch (err) {
        console.error('[forms:newsletter] confirmation error', err);
      }
      return json(503, { ok: false, error: 'not_saved' });
    }
    let saved = false;
    let sent = false;
    let known = false; // an address already on the list: the team has been told
    // Separate try blocks: a database failure must not stop the email.
    try {
      const row = await withTimeout(SAVE[kind](data, env));
      saved = row !== null;
      known = Boolean(row?.existing);
    } catch (err) {
      console.error(`[forms:${kind}] save error`, err);
    }
    if (!known) {
      try {
        sent = (await withTimeout(deliver(kind, data, env))).delivered;
      } catch (err) {
        console.error(`[forms:${kind}] delivery error`, err);
      }
    }
    if (!saved && !sent && env.FORMS_DEMO !== '1') {
      return json(503, { ok: false, error: 'not_saved' });
    }
  }
  return result;
}
