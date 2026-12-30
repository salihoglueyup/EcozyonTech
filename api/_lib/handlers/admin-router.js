// Every /api/admin/* request goes through here — one router shared by the single
// Vercel function (api/admin/index.js) and the Vite dev middleware, so the two
// cannot drift apart. One function also keeps the deployment under Vercel's
// per-deployment function limit.
import { handleLogin, handleMe, handleLogout } from '../auth/admin.auth.js';
import { requireAdmin, isRevoked } from '../auth/session.js';
import { handleAdminPosts, handleAdminPost } from './admin-posts.js';
import { handleAdminJobs, handleAdminJob } from './admin-jobs.js';
import { handleAdminContacts } from './admin-contacts.js';
import { handleAdminCareers } from './admin-careers.js';
import { handleAdminNewsletter } from './admin-newsletter.js';
import { ensureSchema as postsSchema } from '../db/posts.db.js';
import { ensureSchema as jobsSchema } from '../db/jobs.db.js';
import { ensureSchema as contactsSchema } from '../db/contacts.db.js';
import { ensureSchema as careersSchema } from '../db/careers.db.js';
import { ensureSchema as newsletterSchema } from '../db/newsletter.db.js';

const json = (status, body) => ({ status, body });

const SCHEMAS = {
  posts: postsSchema,
  jobs: jobsSchema,
  contacts: contactsSchema,
  careers: careersSchema,
  newsletter: newsletterSchema,
};
const ensureResourceSchema = (resource, env) => SCHEMAS[resource](env);

// Collections with a separate item handler.
const crud = (list, item) => (id, { method, body, cookie, env }) =>
  id ? item(method, id, body, cookie, env) : list(method, body, cookie, env);
// Handlers that take the sub-route ('' | ':id' | ':id/reply' | 'broadcast').
const sub = (handler) => (route, { method, body, cookie, env }) =>
  handler(method, route, body, cookie, env);

const ID = /^\d+$/;
const RESOURCES = {
  posts: { run: crud(handleAdminPosts, handleAdminPost), match: (r) => !r || ID.test(r) },
  jobs: { run: crud(handleAdminJobs, handleAdminJob), match: (r) => !r || ID.test(r) },
  contacts: { run: sub(handleAdminContacts), match: (r) => !r || /^\d+(\/reply)?$/.test(r) },
  careers: { run: sub(handleAdminCareers), match: (r) => !r || ID.test(r) },
  newsletter: { run: sub(handleAdminNewsletter), match: (r) => !r || r === 'broadcast' || ID.test(r) },
};

// Browsers send Origin with every cross-site write; anything but the site's own
// host is refused. Clients that send none are not riding on a browser cookie.
function foreignWrite(method, origin, host) {
  if (method === 'GET' || method === 'HEAD' || !origin) return false;
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

// One line per write: what was asked and how it ended, never what was typed.
// Only paths of known shapes are written out.
const KNOWN = /^(login|logout|(posts|jobs|contacts|careers|newsletter)(\/\d+)?(\/reply)?|newsletter\/broadcast)$/;

/** `path` is everything after `/api/admin/`. Returns `{ status, headers?, body }`. */
export async function handleAdmin(request, options) {
  const res = await dispatch(request, options);
  const { method, path = '' } = request;
  if (method !== 'GET' && method !== 'HEAD') {
    console.log(`[audit] ${method} ${KNOWN.test(path) ? path : 'unknown'} ${res.status}`);
  }
  return res;
}

async function dispatch(
  { method, path = '', body, cookie = '', env = process.env, ip, origin, host },
  { ensureSchema = ensureResourceSchema } = {},
) {
  if (foreignWrite(method, origin, host)) return json(403, { ok: false, error: 'bad_origin' });
  if (path === 'login') return handleLogin(method, body, env, ip);
  if (path === 'me') return handleMe(cookie, env);
  if (path === 'logout') return handleLogout(method, cookie, env);

  const [resource, ...rest] = path.split('/');
  const route = rest.join('/');
  if (!Object.hasOwn(RESOURCES, resource) || !RESOURCES[resource].match(route)) {
    return json(404, { ok: false, error: 'not_found' });
  }
  // Gate before touching the database at all.
  const session = requireAdmin(cookie, env);
  if (!session) return json(401, { ok: false, error: 'unauthorized' });
  try {
    if (await isRevoked(session, env)) return json(401, { ok: false, error: 'unauthorized' });
  } catch (err) {
    console.error(`[admin:${resource}] session store failed`, err);
    return json(503, { ok: false, error: 'db_error' });
  }

  try {
    if (env.DATABASE_URL) await ensureSchema(resource, env);
  } catch (err) {
    console.error(`[admin:${resource}] schema error`, err);
    return json(503, { ok: false, error: 'db_error' });
  }
  try {
    return await RESOURCES[resource].run(route, { method, body: body ?? {}, cookie, env });
  } catch (err) {
    console.error(`[admin:${resource}] error`, err);
    return json(500, { ok: false, error: 'internal_error' });
  }
}
