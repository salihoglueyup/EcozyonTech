// An in-memory Postgres standing in for Neon, so the SQL in api/_lib/db really
// runs. Values are parsed with the Neon driver's own parsers.
import { PGlite } from '@electric-sql/pglite';
import { vi } from 'vitest';

let db;

/** Replacement for '@neondatabase/serverless' (pass the real module in). */
export function fakeNeon(actual) {
  // Like the driver: a tagged template that resolves to the rows.
  const sql = async (strings, ...values) =>
    (await db.sql(strings, ...values.map((v) => (v === undefined ? null : v)))).rows;
  return { ...actual, neon: () => sql };
}

/** An empty database. Call before each test. */
export async function freshDatabase() {
  if (!db) {
    // The app imports the driver lazily, so fetch its parsers directly.
    const { types } = await vi.importActual('@neondatabase/serverless');
    const parsers = {};
    for (const oid of [20, 1082, 1184]) parsers[oid] = types.getTypeParser(oid);
    db = await PGlite.create({ parsers });
  }
  await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  return db;
}
