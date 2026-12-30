// Admin handlers + DB modules against a fake Neon client. No network: both the
// database and Resend are stubbed.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createSession, COOKIE_NAME } from './auth/session.js';
import { handleAdminJobs, handleAdminJob, firePublishSideEffects } from './handlers/admin-jobs.js';
import { handleAdminCareers } from './handlers/admin-careers.js';
import { handleAdminContacts } from './handlers/admin-contacts.js';
import { handleAdminNewsletter } from './handlers/admin-newsletter.js';
import { handleUnsubscribe, unsubscribeToken } from './handlers/unsubscribe.js';
import * as jobs from './db/jobs.db.js';
import * as careers from './db/careers.db.js';
import * as contacts from './db/contacts.db.js';
import * as newsletter from './db/newsletter.db.js';

const db = vi.hoisted(() => ({ rows: [], queries: [], error: null }));

vi.mock('@neondatabase/serverless', () => ({
  neon: () => async (strings, ...values) => {
    const text = strings.join('?');
    db.queries.push({ text, values });
    if (/CREATE|ALTER/.test(text)) return [];
    if (db.error) throw db.error;
    return db.rows;
  },
}));

const env = {
  DATABASE_URL: 'postgres://fake.invalid/db',
  SESSION_SECRET: 'test-only-session-secret-0123456789abcdef',
  ADMIN_EMAIL: 'owner@example.test',
};
const mailEnv = { ...env, RESEND_API_KEY: 'test-only-key' };
const cookie = `${COOKIE_NAME}=${createSession(env.ADMIN_EMAIL, env)}`;

const validJob = {
  slug: 'test-engineer',
  status: 'draft',
  title: { tr: 'Test Mühendisi', en: 'Test Engineer' },
  desc: { tr: 'açıklama', en: 'description' },
  responsibilities: { tr: ['a', ''], en: ['b'] },
};

let fetchMock;
beforeEach(() => {
  db.rows = [];
  db.queries = [];
  db.error = null;
  fetchMock = vi.fn(async () => ({ ok: true }));
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sent = (i = 0) => JSON.parse(fetchMock.mock.calls[i][1].body);

describe.each([
  ['careers', careers],
  ['contacts', contacts],
  ['newsletter', newsletter],
])('%s db module', (_name, mod) => {
  it('is inert without a database', async () => {
    expect(await mod.ensureSchema({})).toBe(false);
    expect(await mod.listAll({})).toEqual([]);
    await expect(mod.remove(1, {})).rejects.toThrow('db_unconfigured');
    expect(db.queries).toEqual([]);
  });

  it('lists and removes rows', async () => {
    db.rows = [{ id: 7 }];
    expect(await mod.ensureSchema(env)).toBe(true);
    expect(await mod.listAll(env)).toEqual([{ id: 7 }]);
    expect(await mod.remove(7, env)).toBe(true);
    db.rows = [];
    expect(await mod.remove(8, env)).toBe(false);
  });
});

describe('inserts and status updates', () => {
  const person = { name: 'Ada', email: 'ada@example.test', role: 'QA', purpose: 'demo', company: 'X' };

  it('skips inserts without a database', async () => {
    expect(await careers.createApplication(person, {})).toBeNull();
    expect(await contacts.createContact(person, {})).toBeNull();
    expect(await newsletter.addSubscriber(person.email, {})).toBeNull();
    expect(await careers.updateStatus(1, 'hired', {})).toBeNull();
    expect(await contacts.updateStatus(1, 'read', {})).toBeNull();
  });

  it('passes user input as query parameters, never as SQL text', async () => {
    db.rows = [{ id: 1 }];
    await careers.createApplication(person, env);
    await contacts.createContact(person, env);
    await newsletter.addSubscriber(person.email, env);
    const inserts = db.queries.filter((q) => q.text.includes('INSERT'));
    expect(inserts).toHaveLength(3);
    for (const q of inserts) {
      expect(q.values).toContain(person.email);
      expect(q.text).not.toContain(person.email);
    }
  });

  it('throws when the subscriber insert fails', async () => {
    db.error = new Error('boom');
    await expect(newsletter.addSubscriber(person.email, env)).rejects.toThrow('boom');
  });
});

describe('jobs store', () => {
  it('maps missing columns to empty bilingual fields', () => {
    const job = jobs.mapRow({ id: 1, slug: 's', status: 'draft' });
    expect(job.title).toEqual({ tr: '', en: '' });
    expect(job.requirements).toEqual({ tr: [], en: [] });
  });

  it('validates input and drops blank list items', () => {
    expect(jobs.validateJob().ok).toBe(false);
    expect(jobs.validateJob({ ...validJob, status: 'live' }).errors.status).toBe('invalid');
    expect(jobs.validateJob(validJob).data.responsibilities).toEqual({ tr: ['a'], en: ['b'] });
  });

  it('refuses writes without a database', async () => {
    await expect(jobs.create(validJob, {})).rejects.toThrow('db_unconfigured');
    await expect(jobs.update(1, validJob, {})).rejects.toThrow('db_unconfigured');
    await expect(jobs.remove(1, {})).rejects.toThrow('db_unconfigured');
    expect(await jobs.listAll({})).toEqual([]);
    expect(await jobs.ensureSchema({})).toBe(false);
  });

  it('serves published jobs publicly and only on GET', async () => {
    db.rows = [{ id: 1, slug: 'a', status: 'published' }];
    const r = await jobs.handleJobs('GET', env);
    expect(r.body.jobs.map((j) => j.slug)).toEqual(['a']);
    expect((await jobs.handleJobs('POST', env)).status).toBe(405);
  });

  it('falls back to an empty public list when the database fails', async () => {
    db.error = new Error('down');
    expect(await jobs.handleJobs('GET', env)).toMatchObject({ status: 200, body: { ok: true, jobs: [] } });
  });
});

describe('admin jobs handler', () => {
  const row = { id: 1, slug: 'test-engineer', status: 'draft' };

  it('lists, creates, updates and deletes', async () => {
    db.rows = [row];
    expect((await handleAdminJobs('GET', null, cookie, env)).body.jobs).toHaveLength(1);
    expect((await handleAdminJobs('POST', validJob, cookie, env)).status).toBe(201);
    expect((await handleAdminJob('PUT', 1, validJob, cookie, env)).status).toBe(200);
    expect((await handleAdminJob('DELETE', 1, null, cookie, env)).status).toBe(200);
  });

  it('reports invalid input, missing rows and wrong methods', async () => {
    expect((await handleAdminJobs('POST', null, cookie, env)).status).toBe(422);
    expect((await handleAdminJob('PUT', 9, validJob, cookie, env)).status).toBe(404);
    expect((await handleAdminJob('DELETE', 9, null, cookie, env)).status).toBe(404);
    expect((await handleAdminJobs('PATCH', null, cookie, env)).status).toBe(405);
    expect((await handleAdminJob('PATCH', 1, null, cookie, env)).status).toBe(405);
    expect((await handleAdminJob('PUT', 1, validJob, '', env)).status).toBe(401);
  });

  it('turns database errors into 503', async () => {
    db.error = new Error('down');
    expect((await handleAdminJobs('POST', validJob, cookie, env)).status).toBe(503);
    expect((await handleAdminJob('PUT', 1, validJob, cookie, env)).status).toBe(503);
    expect((await handleAdminJob('DELETE', 1, null, cookie, env)).status).toBe(503);
  });

  it('fires the deploy hook only for published jobs', async () => {
    const hookEnv = { ...env, DEPLOY_HOOK_URL: 'https://hook.invalid' };
    db.rows = [row];
    await handleAdminJobs('POST', validJob, cookie, hookEnv);
    expect(fetchMock).not.toHaveBeenCalled();
    db.rows = [{ ...row, status: 'published' }];
    const r = await handleAdminJobs('POST', validJob, cookie, hookEnv);
    expect(r.body.published).toEqual({ deploy: true });
    const failing = async () => {
      throw new Error('offline');
    };
    expect(await firePublishSideEffects(row, hookEnv, failing)).toEqual({ deploy: false });
  });
});

describe('admin careers handler', () => {
  const body = { email: 'ada@example.test', name: 'Ada', role: 'QA' };

  const row = { id: 1, name: 'Ada', email: 'ada@example.test', role: 'QA' };
  const put = (patch, e = mailEnv) => handleAdminCareers('PUT', '1', patch, cookie, e);

  it.each(['interview', 'rejected', 'hired'])('mails the stored applicant on %s when asked', async (status) => {
    db.rows = [row];
    const r = await put({ status, notify: true, email: 'someone-else@example.test' });
    expect(r.body).toEqual({ ok: true, mailed: true });
    expect(sent().to).toBe(row.email);
    expect(sent().subject).toContain('QA');
  });

  it('sends nothing unless asked, for other statuses, or without a mail key', async () => {
    db.rows = [row];
    await put({ status: 'hired' });
    await put({ status: 'hired', notify: 'true' });
    await put({ status: 'reviewing', notify: true });
    const r = await put({ status: 'hired', notify: true }, env);
    expect(r.body).toEqual({ ok: true, mailed: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the status change and says so when the mail fails', async () => {
    db.rows = [row];
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    expect((await put({ status: 'hired', notify: true })).body).toEqual({ ok: true, mailed: false });
    fetchMock.mockResolvedValueOnce({ ok: false, status: 403 });
    expect((await put({ status: 'hired', notify: true })).body).toEqual({ ok: true, mailed: false });
  });

  it('lists, deletes and reports failures', async () => {
    expect((await handleAdminCareers('PUT', '9', body, cookie, env)).status).toBe(404);
    expect((await handleAdminCareers('DELETE', '9', {}, cookie, env)).status).toBe(404);
    db.rows = [{ id: 1 }];
    expect((await handleAdminCareers('GET', '', {}, cookie, env)).body.careers).toHaveLength(1);
    expect((await handleAdminCareers('DELETE', '1', {}, cookie, env)).status).toBe(200);
    expect((await handleAdminCareers('PATCH', '', {}, cookie, env)).status).toBe(405);
    db.error = new Error('down');
    expect((await handleAdminCareers('GET', '', {}, cookie, env)).status).toBe(500);
  });
});

describe('admin contacts handler', () => {
  const reply = { email: 'ada@example.test', message: 'hello' };
  const resolved = () => db.queries.some((q) => q.values.includes('resolved'));

  it('marks, lists and deletes', async () => {
    expect((await handleAdminContacts('PUT', '9', {}, cookie, env)).status).toBe(404);
    expect((await handleAdminContacts('DELETE', '9', {}, cookie, env)).status).toBe(404);
    db.rows = [{ id: 1 }];
    expect((await handleAdminContacts('GET', '', {}, cookie, env)).body.contacts).toHaveLength(1);
    expect((await handleAdminContacts('PUT', '1', {}, cookie, env)).status).toBe(200);
    expect((await handleAdminContacts('DELETE', '1', {}, cookie, env)).status).toBe(200);
    expect((await handleAdminContacts('PATCH', '', {}, cookie, env)).status).toBe(405);
  });

  it('acks a reply in demo mode without sending', async () => {
    db.rows = [{ id: 1, email: reply.email }];
    const r = await handleAdminContacts('POST', '1/reply', reply, cookie, env);
    expect(r.body).toEqual({ ok: true, demo: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('resolves only when the mail is accepted', async () => {
    db.rows = [{ id: 1, email: reply.email }];
    fetchMock.mockResolvedValue({ ok: false });
    expect((await handleAdminContacts('POST', '1/reply', reply, cookie, mailEnv)).status).toBe(500);
    expect(resolved()).toBe(false);
    fetchMock.mockResolvedValue({ ok: true });
    expect((await handleAdminContacts('POST', '1/reply', reply, cookie, mailEnv)).status).toBe(200);
    expect(sent(1).to).toBe(reply.email);
    expect(resolved()).toBe(true);
  });

  it('500s when the database fails', async () => {
    db.error = new Error('down');
    expect((await handleAdminContacts('GET', '', {}, cookie, env)).status).toBe(500);
  });
});

describe('admin newsletter handler', () => {
  const mail = { subject: 'News', message: 'Body' };
  const broadcast = (body, e) => handleAdminNewsletter('POST', 'broadcast', body, cookie, e);

  it('lists and deletes', async () => {
    expect((await handleAdminNewsletter('DELETE', '9', {}, cookie, env)).status).toBe(404);
    db.rows = [{ id: 1 }];
    expect((await handleAdminNewsletter('GET', '', {}, cookie, env)).body.subscribers).toHaveLength(1);
    expect((await handleAdminNewsletter('DELETE', '1', {}, cookie, env)).status).toBe(200);
    expect((await handleAdminNewsletter('PATCH', '', {}, cookie, env)).status).toBe(405);
  });

  it('requires content and at least one subscriber', async () => {
    expect((await broadcast({}, env)).body.error).toBe('missing_fields');
    expect((await broadcast(mail, env)).body.error).toBe('no_subscribers');
  });

  it('acks in demo mode and batches real sends by 50', async () => {
    db.rows = Array.from({ length: 51 }, (_, i) => ({ email: `s${i}@example.test` }));
    expect((await broadcast(mail, env)).body).toEqual({ ok: true, demo: true, count: 51 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect((await broadcast(mail, mailEnv)).body).toEqual({ ok: true, count: 51 });
    expect(sent(0)).toHaveLength(50);
    expect(sent(1)).toHaveLength(1);
  });

  it('500s when the database fails', async () => {
    db.error = new Error('down');
    expect((await handleAdminNewsletter('GET', '', {}, cookie, env)).status).toBe(500);
  });
});

describe('newsletter delivery and unsubscribe', () => {
  const mail = { subject: 'News', message: 'Body' };
  const broadcast = (e) => handleAdminNewsletter('POST', 'broadcast', mail, cookie, e);
  const subscribers = (n) => Array.from({ length: n }, (_, i) => ({ email: `s${i}@example.test` }));

  it('reports a refused broadcast as a failure', async () => {
    db.rows = subscribers(2);
    fetchMock.mockResolvedValue({ ok: false, status: 403 });
    expect(await broadcast(mailEnv)).toEqual({ status: 502, body: { ok: false, error: 'delivery_failed' } });
  });

  it('counts only the accepted batches', async () => {
    db.rows = subscribers(51);
    fetchMock.mockResolvedValueOnce({ ok: true }).mockRejectedValueOnce(new Error('network'));
    expect((await broadcast(mailEnv)).body).toEqual({
      ok: true,
      count: 50,
      failed: 1,
      failedAddresses: ['s50@example.test'],
    });
  });

  it('gives every recipient their own unsubscribe link', async () => {
    db.rows = subscribers(2);
    await broadcast({ ...mailEnv, SITE_URL: 'https://site.test' });
    const [first, second] = sent(0);
    const link = `https://site.test/api/newsletter?unsubscribe=${unsubscribeToken('s0@example.test', env)}`;
    expect(first.text).toContain(link);
    expect(first.headers['List-Unsubscribe']).toBe(`<${link}>`);
    expect(second.text).not.toContain(link);
  });

  it('removes the address only on POST, and only with a genuine token', async () => {
    const token = unsubscribeToken('s0@example.test', env);
    const page = await handleUnsubscribe('GET', token, env);
    expect(page.status).toBe(200);
    expect(page.html).toContain('method="post"');
    expect(db.queries).toHaveLength(0);

    expect((await handleUnsubscribe('POST', token, env)).status).toBe(200);
    expect(db.queries.at(-1).text).toMatch(/DELETE FROM newsletter_subscribers WHERE email/);
    expect(db.queries.at(-1).values).toEqual(['s0@example.test']);

    const forged = `${Buffer.from('other@example.test').toString('base64url')}.${token.split('.')[1]}`;
    db.queries = [];
    expect((await handleUnsubscribe('POST', forged, env)).status).toBe(400);
    expect((await handleUnsubscribe('POST', '', env)).status).toBe(400);
    expect(db.queries).toHaveLength(0);
  });

  it('says so when the address could not be removed', async () => {
    db.error = new Error('down');
    const token = unsubscribeToken('s0@example.test', env);
    expect((await handleUnsubscribe('POST', token, env)).status).toBe(503);
  });
});
