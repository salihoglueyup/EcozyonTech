// Numbers every serverless instance has to agree on: when the admin last signed
// out, and the last two-step code that was used.
export const isConfigured = (env = process.env) => Boolean(env.DATABASE_URL);

let _sql; // memoized neon tagged-template client
async function getSql(env) {
  if (!_sql) {
    const { neon } = await import('@neondatabase/serverless');
    _sql = neon(env.DATABASE_URL);
  }
  await _sql`CREATE TABLE IF NOT EXISTS admin_state (key text PRIMARY KEY, value bigint NOT NULL)`;
  return _sql;
}

/** Move `key` up to `value`. False when it is already there or past it. */
export async function raise(key, value, env = process.env) {
  const sql = await getSql(env);
  const rows = await sql`
    INSERT INTO admin_state (key, value) VALUES (${key}, ${value})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
    WHERE admin_state.value < EXCLUDED.value
    RETURNING value`;
  return rows.length > 0;
}

export async function read(key, env = process.env) {
  const sql = await getSql(env);
  const rows = await sql`SELECT value FROM admin_state WHERE key = ${key}`;
  return Number(rows[0]?.value ?? 0);
}
