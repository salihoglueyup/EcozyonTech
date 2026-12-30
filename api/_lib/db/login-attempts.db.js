// Sign-in attempts shared by every serverless instance. Addresses are stored
// hashed: the table only needs to tell callers apart, not identify them.
import { createHash } from 'node:crypto';

export const isConfigured = (env = process.env) => Boolean(env.DATABASE_URL);

let _sql; // memoized neon tagged-template client
async function getSql(env) {
  if (!_sql) {
    const { neon } = await import('@neondatabase/serverless');
    _sql = neon(env.DATABASE_URL);
  }
  return _sql;
}

// Every window shares the table, so old rows are only dropped once they are
// older than the longest one.
const KEEP_MS = 15 * 60_000;

/**
 * Record an attempt and report whether it is within `max` per `ms`. The row is
 * written before counting, so parallel requests cannot all slip under the limit.
 */
export async function recordAttempt(ip, { ms, max }, env = process.env, now = Date.now()) {
  const sql = await getSql(env);
  const key = createHash('sha256').update(ip).digest('hex');
  const since = new Date(now - ms).toISOString();

  await sql`
    CREATE TABLE IF NOT EXISTS login_attempts (
      key text NOT NULL,
      at  timestamptz NOT NULL
    )`;
  const stale = new Date(now - Math.max(ms, KEEP_MS)).toISOString();
  await sql`DELETE FROM login_attempts WHERE at <= ${stale}`;
  await sql`INSERT INTO login_attempts (key, at) VALUES (${key}, ${new Date(now).toISOString()})`;
  const rows = await sql`
    SELECT at FROM login_attempts WHERE key = ${key} AND at > ${since}
    ORDER BY at DESC LIMIT ${max + 1}`;

  if (rows.length <= max) return { ok: true };
  // Free again once the max-th newest attempt leaves the window.
  return { ok: false, retryAfterMs: new Date(rows[max - 1].at).getTime() + ms - now };
}
