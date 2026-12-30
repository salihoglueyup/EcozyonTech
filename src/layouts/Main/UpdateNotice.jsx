import { useEffect, useState } from 'react';
import { useApp } from '@/app/providers/AppProvider';

export function UpdateNotice() {
  const { t } = useApp();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const show = () => setReady(true);
    window.addEventListener('ecozyon:update', show);
    return () => window.removeEventListener('ecozyon:update', show);
  }, []);
  if (!ready) return null;
  return (
    <div role="status" className="fixed left-1/2 top-20 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-full bg-slate-900 px-4 py-2 text-[13px] text-white shadow-xl dark:bg-white dark:text-slate-900">
      {t.update.ready}
      <button type="button" onClick={() => window.location.reload()} className="font-semibold underline">{t.update.reload}</button>
    </div>
  );
}
