import { requireAdmin } from '../auth/session.js';
import { validateJob, listAll, create, update, remove, getById } from '../db/jobs.db.js';
import { rebuildSite, dbError } from './publishing.js';

const json = (status, body, headers = {}) => ({ status, headers, body });

export async function firePublishSideEffects(job, env = process.env, fetchImpl = fetch) {
  const deploy = await rebuildSite(env, fetchImpl);
  return deploy === undefined ? {} : { deploy };
}

// `was` is the status before this write. A published job has to be rebuilt after
// every change, and also when it stops being published.
async function afterWrite(job, was, env, deps) {
  try {
    if (job.status === 'published') {
      return await (deps.onPublish || firePublishSideEffects)(job, env);
    }
    if (was === 'published') return { deploy: await (deps.onRemove || rebuildSite)(env) };
    return undefined;
  } catch {
    return undefined; // saving the content must not fail on a side-effect hiccup
  }
}

const store = (deps) => ({
  listAll: deps.listAll || listAll,
  getById: deps.getById || getById,
  create: deps.create || create,
  update: deps.update || update,
  remove: deps.remove || remove,
});

export async function handleAdminJobs(method, body, cookieHeader = '', env = process.env, deps = {}) {
  if (!requireAdmin(cookieHeader, env)) return json(401, { ok: false, error: 'unauthorized' });
  const db = store(deps);

  if (method === 'GET') {
    return json(200, { ok: true, jobs: await db.listAll(env) });
  }
  if (method === 'POST') {
    const v = validateJob(body || {});
    if (!v.ok) return json(422, { ok: false, errors: v.errors });
    let job;
    try {
      job = await db.create(v.data, env);
    } catch (e) {
      return dbError(e);
    }
    const published = await afterWrite(job, undefined, env, deps);
    return json(201, { ok: true, job, published });
  }
  return json(405, { ok: false, error: 'method_not_allowed' });
}

export async function handleAdminJob(method, id, body, cookieHeader = '', env = process.env, deps = {}) {
  if (!requireAdmin(cookieHeader, env)) return json(401, { ok: false, error: 'unauthorized' });
  const db = store(deps);

  if (method === 'PUT') {
    const v = validateJob(body || {});
    if (!v.ok) return json(422, { ok: false, errors: v.errors });
    let before;
    let job;
    try {
      before = await db.getById(id, env);
      job = await db.update(id, v.data, env);
    } catch (e) {
      return dbError(e);
    }
    if (!job) return json(404, { ok: false, error: 'not_found' });
    const published = await afterWrite(job, before?.status, env, deps);
    return json(200, { ok: true, job, published });
  }
  if (method === 'DELETE') {
    let before;
    let removed;
    try {
      before = await db.getById(id, env);
      removed = await db.remove(id, env);
    } catch (e) {
      return dbError(e);
    }
    if (!removed) return json(404, { ok: false, error: 'not_found' });
    if (before?.status === 'published') {
      try {
        await (deps.onRemove || rebuildSite)(env);
      } catch {
        /* the row is gone either way */
      }
    }
    return json(200, { ok: true });
  }
  return json(405, { ok: false, error: 'method_not_allowed' });
}
