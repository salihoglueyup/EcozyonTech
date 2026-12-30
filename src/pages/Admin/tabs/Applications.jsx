import { useState } from 'react';
import { useToast } from '@/shared/ui/Toast';
import { send } from '../api';
import { ListState, TabHeader, selectCls, dangerLinkCls } from '../ui';

const STATUSES = ['unread', 'reviewing', 'interview', 'hired', 'rejected'];
const BADGE = { unread: 'bg-cyan-700', reviewing: 'bg-amber-700', interview: 'bg-indigo-600', hired: 'bg-emerald-700', rejected: 'bg-rose-600' };

export function Applications({ a, list, onDelete, onExpired }) {
  const toast = useToast();
  const [mailTicked, setMailTicked] = useState({}); // application id -> mail on next change

  const change = async (id, status) => {
    const notify = Boolean(mailTicked[id]);
    setMailTicked((m) => ({ ...m, [id]: false }));
    const { ok, data } = await send(`/api/admin/careers/${id}`, 'PUT', { status, notify }, onExpired);
    if (!ok) return toast({ message: a.toast.statusError, type: 'error' });
    if (data.mailed === true) toast({ message: a.careers.mailed, type: 'success' });
    if (data.mailed === false) toast({ message: a.careers.notMailed, type: 'error' });
    list.reload();
  };

  return (
    <>
      <TabHeader title={a.nav.careers} />
      <ListState list={list} a={a}>
        {(page) => (
          <div className="space-y-4">
            {page.map((c) => (
              <div key={c.id} className={`rounded-2xl eco-card p-5 border-l-4 ${c.status === 'unread' ? 'border-l-cyan-500' : 'border-l-slate-200 dark:border-l-slate-800'}`}>
                <div className="flex flex-wrap justify-between items-start gap-3 mb-2">
                  <div>
                    <h3 className="font-display text-[16px] text-slate-900 dark:text-white flex items-center gap-2">
                      {c.name}
                      {BADGE[c.status] && (
                        <span className={`text-[10px] text-white px-2 py-0.5 rounded-full ${BADGE[c.status]}`}>
                          {c.status === 'unread' ? a.list.new_badge : a.careers[c.status]}
                        </span>
                      )}
                    </h3>
                    <a href={`mailto:${c.email}`} className="text-[13px] text-cyan-700 dark:text-cyan-400 hover:underline">{c.email}</a>
                  </div>
                  <div className="flex flex-wrap gap-3 text-[12px] items-center">
                    <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300" title={a.careers.notifyHint}>
                      <input type="checkbox" checked={Boolean(mailTicked[c.id])} onChange={(e) => setMailTicked((m) => ({ ...m, [c.id]: e.target.checked }))} />
                      {a.careers.notify}
                    </label>
                    <select aria-label={a.careers.statusOf.replace('{name}', c.name)} value={c.status} onChange={(e) => change(c.id, e.target.value)} className={selectCls}>
                      {STATUSES.map((s) => <option key={s} value={s}>{a.careers[s]}</option>)}
                    </select>
                    <button type="button" onClick={() => onDelete(c.id, 'careers')} className={dangerLinkCls}>{a.list.delete}</button>
                  </div>
                </div>
                <div className="mt-2 text-[12px] uppercase tracking-widest text-slate-500 dark:text-slate-400 font-semibold">{a.careers.position}: {c.role}</div>
                <div className="mt-2 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl text-[14px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{c.note}</div>
              </div>
            ))}
          </div>
        )}
      </ListState>
    </>
  );
}
