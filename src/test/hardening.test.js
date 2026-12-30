// @vitest-environment node
// Repository and header hardening that no other test would notice going away.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { handleAdmin } from '../../api/_lib/handlers/admin-router.js';
import { createSession, COOKIE_NAME } from '../../api/_lib/auth/session.js';
import { LEGAL_SECTIONS } from '@/core/data/legal';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const workflows = readdirSync(new URL('../../.github/workflows', import.meta.url));

afterEach(() => vi.restoreAllMocks());

describe('workflows', () => {
  it('pin every action to a commit, with the version beside it', () => {
    for (const file of workflows) {
      for (const line of read(`.github/workflows/${file}`).split('\n').filter((l) => /\buses:/.test(l))) {
        expect(line, file).toMatch(/uses: [\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+/);
      }
    }
  });

  it('scan the code on pull requests, on main and every week', () => {
    const codeql = read('.github/workflows/codeql.yml');
    expect(codeql).toContain('github/codeql-action/analyze@');
    for (const trigger of ['pull_request:', 'push:', 'schedule:']) expect(codeql).toContain(trigger);
  });
});

describe('styles under the content security policy', () => {
  const csp = JSON.parse(read('vercel.json')).headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;

  it('allow inline style attributes but no inline style blocks', () => {
    expect(csp).toContain("style-src 'self'; style-src-attr 'unsafe-inline';");
    expect(read('index.html')).not.toContain('<style');
    expect(read('public/offline.html')).not.toContain('<style');
  });

  it('keep the offline page styled and the page readable without scripts', () => {
    expect(read('public/offline.html')).toContain('href="/offline.css"');
    expect(read('public/sw.js')).toContain('/offline.css');
    expect(read('src/index.css')).toMatch(/@media \(scripting: none\)[^}]*\[data-reveal\]/);
  });
});

describe('security.txt', () => {
  const text = read('public/.well-known/security.txt');

  it('says where to report, and is not close to expiring', () => {
    expect(text).toMatch(/^Contact: https:\/\/github\.com\/.+\/security\/advisories\/new$/m);
    const expires = Date.parse(text.match(/^Expires: (.+)$/m)[1]);
    expect(expires - Date.now()).toBeGreaterThan(30 * 86_400_000);
    expect(expires - Date.now()).toBeLessThan(400 * 86_400_000);
  });
});

describe('admin audit log', () => {
  const env = { SESSION_SECRET: 'test-only-session-secret-0123456789abcdef', ADMIN_EMAIL: 'owner@example.test' };
  const cookie = `${COOKIE_NAME}=${createSession('owner@example.test', env)}`;
  const lines = () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    return () => log.mock.calls.map((c) => c.join(' ')).filter((l) => l.startsWith('[audit]'));
  };

  it('records writes by path and outcome, never what was typed', async () => {
    const logged = lines();
    await handleAdmin({ method: 'DELETE', path: 'contacts/7', cookie, env });
    await handleAdmin({ method: 'POST', path: 'login', body: { email: 'x@example.test', password: 'secret-pass' }, env });
    expect(logged()).toHaveLength(2);
    expect(logged()[0]).toMatch(/^\[audit\] DELETE contacts\/7 \d{3}$/);
    expect(logged()[1]).toMatch(/^\[audit\] POST login \d{3}$/);
  });

  it('does not record reads', async () => {
    const logged = lines();
    await handleAdmin({ method: 'GET', path: 'me', cookie, env });
    expect(logged()).toEqual([]);
  });

  it('keeps an unknown path out of the log', async () => {
    const logged = lines();
    await handleAdmin({ method: 'POST', path: 'a@example.test', cookie, env });
    expect(logged()).toEqual(['[audit] POST unknown 404']);
  });
});

describe('privacy text', () => {
  it('does not claim that images come from other sites', () => {
    expect(JSON.stringify(LEGAL_SECTIONS)).not.toMatch(/jsDelivr|Wikimedia/);
  });
});
