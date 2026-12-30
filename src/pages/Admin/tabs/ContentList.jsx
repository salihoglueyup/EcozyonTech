import { blankForm, formFromPost } from '../postForm';
import { ListState, PublishState, TabHeader, primaryCls, linkCls, dangerLinkCls } from '../ui';

const isRelease = (p) => p.tag?.en === 'Press Release';

/** Blog posts, or the press releases among them. */
export function ContentList({ a, lang, list, press, onEdit, onDelete }) {
  const items = list.items?.filter((p) => isRelease(p) === press) ?? null;
  const create = () => {
    const form = blankForm();
    if (press) form.tag = { tr: 'Basın Bülteni', en: 'Press Release' };
    onEdit(form);
  };
  return (
    <>
      <TabHeader
        title={press ? a.nav.press : a.nav.posts}
        action={<button type="button" onClick={create} className={primaryCls}>{a.list.new}</button>}
      />
      <ListState list={list} items={items} a={a}>
        {(page) => (
          <ul className="space-y-2">
            {page.map((p) => (
              <li key={p.id ?? p.slug} className="flex items-center gap-4 rounded-2xl eco-card p-4">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-[15px] tracking-tight text-slate-900 dark:text-slate-100">{p.title?.[lang] || p.slug}</div>
                  <div className="mt-0.5 flex items-center gap-3 text-[11.5px] text-slate-500 dark:text-slate-400 font-mono">
                    <span>{p.date}</span>
                    <PublishState status={p.status} l={a.list} />
                  </div>
                </div>
                <div className="flex gap-4">
                  <a href={press ? `/press/${p.slug}?preview=true` : `/blog/${p.slug}?preview=true`} target="_blank" rel="noreferrer" className="text-[12.5px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors">{a.list.preview}</a>
                  <button type="button" onClick={() => onEdit(formFromPost(p))} className={linkCls}>{a.list.edit}</button>
                  {p.id && <button type="button" onClick={() => onDelete(p.id, 'posts')} className={dangerLinkCls}>{a.list.delete}</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </ListState>
    </>
  );
}
