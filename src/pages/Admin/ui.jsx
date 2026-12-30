// Small pieces the admin screens share.
import { useState } from 'react';
import { StatusBadge } from '@/shared/ui/primitives';

export const inputCls =
  'w-full rounded-lg bg-white/70 dark:bg-white/[.05] ring-1 ring-slate-900/[.1] dark:ring-white/[.1] px-3 py-2 text-[13.5px] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-cyan-500/50';
export const labelCls = 'block text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-1';
export const primaryCls =
  'inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 dark:bg-white px-4 py-2 text-[13px] font-medium text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-60 transition';
export const quietCls =
  'rounded-full px-4 py-2 text-[13px] text-slate-600 dark:text-slate-300 hover:bg-slate-900/[.05] dark:hover:bg-white/[.06]';
export const dangerLinkCls = 'text-[12.5px] text-rose-600 dark:text-rose-400 hover:underline';
export const linkCls = 'text-[12.5px] text-cyan-700 dark:text-cyan-400 hover:underline';
export const selectCls =
  'text-xs bg-slate-100 dark:bg-slate-800 border-none rounded outline-none text-slate-600 dark:text-slate-300 px-2 py-1';
export const dialogCls =
  'w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 ring-1 ring-slate-900/[.08] dark:ring-white/[.1] shadow-xl';
export const headingCls = 'font-display text-[18px] tracking-tight text-slate-900 dark:text-slate-100';

export function Field({ id, label, children }) {
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      {children}
    </div>
  );
}

export function PublishState({ status, l }) {
  const live = status === 'published';
  return (
    <StatusBadge
      accent={live ? '#10B981' : '#F59E0B'}
      label={live ? l.published : l.draft}
      className="text-[11px]"
      dotClassName="h-1.5 w-1.5"
    />
  );
}

export function TabHeader({ title, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className={headingCls}>{title}</h2>
      {action}
    </div>
  );
}

const PAGE = 20;

/**
 * A list that says whether it is loading, could not be loaded or is empty, and
 * shows long results a page at a time. `children` renders one page of items.
 */
export function ListState({ list, items = list.items, a, children }) {
  const [page, setPage] = useState(0);
  if (list.failed) {
    return (
      <div role="alert" className="rounded-2xl eco-card p-5 text-[13.5px] text-rose-700 dark:text-rose-300">
        {a.list.loadError}{' '}
        <button type="button" onClick={list.reload} className="underline">{a.list.retry}</button>
      </div>
    );
  }
  if (!items) return <p className="text-[14px] text-slate-500 dark:text-slate-400">{a.loading}</p>;
  if (!items.length) return <p className="text-[14px] text-slate-500 dark:text-slate-400">{a.list.empty}</p>;

  const pages = Math.ceil(items.length / PAGE);
  const current = Math.min(page, pages - 1);
  return (
    <>
      {children(items.slice(current * PAGE, (current + 1) * PAGE))}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-4 text-[13px] text-slate-600 dark:text-slate-300">
          <button type="button" className={quietCls} disabled={current === 0} onClick={() => setPage(current - 1)}>{a.list.previous}</button>
          <span>{current + 1} / {pages}</span>
          <button type="button" className={quietCls} disabled={current === pages - 1} onClick={() => setPage(current + 1)}>{a.list.next}</button>
        </div>
      )}
    </>
  );
}
