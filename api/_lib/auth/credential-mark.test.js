// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { scryptSync } from 'node:crypto';
import { createSession, requireAdmin, verify } from './session.js';

const env = { ADMIN_EMAIL: 'a@example.test', ADMIN_PASSWORD: 'correct horse battery', SESSION_SECRET: 's'.repeat(32) };

describe('the mark that ties a session to the password', () => {
  it('is a slow, salted derivation of the credentials', () => {
    const { pw } = verify(createSession(env.ADMIN_EMAIL, env), env);
    const slow = scryptSync(`credentials:${env.ADMIN_PASSWORD}:`, env.SESSION_SECRET, 32);
    expect(pw).toBe(slow.toString('base64url').slice(0, 16));
  });

  it('still ends the session when the password, the two-step key or the secret changes', () => {
    const cookie = `eco_admin=${createSession(env.ADMIN_EMAIL, env)}`;
    expect(requireAdmin(cookie, env)).toBeTruthy();
    for (const change of [{ ADMIN_PASSWORD: 'another long password' }, { ADMIN_TOTP_SECRET: 'JBSWY3DPEHPK3PXP' }, { SESSION_SECRET: 'z'.repeat(32) }]) {
      expect(requireAdmin(cookie, { ...env, ...change })).toBeNull();
    }
  });
});
