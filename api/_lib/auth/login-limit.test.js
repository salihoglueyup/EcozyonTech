// The sign-in limit must hold across serverless instances, so it lives in the
// database when there is one. A fake Neon client stands in for the table.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleLogin } from './admin.auth.js';
import { _resetRateLimits } from '../handlers/forms.js';

const db = vi.hoisted(() => ({ rows: [], down: false }));

vi.mock('@neondatabase/serverless', () => ({
  neon: () => async (strings, ...values) => {
    if (db.down) throw new Error('db down');
    const text = strings.join('?');
    if (/^\s*INSERT/.test(text)) db.rows.push({ key: values[0], at: values[1] });
    if (/^\s*DELETE/.test(text)) db.rows = db.rows.filter((r) => r.at > values[0]);
    if (/^\s*SELECT/.test(text)) {
      return db.rows
        .filter((r) => r.key === values[0] && r.at > values[1])
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, values[2]);
    }
    return [];
  },
}));

const env = {
  DATABASE_URL: 'postgres://fake.invalid/db',
  SESSION_SECRET: 'test-only-session-secret-0123456789abcdef',
  ADMIN_EMAIL: 'owner@example.test',
  ADMIN_PASSWORD: 'test-only-password',
};
const wrong = { email: env.ADMIN_EMAIL, password: 'nope' };
const ip = '203.0.113.9';
const attempt = () => handleLogin('POST', wrong, env, ip);
const exhaust = async () => {
  for (let i = 0; i < 5; i++) expect((await attempt()).status).toBe(401);
};

beforeEach(() => {
  db.rows = [];
  db.down = false;
  _resetRateLimits();
  vi.restoreAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('sign-in limit', () => {
  it('still blocks after the instance memory is gone', async () => {
    await exhaust();
    _resetRateLimits(); // a fresh serverless instance
    const r = await attempt();
    expect(r.status).toBe(429);
    expect(r.body.retryAfterMs).toBeGreaterThan(0);
    expect(r.body.retryAfterMs).toBeLessThanOrEqual(15 * 60_000);
  });

  it('allows attempts again once the window has passed', async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now - 16 * 60_000);
    await exhaust();
    clock.mockReturnValue(now);
    expect((await attempt()).status).toBe(401);
    expect(db.rows).toHaveLength(1); // expired attempts are removed
  });

  it('does not store the raw IP address', async () => {
    await attempt();
    expect(db.rows).toHaveLength(1);
    expect(JSON.stringify(db.rows)).not.toContain(ip);
  });

  it('falls back to memory when the database fails', async () => {
    db.down = true;
    await exhaust();
    expect((await attempt()).status).toBe(429);
  });
});
