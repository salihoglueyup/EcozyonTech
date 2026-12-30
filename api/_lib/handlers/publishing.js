// What the post and job handlers share: rebuilding the static site and turning
// a failed write into an answer.

/**
 * Ask Vercel for a new build, so the prerendered pages, sitemap and feed follow
 * the database. Undefined without a DEPLOY_HOOK_URL; false when it was refused.
 */
export async function rebuildSite(env = process.env, fetchImpl = fetch) {
  if (!env.DEPLOY_HOOK_URL || typeof fetchImpl !== 'function') return undefined;
  try {
    const res = await fetchImpl(env.DEPLOY_HOOK_URL, { method: 'POST', signal: AbortSignal.timeout(5_000) });
    return res?.ok !== false;
  } catch {
    return false;
  }
}

/** The driver's message can name tables and columns, so it stays in the log. */
export function dbError(e) {
  // Postgres "unique_violation": the only unique column of either table is slug.
  if (e.code === '23505') {
    return { status: 409, body: { ok: false, error: 'slug_taken', errors: { slug: 'taken' } } };
  }
  console.error('[admin] database write failed', e);
  const error = e.message === 'db_unconfigured' ? 'db_unconfigured' : 'db_error';
  return { status: 503, body: { ok: false, error } };
}
