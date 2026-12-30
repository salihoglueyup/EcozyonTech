// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleAdminPosts, handleAdminPost, firePublishSideEffects } from './handlers/admin-posts.js';
import { handleAdminJob } from './handlers/admin-jobs.js';
import { validatePost, handlePosts, _forgetSchema } from './db/posts.db.js';
import * as posts from './db/posts.db.js';
import { createSession, COOKIE_NAME } from './auth/session.js';
import { freshDatabase } from '../../src/test/pg.js';
import { mergePosts, POSTS } from '../../src/core/data/posts.js';

vi.mock('@neondatabase/serverless', async (importOriginal) =>
  (await import('../../src/test/pg.js')).fakeNeon(await importOriginal()),
);

const env = { SESSION_SECRET: 'test-only-session-secret-0123456789abcdef', ADMIN_EMAIL: 'ada' };
const cookie = `${COOKIE_NAME}=${createSession('ada', env)}`;
const dbEnv = { ...env, DATABASE_URL: 'postgres://test' };

const post = (over = {}) => ({
  slug: 'new-post',
  status: 'published',
  date: '2026-06-23',
  title: { tr: 'Başlık', en: 'Title' },
  excerpt: { tr: 'özet', en: 'summary' },
  tag: { tr: 'Rehber', en: 'Guide' },
  author: { name: 'Ada', role: { tr: 'Yazar', en: 'Writer' } },
  terms: [],
  body: { tr: ['p'], en: ['p'] },
  ...over,
});

describe('editing and removing', () => {
  const run = async (method, before, status = 'published') => {
    const deps = {
      getById: async () => before && { id: 1, status: before },
      update: async (id, data) => ({ id, ...data }),
      remove: async () => true,
      onPublish: vi.fn(),
      onRemove: vi.fn(),
    };
    await handleAdminPost(method, 1, post({ status }), cookie, env, deps);
    return deps;
  };

  it('shares a post only when it goes from draft to published', async () => {
    expect((await run('PUT', 'draft')).onPublish.mock.calls[0][2]).toEqual({ share: true });
    expect((await run('PUT', 'published')).onPublish.mock.calls[0][2]).toEqual({ share: false });
  });

  it('rebuilds the site when a published post is withdrawn or deleted', async () => {
    expect((await run('PUT', 'published', 'draft')).onRemove).toHaveBeenCalled();
    expect((await run('DELETE', 'published')).onRemove).toHaveBeenCalled();
    expect((await run('PUT', 'draft', 'draft')).onRemove).not.toHaveBeenCalled();
    expect((await run('DELETE', 'draft')).onRemove).not.toHaveBeenCalled();
  });

  it('rebuilds the site when a published job is withdrawn or deleted', async () => {
    const job = { slug: 'dev', status: 'draft', title: { tr: 'a', en: 'a' }, desc: { tr: 'a', en: 'a' } };
    for (const method of ['PUT', 'DELETE']) {
      const onRemove = vi.fn();
      await handleAdminJob(method, 1, job, cookie, env, {
        getById: async () => ({ id: 1, status: 'published' }),
        update: async (id, data) => ({ id, ...data }),
        remove: async () => true,
        onRemove,
      });
      expect(onRemove, method).toHaveBeenCalled();
    }
  });

  it('does not share again when asked not to', async () => {
    expect((await firePublishSideEffects({ slug: 'x' }, {}, fetch, { share: false })).social).toBeUndefined();
  });

  it('reports a deploy hook that answers with an error', async () => {
    const res = await firePublishSideEffects({ slug: 'x' }, { DEPLOY_HOOK_URL: 'https://hook' }, async () => ({
      ok: false,
    }));
    expect(res.deploy).toBe(false);
  });
});

describe('validation', () => {
  it('rejects a date that is not on the calendar', () => {
    for (const date of ['2026-99-99', '2026-02-30']) {
      expect(validatePost(post({ date })).errors?.date, date).toBe('invalid');
    }
    expect(validatePost(post({ date: '2028-02-29' })).ok).toBe(true);
  });

  it('gives headings with the same text different anchors', () => {
    const body = [{ h: 'Özet' }, 'a', { h: 'Özet' }, { h: 'Özet' }];
    const { data } = validatePost(post({ body: { tr: body, en: body } }));
    expect(data.body.tr.filter((b) => b.id).map((b) => b.id)).toEqual(['ozet', 'ozet-2', 'ozet-3']);
  });
});

describe('with a database', () => {
  beforeEach(async () => {
    await freshDatabase();
    await posts.ensureSchema(dbEnv);
    _forgetSchema();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('answers 409 for a slug that is taken, on create and on edit', async () => {
    const create = () => handleAdminPosts('POST', post({ status: 'draft' }), cookie, dbEnv);
    expect((await create()).status).toBe(201);
    const again = await create();
    expect(again).toMatchObject({ status: 409, body: { error: 'slug_taken', errors: { slug: 'taken' } } });

    const other = await handleAdminPosts('POST', post({ slug: 'other', status: 'draft' }), cookie, dbEnv);
    const clash = await handleAdminPost('PUT', other.body.post.id, post({ status: 'draft' }), cookie, dbEnv);
    expect(clash.status).toBe(409);
  });

  it('hides a static post that the CMS holds as a draft, and leaks no other draft', async () => {
    const [hidden, shown] = POSTS;
    await posts.create(validatePost({ ...hidden, status: 'draft' }).data, dbEnv);
    await posts.create(validatePost(post({ slug: 'secret', status: 'draft' })).data, dbEnv);

    const { body } = await handlePosts('GET', {}, '', dbEnv);
    expect(body.hidden).toEqual([hidden.slug]);
    const merged = mergePosts(body.posts, POSTS, body.hidden).map((p) => p.slug);
    expect(merged).not.toContain(hidden.slug);
    expect(merged).toContain(shown.slug);
  });
});
