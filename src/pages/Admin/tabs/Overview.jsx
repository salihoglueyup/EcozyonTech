const ICONS = {
  contacts: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  careers: 'M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  newsletter: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
  content: 'M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z',
};

function StatCard({ title, list, icon }) {
  const unread = list.items?.some((x) => x.status === 'unread');
  return (
    <div className="rounded-2xl eco-card p-5 relative overflow-hidden">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[11.5px] uppercase tracking-wide font-semibold text-slate-500 dark:text-slate-400 mb-1">{title}</div>
          <div className="font-display text-[28px] tracking-tight text-slate-900 dark:text-white">{list.items?.length ?? '-'}</div>
        </div>
        <div className={`p-2 rounded-xl ${unread ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
          <svg aria-hidden="true" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d={icon} />
          </svg>
        </div>
      </div>
      {unread && <div className="absolute top-0 right-0 w-2 h-2 rounded-bl-xl bg-emerald-500" />}
    </div>
  );
}

export function Overview({ a, lists }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {['contacts', 'careers', 'newsletter'].map((k) => (
        <StatCard key={k} title={a.nav[k]} list={lists[k]} icon={ICONS[k]} />
      ))}
      <StatCard title={a.nav.content} list={lists.posts} icon={ICONS.content} />
    </div>
  );
}
