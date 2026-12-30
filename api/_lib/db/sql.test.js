// @vitest-environment node
import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import { freshDatabase } from '../../../src/test/pg.js';
import * as posts from './posts.db.js';
import * as jobs from './jobs.db.js';
import * as contacts from './contacts.db.js';
import * as careers from './careers.db.js';
import * as newsletter from './newsletter.db.js';
import * as attempts from './login-attempts.db.js';
import * as state from './admin-state.db.js';

vi.mock('@neondatabase/serverless', async (importOriginal) =>
  (await import('../../../src/test/pg.js')).fakeNeon(await importOriginal()),
);

const env = { DATABASE_URL: 'postgres://test' };
const bi = (tr, en = tr) => ({ tr, en });
const post = (over = {}) => ({
  slug: 'ilk-yazi',
  status: 'published',
  date: '2026-01-15',
  title: bi('Başlık', 'Title'),
  excerpt: bi('Özet', 'Excerpt'),
  tag: bi('Etiket', 'Tag'),
  author: { name: 'Ada', role: bi('Editör', 'Editor') },
  terms: ['co2e'],
  body: { tr: [{ h: 'Giriş', id: 'giris' }, 'Metin "tırnaklı"'], en: ['Text'] },
  ...over,
});
const job = (over = {}) => ({
  slug: 'engineer',
  status: 'published',
  team: bi('Ekip'),
  type: bi('Tam'),
  location: bi('İstanbul'),
  level: bi('Orta'),
  title: bi('Mühendis'),
  desc: bi('Açıklama'),
  responsibilities: { tr: ['a'], en: ['b'] },
  requirements: { tr: [], en: [] },
  ...over,
});

let db;
let zone;
beforeAll(() => {
  // East of UTC is where a calendar date can slip to the day before.
  zone = process.env.TZ;
  process.env.TZ = 'Europe/Istanbul';
});
afterAll(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});
beforeEach(async () => {
  db = await freshDatabase();
});

describe('posts', () => {
  it('can be set up twice, then created, read, changed and removed', async () => {
    await posts.ensureSchema(env);
    await posts.ensureSchema(env);

    const made = await posts.create(post(), env);
    expect(made).toMatchObject(post());
    await posts.create(post({ slug: 'taslak', status: 'draft' }), env);

    expect((await posts.listAll(env)).map((p) => p.slug)).toEqual(['taslak', 'ilk-yazi']);
    expect((await posts.listPublished(env)).map((p) => p.slug)).toEqual(['ilk-yazi']);
    expect((await posts.getBySlug('ilk-yazi', env)).body).toEqual(post().body);
    expect(await posts.getBySlug('yok', env)).toBeNull();

    const changed = await posts.update(made.id, post({ date: '2026-03-01' }), env);
    expect(changed.date).toBe('2026-03-01');
    expect(await posts.update(9999, post(), env)).toBeNull();
    expect(await posts.remove(made.id, env)).toBe(true);
    expect(await posts.remove(made.id, env)).toBe(false);
  });

  it('keeps the calendar date it was given', async () => {
    await posts.ensureSchema(env);
    await posts.create(post(), env);
    expect((await posts.getBySlug('ilk-yazi', env)).date).toBe('2026-01-15');
    expect((await posts.listPublished(env))[0].date).toBe('2026-01-15');
    expect((await posts.listAll(env))[0].date).toBe('2026-01-15');
  });
});

describe('jobs', () => {
  it('can be set up twice, then created, read, changed and removed', async () => {
    await jobs.ensureSchema(env);
    await jobs.ensureSchema(env);
    const made = await jobs.create(job(), env);
    expect(made).toMatchObject(job());
    await jobs.create(job({ slug: 'draft', status: 'draft' }), env);
    expect(await jobs.listAll(env)).toHaveLength(2);
    expect((await jobs.listPublished(env)).map((j) => j.slug)).toEqual(['engineer']);
    expect((await jobs.update(made.id, job({ desc: bi('Yeni') }), env)).desc).toEqual(bi('Yeni'));
    expect(await jobs.remove(made.id, env)).toBe(true);
  });

  it('gives the public an empty list on a new database', async () => {
    expect(await jobs.handleJobs('GET', env)).toMatchObject({ status: 200, body: { ok: true, jobs: [] } });
  });
});

const age = (table, days) =>
  db.query(`UPDATE ${table} SET created_at = now() - make_interval(days => $1)`, [days]);

describe('contact messages', () => {
  const message = { name: 'Ada', email: 'ada@example.com', purpose: 'demo' };

  it('are stored, marked and removed', async () => {
    const { id } = await contacts.createContact(message, env);
    const [row] = await contacts.listAll(env);
    expect(row).toMatchObject({ ...message, status: 'unread', message: '' });
    expect(await contacts.updateStatus(id, 'read', env)).toEqual({ id });
    expect(await contacts.getById(id, env)).toEqual({ id, email: message.email });
    expect(await contacts.remove(id, env)).toBe(true);
    expect(await contacts.listAll(env)).toEqual([]);
  });

  it('are deleted once older than the retention period, and only then', async () => {
    await contacts.createContact(message, env);
    await age('contacts', 40);
    expect(await contacts.listAll(env)).toHaveLength(1);
    expect(await contacts.listAll({ ...env, DATA_RETENTION_DAYS: '60' })).toHaveLength(1);
    expect(await contacts.listAll({ ...env, DATA_RETENTION_DAYS: '30' })).toEqual([]);
  });
});

describe('job applications', () => {
  const application = { name: 'Ada', email: 'ada@example.com', role: 'engineer' };

  it('are stored, marked, expired and removed', async () => {
    const { id } = await careers.createApplication(application, env);
    expect(await careers.updateStatus(id, 'read', env)).toMatchObject({ id, role: 'engineer' });
    expect((await careers.listAll(env))[0]).toMatchObject({ ...application, status: 'read' });
    expect(await careers.remove(id, env)).toBe(true);

    await careers.createApplication(application, env);
    await age('job_applications', 40);
    expect(await careers.listAll({ ...env, DATA_RETENTION_DAYS: '30' })).toEqual([]);
  });
});

describe('newsletter', () => {
  const email = 'ada@example.com';

  it('counts the subscribers of the old table as confirmed', async () => {
    await db.exec(`CREATE TABLE newsletter_subscribers (
      id serial PRIMARY KEY, email text UNIQUE NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now())`);
    await db.query('INSERT INTO newsletter_subscribers (email) VALUES ($1)', [email]);
    await newsletter.ensureSchema(env);
    await newsletter.ensureSchema(env);
    expect((await newsletter.listAll(env))[0].confirmed_at).not.toBeNull();
    expect(await newsletter.addSubscriber(email, env, { pending: true })).toEqual({
      existing: true,
      confirmed: true,
    });
  });

  it('moves a sign-up from pending to confirmed', async () => {
    expect(await newsletter.addSubscriber(email, env, { pending: true })).toHaveProperty('id');
    expect((await newsletter.listAll(env))[0].confirmed_at).toBeNull();
    expect(await newsletter.addSubscriber(email, env, { pending: true })).toEqual({
      existing: true,
      confirmed: false,
    });
    expect(await newsletter.confirm(email, env)).toBe(true);
    const [{ confirmed_at: first }] = await newsletter.listAll(env);
    expect(first).not.toBeNull();
    await newsletter.confirm(email, env);
    expect((await newsletter.listAll(env))[0].confirmed_at).toEqual(first);
  });

  it('removes by id and by address', async () => {
    const { id } = await newsletter.addSubscriber(email, env);
    expect(await newsletter.remove(id, env)).toBe(true);
    await newsletter.addSubscriber(email, env);
    await newsletter.removeByEmail(email, env);
    expect(await newsletter.listAll(env)).toEqual([]);
    expect(await newsletter.confirm(email, env)).toBe(false);
  });
});

describe('sign-in attempts', () => {
  const limit = { ms: 60_000, max: 3 };
  const now = Date.UTC(2026, 0, 1);

  it('blocks after the limit and frees the caller when the window passes', async () => {
    for (let i = 0; i < 3; i += 1) {
      expect(await attempts.recordAttempt('1.1.1.1', limit, env, now + i)).toEqual({ ok: true });
    }
    const blocked = await attempts.recordAttempt('1.1.1.1', limit, env, now + 10);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
    expect(blocked.retryAfterMs).toBeLessThanOrEqual(limit.ms);
    expect((await attempts.recordAttempt('2.2.2.2', limit, env, now + 11)).ok).toBe(true);
    expect((await attempts.recordAttempt('1.1.1.1', limit, env, now + 120_000)).ok).toBe(true);
  });

  it('does not let parallel attempts slip past the limit', async () => {
    await attempts.recordAttempt('9.9.9.9', limit, env, now);
    const results = await Promise.all(
      [1, 2, 3, 4, 5].map((i) => attempts.recordAttempt('1.1.1.1', limit, env, now + i)),
    );
    expect(results.filter((r) => r.ok).length).toBeLessThanOrEqual(limit.max);
  });
});

describe('admin state', () => {
  it('only ever moves a number upwards', async () => {
    const big = Date.UTC(2026, 0, 1);
    expect(await state.read('signed_out_at', env)).toBe(0);
    expect(await state.raise('signed_out_at', big, env)).toBe(true);
    expect(await state.raise('signed_out_at', big, env)).toBe(false);
    expect(await state.raise('signed_out_at', big - 1, env)).toBe(false);
    expect(await state.read('signed_out_at', env)).toBe(big);
  });
});
