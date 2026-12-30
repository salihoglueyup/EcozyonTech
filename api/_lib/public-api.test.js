// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { handlePosts, _forgetSchema as forgetPosts } from './db/posts.db.js';
import { handleJobs, _forgetSchema as forgetJobs } from './db/jobs.db.js';
import { handle, deliver, _resetRateLimits } from './handlers/forms.js';
import { forwardVitals } from './handlers/vitals.js';
import { forwardEvent } from './handlers/telemetry.js';
import { publishToLinkedIn } from './handlers/social.js';
import { firePublishSideEffects } from './handlers/admin-posts.js';
import postsApi from '../posts.js';
import jobsApi from '../jobs.js';

const { sql } = vi.hoisted(() => ({ sql: vi.fn() }));
vi.mock('@neondatabase/serverless', () => ({ neon: () => sql }));

const env = { DATABASE_URL: 'postgres://test' };
const statements = () => sql.mock.calls.map(([strings]) => strings.join('?'));
const creates = () => statements().filter((s) => s.includes('CREATE TABLE')).length;

beforeEach(() => {
  sql.mockReset();
  sql.mockResolvedValue([]);
  forgetPosts();
  forgetJobs();
  _resetRateLimits();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('public reads', () => {
  it('list nothing, uncached, when the posts cannot be read', async () => {
    sql.mockRejectedValue(new Error('down'));
    const res = await handlePosts('GET', {}, '', env);
    expect(res).toMatchObject({ status: 200, body: { ok: true, posts: [] } });
    expect(res.headers['Cache-Control']).toBe('no-store');
  });

  it('answer 503, not 404, for one post when the database is down', async () => {
    sql.mockRejectedValue(new Error('down'));
    const res = await handlePosts('GET', { slug: 'x' }, '', env);
    expect(res).toMatchObject({ status: 503, body: { ok: false, error: 'unavailable' } });
  });

  it('set the tables up once per instance, not on every visit', async () => {
    await handlePosts('GET', {}, '', env);
    await handlePosts('GET', {}, '', env);
    expect(creates()).toBe(1);
    sql.mockClear();
    await handleJobs('GET', env);
    await handleJobs('GET', env);
    expect(creates()).toBe(1);
  });

  it('try the set-up again after it failed', async () => {
    sql.mockRejectedValueOnce(new Error('down'));
    await handleJobs('GET', env);
    await handleJobs('GET', env);
    expect(creates()).toBe(2);
  });

  it('may be kept by the CDN, except a preview', async () => {
    const shared = 'public, s-maxage=60, stale-while-revalidate=600';
    expect((await handlePosts('GET', {}, '', env)).headers['Cache-Control']).toBe(shared);
    expect((await handleJobs('GET', env)).headers['Cache-Control']).toBe(shared);
    const preview = await handlePosts('GET', { preview: 'true' }, '', env);
    expect(preview.headers['Cache-Control']).toBe('no-store');
  });

  it('send the cache header from the Vercel functions', async () => {
    const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
    vi.stubEnv('DATABASE_URL', env.DATABASE_URL);
    await postsApi({ method: 'GET', query: {}, headers: {} }, res);
    await jobsApi({ method: 'GET', headers: {} }, res);
    expect(res.setHeader).toHaveBeenCalledTimes(2);
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', expect.stringContaining('s-maxage'));
  });
});

describe('outgoing calls', () => {
  it('all give up after a while', async () => {
    const fetch = vi.fn(async () => ({ ok: true, status: 200 }));
    vi.stubGlobal('fetch', fetch);
    await forwardVitals({}, { VITALS_WEBHOOK_URL: 'https://x.test' });
    await forwardEvent({}, { TELEMETRY_WEBHOOK_URL: 'https://x.test' });
    await deliver('contact', { email: 'a@example.com' }, { RESEND_API_KEY: 'k', CONTACT_TO: 't@example.com' });
    await publishToLinkedIn({ slug: 'a' }, { LINKEDIN_ACCESS_TOKEN: 't', LINKEDIN_AUTHOR_URN: 'u' }, fetch);
    await firePublishSideEffects({ slug: 'a' }, { DEPLOY_HOOK_URL: 'https://x.test' }, fetch);
    expect(fetch).toHaveBeenCalledTimes(5);
    for (const [url, init] of fetch.mock.calls) expect(init.signal, url).toBeInstanceOf(AbortSignal);
  });
});

describe('form submissions', () => {
  it('rejects a body that is not an object', async () => {
    for (const body of ['name=a', 7, ['a'], true]) {
      _resetRateLimits();
      expect((await handle('contact', 'POST', body, {}, '1.1.1.1')).status).toBe(422);
    }
  });

  it('does not mail the team about an address that is already on the list', async () => {
    const fetch = vi.fn(async () => ({ ok: true }));
    vi.stubGlobal('fetch', fetch);
    const mail = { ...env, RESEND_API_KEY: 'k', CONTACT_TO: 't@example.com' };
    // The insert returns no row: the address was there already.
    const res = await handle('newsletter', 'POST', { email: 'a@example.com' }, mail, '1.1.1.1');
    expect(res.status).toBe(200);
    expect(fetch).not.toHaveBeenCalledWith('https://api.resend.com/emails', expect.anything());
  });
});
