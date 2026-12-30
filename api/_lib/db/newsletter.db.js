export const isConfigured = (env = process.env) => Boolean(env.DATABASE_URL);

let _sql; // memoized neon tagged-template client
async function getSql(env = process.env) {
  if (!isConfigured(env)) return null;
  if (!_sql) {
    const { neon } = await import('@neondatabase/serverless');
    _sql = neon(env.DATABASE_URL);
  }
  return _sql;
}

export async function ensureSchema(env = process.env) {
  const sql = await getSql(env);
  if (!sql) return false;
  
  await sql`
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id          serial PRIMARY KEY,
      email       text UNIQUE NOT NULL,
      created_at  timestamptz NOT NULL DEFAULT now()
    )`;
  // NULL means the confirmation link has not been used. The default marks the
  // rows that existed before the column, and every single-step sign-up.
  await sql`ALTER TABLE newsletter_subscribers ADD COLUMN IF NOT EXISTS confirmed_at timestamptz DEFAULT now()`;
  return true;
}

export async function addSubscriber(email, env = process.env, { pending = false } = {}) {
  const sql = await getSql(env);
  if (!sql) {
    console.log('[newsletter-db] db unconfigured, skipping insert');
    return null;
  }
  
  await ensureSchema(env);

  const rows = await sql`
    INSERT INTO newsletter_subscribers (email, confirmed_at)
    VALUES (${email}, ${pending ? null : new Date().toISOString()})
    ON CONFLICT (email) DO NOTHING
    RETURNING id`;
  // No row back means the address was already on the list, which is still saved.
  if (rows[0]) return rows[0];
  if (!pending) return { existing: true };
  const found = await sql`SELECT confirmed_at FROM newsletter_subscribers WHERE email = ${email}`;
  return { existing: true, confirmed: Boolean(found[0]?.confirmed_at) };
}

/** Mark a pending address confirmed. False when it is no longer on the list. */
export async function confirm(email, env = process.env) {
  const sql = await getSql(env);
  if (!sql) throw new Error('db_unconfigured');
  const rows = await sql`
    UPDATE newsletter_subscribers SET confirmed_at = COALESCE(confirmed_at, now())
    WHERE email = ${email} RETURNING id`;
  return rows.length > 0;
}

export async function listAll(env = process.env) {
  const sql = await getSql(env);
  if (!sql) return [];
  const rows = await sql`
    SELECT id, email, created_at, confirmed_at
    FROM newsletter_subscribers ORDER BY created_at DESC`;
  return rows;
}

export async function remove(id, env = process.env) {
  const sql = await getSql(env);
  if (!sql) throw new Error('db_unconfigured');
  const rows = await sql`DELETE FROM newsletter_subscribers WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

export async function removeByEmail(email, env = process.env) {
  const sql = await getSql(env);
  if (!sql) throw new Error('db_unconfigured');
  await sql`DELETE FROM newsletter_subscribers WHERE email = ${email}`;
}
