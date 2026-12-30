import { ListState, PublishState, TabHeader, primaryCls, linkCls, dangerLinkCls } from '../ui';

export function Jobs({ a, lang, list, onEdit, onDelete }) {
  return (
    <>
      <TabHeader
        title={a.nav.jobs}
        action={<button type="button" onClick={() => onEdit(null)} className={primaryCls}>{a.list.new}</button>}
      />
      <ListState list={list} a={a}>
        {(page) => (
          <ul className="space-y-2">
            {page.map((j) => (
              <li key={j.id ?? j.slug} className="flex items-center gap-4 rounded-2xl eco-card p-4">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-[15px] tracking-tight text-slate-900 dark:text-slate-100">{j.title?.[lang] || j.slug}</div>
                  <div className="mt-0.5"><PublishState status={j.status} l={a.list} /></div>
                </div>
                <button type="button" onClick={() => onEdit(j)} className={linkCls}>{a.list.edit}</button>
                <button type="button" onClick={() => onDelete(j.id, 'jobs')} className={dangerLinkCls}>{a.list.delete}</button>
              </li>
            ))}
          </ul>
        )}
      </ListState>
    </>
  );
}
