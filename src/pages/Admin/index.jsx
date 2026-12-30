import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/shared/ui/primitives';
import { useApp } from '@/app/providers/AppProvider';
import { useDocumentMeta } from '@/core/hooks/useDocumentMeta';
import { Dashboard } from './Dashboard';
import { LoginForm } from './LoginForm';

const hasFetch = typeof fetch !== 'undefined';

function useAdminSession() {
  const [state, setState] = useState({ status: 'loading' });
  useEffect(() => {
    if (!hasFetch) {
      setState({ status: 'out' }); // eslint-disable-line react-hooks/set-state-in-effect
      return;
    }
    let alive = true;
    fetch('/api/admin/me', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setState({ status: d?.login ? 'in' : 'out' }))
      .catch(() => alive && setState({ status: 'out' }));
    return () => {
      alive = false;
    };
  }, []);
  const expire = useCallback(() => setState({ status: 'out', expired: true }), []);
  return [state, expire];
}

export default function AdminPage() {
  const { t } = useApp();
  const a = t.admin;
  useDocumentMeta(`${a.title} — Ecozyon Tech`, a.signInIntro);
  const [params] = useSearchParams();
  const [{ status, expired }, expire] = useAdminSession();
  const errorMsg = expired ? a.login.expired : params.get('error') && a.errors[params.get('error')];

  const logout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch {
      /* ignore — the reload below reflects the cleared cookie either way */
    }
    window.location.assign('/admin');
  };

  return (
    <section className="relative py-20 lg:py-28 pt-32">
      <div className="mx-auto max-w-6xl px-6">
        <PageHeader
          eyebrow={a.title}
          title={status === 'in' ? a.title : a.signInTitle}
          intro={status === 'in' ? a.intro : a.signInIntro}
          className="max-w-2xl mb-10"
        />

        {errorMsg && (
          <div role="alert" className="mb-6 rounded-xl px-4 py-3 text-[13.5px] bg-rose-50 dark:bg-rose-500/[.12] text-rose-700 dark:text-rose-300 ring-1 ring-rose-500/20">
            {errorMsg}
          </div>
        )}

        {status === 'loading' && <p className="text-[14px] text-slate-500 dark:text-slate-400">{a.loading}</p>}
        {status === 'out' && <LoginForm a={a} />}
        {status === 'in' && <Dashboard a={a} onLogout={logout} onExpired={expire} />}
      </div>
    </section>
  );
}
