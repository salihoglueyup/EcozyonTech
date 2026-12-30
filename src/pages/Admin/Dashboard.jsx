import { useState } from 'react';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { useApp } from '@/app/providers/AppProvider';
import { send, useList } from './api';
import { PostEditor } from './PostEditor';
import { JobEditor } from './JobEditor';
import { Overview } from './tabs/Overview';
import { ContentList } from './tabs/ContentList';
import { Jobs } from './tabs/Jobs';
import { Contacts } from './tabs/Contacts';
import { Applications } from './tabs/Applications';
import { Newsletter } from './tabs/Newsletter';
import { dialogCls, headingCls, quietCls } from './ui';

const TABS = [
  ['overview', 'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z'],
  ['posts', 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z'],
  ['press', 'M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9.5L14.5 4H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-1z'],
  ['contacts', 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z'],
  ['careers', 'M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z'],
  ['jobs', 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2'],
  ['newsletter', 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9'],
];

function TabButton({ label, icon, active, onClick, badge }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-[13px] font-medium transition-all ${
        active ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'
      }`}
    >
      <span className="flex items-center gap-3">
        <svg aria-hidden="true" className="w-4 h-4 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d={icon} />
        </svg>
        {label}
      </span>
      {badge && <span aria-hidden="true" className="w-2 h-2 rounded-full bg-rose-500" />}
    </button>
  );
}

export function Dashboard({ a, onLogout, onExpired }) {
  const toast = useToast();
  const { lang } = useApp();
  const [tab, setTab] = useState('overview');
  const [editor, setEditor] = useState(null); // { kind, form }
  const [pendingDelete, setPendingDelete] = useState(null);
  const lists = {
    posts: useList('posts', onExpired),
    contacts: useList('contacts', onExpired),
    careers: useList('careers', onExpired),
    newsletter: useList('newsletter', onExpired),
    jobs: useList('jobs', onExpired),
  };

  const onDelete = (id, type) => setPendingDelete({ id, type });
  const confirmDelete = async () => {
    const { id, type } = pendingDelete;
    setPendingDelete(null);
    const { ok } = await send(`/api/admin/${type}/${id}`, 'DELETE', null, onExpired);
    toast(ok ? { message: a.toast.deleted, type: 'success' } : { message: a.toast.deleteError, type: 'error' });
    if (ok) lists[type].reload();
  };

  const setContactStatus = async (id, status) => {
    const { ok } = await send(`/api/admin/contacts/${id}`, 'PUT', { status }, onExpired);
    if (!ok) return toast({ message: a.toast.statusError, type: 'error' });
    lists.contacts.reload();
  };

  const closeEditor = () => setEditor(null);
  const saved = (kind) => () => {
    closeEditor();
    lists[kind].reload();
  };
  const unread = (kind) => lists[kind]?.items?.some((x) => x.status === 'unread');
  const shared = { a, lang, onDelete, onExpired };

  let content;
  if (editor?.kind === 'post') {
    content = <PostEditor a={a} initial={editor.form} onCancel={closeEditor} onSaved={saved('posts')} />;
  } else if (editor?.kind === 'job') {
    content = <JobEditor a={a} initial={editor.form} onCancel={closeEditor} onSaved={saved('jobs')} />;
  } else if (tab === 'overview') {
    content = <Overview a={a} lists={lists} />;
  } else if (tab === 'posts' || tab === 'press') {
    content = <ContentList key={tab} {...shared} list={lists.posts} press={tab === 'press'} onEdit={(form) => setEditor({ kind: 'post', form })} />;
  } else if (tab === 'jobs') {
    content = <Jobs {...shared} list={lists.jobs} onEdit={(form) => setEditor({ kind: 'job', form })} />;
  } else if (tab === 'contacts') {
    content = <Contacts {...shared} list={lists.contacts} onStatus={setContactStatus} />;
  } else if (tab === 'careers') {
    content = <Applications {...shared} list={lists.careers} />;
  } else {
    content = <Newsletter {...shared} list={lists.newsletter} />;
  }

  return (
    <div className="flex flex-col md:flex-row gap-8">
      <div className="w-full md:w-56 shrink-0">
        <div className="flex items-center justify-between mb-8">
          <div className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">{a.panel}</div>
          <button type="button" onClick={onLogout} className="text-[12px] text-rose-600 dark:text-rose-400 hover:underline">{a.logout}</button>
        </div>
        <nav aria-label={a.title} className="space-y-1">
          {TABS.map(([id, icon]) => (
            <TabButton key={id} label={a.nav[id]} icon={icon} active={tab === id} badge={unread(id)} onClick={() => { closeEditor(); setTab(id); }} />
          ))}
        </nav>
      </div>

      <div className="flex-1 min-w-0">{content}</div>

      {pendingDelete && (
        <Modal onClose={() => setPendingDelete(null)} label={a.confirm.deleteTitle} className={dialogCls}>
          <h2 className={headingCls}>{a.confirm.deleteTitle}</h2>
          <p className="mt-2 text-[13.5px] text-slate-600 dark:text-slate-400">{a.confirm.deleteText}</p>
          <div className="mt-5 flex justify-end gap-3">
            <button type="button" onClick={() => setPendingDelete(null)} className={quietCls}>{a.confirm.deleteCancel}</button>
            <button type="button" onClick={confirmDelete} className="rounded-full bg-rose-600 px-4 py-2 text-[13px] font-medium text-white hover:bg-rose-700 transition">{a.confirm.deleteConfirm}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
