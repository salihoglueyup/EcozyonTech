import { useState } from 'react';
import { ArrowRight } from '@/shared/ui/primitives';
import { Field, inputCls } from './ui';

export function LoginForm({ a }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const fields = Object.fromEntries(new FormData(e.target));
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      });
      if (res.ok) return window.location.reload();
      setError(res.status === 429 ? a.login.tooMany : res.status === 503 ? a.login.unconfigured : a.login.wrong);
    } catch {
      setError(a.login.network);
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="space-y-4 max-w-sm">
      {error && <p role="alert" className="text-[13px] text-rose-700 dark:text-rose-300">{error}</p>}
      <Field id="admin-email" label={a.login.email}>
        <input id="admin-email" name="email" type="email" autoComplete="username" required className={inputCls} />
      </Field>
      <Field id="admin-password" label={a.login.password}>
        <input id="admin-password" name="password" type="password" autoComplete="current-password" required className={inputCls} />
      </Field>
      <Field id="admin-code" label={a.codeLabel}>
        <input id="admin-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} className={inputCls} />
      </Field>
      <button type="submit" disabled={busy} className="w-full inline-flex justify-center items-center gap-2 rounded-full bg-slate-900 dark:bg-white px-5 py-2.5 text-[13.5px] font-medium text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-60 transition">
        {a.signInBtn} <ArrowRight />
      </button>
    </form>
  );
}
