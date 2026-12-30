// How long visitor messages and job applications are kept. Off unless
// DATA_RETENTION_DAYS is a positive whole number: deletion cannot be undone, so
// a typo must never mean "delete".
const DAY_MS = 86_400_000;

/** Rows created before this ISO time are due for deletion, or null for never. */
export function retentionCutoff(env = process.env, now = Date.now()) {
  const days = String(env.DATA_RETENTION_DAYS || '').trim();
  if (!/^[1-9]\d{0,4}$/.test(days)) return null;
  return new Date(now - Number(days) * DAY_MS).toISOString();
}
