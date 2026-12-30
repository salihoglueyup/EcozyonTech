// Public endpoints: nothing personal in the logs, shared rate limits, newsletter
// confirmation, retention, and safe structured data.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handle, _resetRateLimits } from './handlers/forms.js';
import { handleConfirm, confirmToken, unsubscribeToken } from './handlers/unsubscribe.js';
import { handleAdminNewsletter } from './handlers/admin-newsletter.js';
import { handleVitals } from './handlers/vitals.js';
import { handleEvent } from './handlers/telemetry.js';
import { createSession, COOKIE_NAME } from './auth/session.js';
import { retentionCutoff } from './db/retention.js';
import * as contacts from './db/contacts.db.js';
import * as careers from './db/careers.db.js';
import { ldScript } from '../../src/core/lib/jsonld.js';

const db = vi.hoisted(() => ({ queries: [], attempts: [], subscribers: [] }));

vi.mock('@neondatabase/serverless', () => ({
  neon: () => async (strings, ...values) => {
    const text = strings.join('?').trim();
    db.queries.push({ text, values });
    if (/^INSERT INTO login_attempts/.test(text)) db.attempts.push({ key: values[0], at: values[1] });
    if (/^DELETE FROM login_attempts/.test(text)) db.attempts = db.attempts.filter((r) => r.at > values[0]);
    if (/^SELECT at FROM login_attempts/.test(text)) {
      return db.attempts.filter((r) => r.key === values[0] && r.at > values[1]).slice(0, values[2]);
    }
    const byEmail = (email) => db.subscribers.find((s) => s.email === email);
    if (/^INSERT INTO newsletter_subscribers/.test(text)) {
      if (byEmail(values[0])) return [];
      db.subscribers.push({ id: db.subscribers.length + 1, email: values[0], confirmed_at: values[1] });
      return [{ id: db.subscribers.length }];
    }
    if (/^SELECT confirmed_at/.test(text)) return byEmail(values[0]) ? [byEmail(values[0])] : [];
    if (/^UPDATE newsletter_subscribers/.test(text)) {
      const row = byEmail(values[0]);
      if (!row) return [];
      row.confirmed_at ??= new Date().toISOString();
      return [{ id: row.id }];
    }
    if (/^SELECT id, email.*FROM newsletter_subscribers/s.test(text)) return db.subscribers;
    if (/^INSERT/.test(text)) return [{ id: 1 }];
    return [];
  },
}));

const DB = 'postgres://fake.invalid/db';
const secretEnv = {
  SESSION_SECRET: 'test-only-session-secret-0123456789abcdef',
  ADMIN_EMAIL: 'owner@example.test',
};
const optIn = {
  ...secretEnv,
  DATABASE_URL: DB,
  RESEND_API_KEY: 'test-only-key',
  CONTACT_FROM: 'Site <hello@example.test>',
};
const reader = 'reader@example.test';
const person = { name: 'Test Person', company: 'Test Co', email: reader, message: 'private words' };
let fetchMock;

beforeEach(() => {
  db.queries = [];
  db.attempts = [];
  db.subscribers = [];
  _resetRateLimits();
  vi.restoreAllMocks();
  fetchMock = vi.fn(async () => ({ ok: true }));
  vi.stubGlobal('fetch', fetchMock);
});

describe('logs', () => {
  it('never contain what a visitor typed', async () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const demo = { FORMS_DEMO: '1' };
    await handle('contact', 'POST', person, demo, '203.0.113.1');
    await handle('apply', 'POST', { ...person, role: 'Engineer' }, demo, '203.0.113.1');
    await handle('newsletter', 'POST', { email: reader }, demo, '203.0.113.1');
    const logged = JSON.stringify(spy.mock.calls);
    for (const secret of [reader, 'Test Person', 'private words']) {
      expect(logged).not.toContain(secret);
    }
  });
});

describe('shared rate limit', () => {
  const env = { DATABASE_URL: DB };
  const send = (ip) => handle('contact', 'POST', person, env, ip);

  it('holds across instances and stores no raw address', async () => {
    for (let i = 0; i < 5; i++) expect((await send('203.0.113.2')).status).toBe(200);
    _resetRateLimits(); // a fresh serverless instance
    expect((await send('203.0.113.2')).status).toBe(429);
    expect(JSON.stringify(db.attempts)).not.toContain('203.0.113.2');
  });

  it('does not erase sign-in attempts that are still inside their window', async () => {
    const twoMinutesAgo = new Date(Date.now() - 120_000).toISOString();
    db.attempts = [{ key: 'login-key', at: twoMinutesAgo }];
    await send('203.0.113.3');
    expect(db.attempts.some((r) => r.key === 'login-key')).toBe(true);
  });

  it.each([
    ['vitals', (ip) => handleVitals('POST', { name: 'LCP', value: 1 }, {}, ip)],
    ['telemetry', (ip) => handleEvent('POST', { name: 'view' }, {}, ip)],
  ])('caps %s beacons per address', async (_, beacon) => {
    for (let i = 0; i < 60; i++) expect((await beacon('203.0.113.4')).status).toBe(204);
    expect((await beacon('203.0.113.4')).status).toBe(429);
    expect((await beacon('203.0.113.5')).status).toBe(204);
  });
});

describe('newsletter confirmation', () => {
  const subscribe = (env = optIn, ip = '203.0.113.6') =>
    handle('newsletter', 'POST', { email: reader }, env, ip);
  const mails = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body));
  const cookie = `${COOKIE_NAME}=${createSession(secretEnv.ADMIN_EMAIL, secretEnv)}`;
  const broadcast = () =>
    handleAdminNewsletter('POST', 'broadcast', { subject: 's', message: 'm' }, cookie, optIn);

  it('leaves the address pending and mails only a confirmation link to it', async () => {
    const res = await subscribe();
    expect(res.status).toBe(200);
    expect(res.body.confirm).toBe(true);
    expect(db.subscribers[0].confirmed_at).toBeNull();
    expect(mails()).toHaveLength(1);
    expect(mails()[0].to).toBe(reader);
    expect(mails()[0].text).toContain('/api/newsletter?confirm=');
  });

  it('broadcasts to nobody until the link is used', async () => {
    await subscribe();
    expect((await broadcast()).body.error).toBe('no_subscribers');
    const token = confirmToken(reader, optIn);
    expect((await handleConfirm('GET', token, optIn)).status).toBe(200);
    expect(db.subscribers[0].confirmed_at).toBeNull(); // mail scanners follow links
    expect((await handleConfirm('POST', token, optIn)).status).toBe(200);
    expect((await broadcast()).body.count).toBe(1);
  });

  it('refuses a forged link, and an unsubscribe token is not a confirmation', async () => {
    await subscribe();
    for (const token of ['x.y', unsubscribeToken(reader, optIn)]) {
      expect((await handleConfirm('POST', token, optIn)).status).toBe(400);
    }
    expect(db.subscribers[0].confirmed_at).toBeNull();
  });

  it('answers the same for a known address and does not mail it again', async () => {
    db.subscribers = [{ id: 1, email: reader, confirmed_at: '2026-01-01T00:00:00.000Z' }];
    const res = await subscribe();
    expect(res.body.confirm).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stops repeating the confirmation mail to one address', async () => {
    for (let i = 0; i < 4; i++) await subscribe(optIn, `203.0.113.${10 + i}`);
    expect(mails()).toHaveLength(2);
  });

  it('reports failure when the confirmation mail is refused', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockResolvedValue({ ok: false, status: 403 });
    expect((await subscribe()).status).toBe(503);
  });

  it('stays single step without a verified sender', async () => {
    const env = { ...optIn };
    delete env.CONTACT_FROM;
    const res = await subscribe(env);
    expect(res.body.confirm).toBeUndefined();
    expect(db.subscribers[0].confirmed_at).not.toBeNull();
  });
});

describe('retention', () => {
  const purges = () => db.queries.filter((q) => /^DELETE FROM (contacts|job_applications) WHERE created_at/.test(q.text));

  it('only accepts a positive whole number of days', () => {
    const now = Date.parse('2026-03-01T00:00:00.000Z');
    expect(retentionCutoff({ DATA_RETENTION_DAYS: '30' }, now)).toBe('2026-01-30T00:00:00.000Z');
    for (const value of [undefined, '', '0', '-1', '1.5', 'soon']) {
      expect(retentionCutoff({ DATA_RETENTION_DAYS: value }, now)).toBeNull();
    }
  });

  it('deletes nothing unless it is configured', async () => {
    const env = { DATABASE_URL: DB };
    await contacts.listAll(env);
    await careers.listAll(env);
    expect(purges()).toEqual([]);
  });

  it('clears old messages and applications when configured', async () => {
    const env = { DATABASE_URL: DB, DATA_RETENTION_DAYS: '90' };
    await contacts.listAll(env);
    await careers.listAll(env);
    await contacts.createContact(person, env);
    expect(purges()).toHaveLength(3);
  });
});

describe('structured data', () => {
  it('cannot close its script tag', () => {
    const html = ldScript({ headline: '</script><img src=x>' });
    expect(html.match(/<\/script>/gi)).toHaveLength(1);
    expect(JSON.parse(html.replace(/^<script[^>]*>|<\/script>$/gi, '')).headline).toBe('</script><img src=x>');
  });
});
