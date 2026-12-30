import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilterPills, PageHeader, SearchInput } from '@/shared/ui/primitives';
import { useApp } from '@/app/providers/AppProvider';
import { useDocumentMeta } from '@/core/hooks/useDocumentMeta';
import { routeByKey } from '@/core/config/site';
import { postBySlug, readingTime, postTags, filterByTag, searchPosts } from '@/core/data/posts';
import { useAllPosts } from '@/core/hooks/useAllPosts';
import { readRecents } from '@/core/lib/recents';
import { readSaved, isSaved } from '@/core/lib/saved';
import { Reveal } from '@/shared/ui/useReveal';
import { NewsletterBlock } from '@/features/newsletter-block';

const meta = routeByKey('blog');
const COVER_GRADIENTS = [
  'linear-gradient(135deg,#0EA5E9 0%,#10B981 100%)',
  'linear-gradient(135deg,#10B981 0%,#7C3AED 100%)',
  'linear-gradient(135deg,#7C3AED 0%,#F59E0B 100%)',
  'linear-gradient(135deg,#F59E0B 0%,#EC4899 100%)',
  'linear-gradient(135deg,#EC4899 0%,#0EA5E9 100%)',
];

export default function BlogPage() {
  const { lang, t } = useApp();
  const tr = lang === 'tr';
  const [activeTag, setActiveTag] = useState(null);
  const [query, setQuery] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);

  // Static POSTS first (matches the prerendered HTML), then merged with the
  // DB-published posts after mount. Tags + the list derive from this so CMS
  // posts and any new tags appear once the fetch settles.
  const [allPosts] = useAllPosts();
  const TAGS = postTags(allPosts);

  // Recently-viewed and saved slugs, resolved client-side after mount
  // (localStorage is empty during prerender, so the server emits nothing and
  // the first client render matches — no hydration mismatch).
  const [recents, setRecents] = useState([]);
  const [savedSlugs, setSavedSlugs] = useState([]);
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setRecents(readRecents().map((s) => postBySlug(s, allPosts)).filter(Boolean));
    setSavedSlugs(readSaved());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [allPosts]);

  const tagged = filterByTag(allPosts, activeTag);
  const scoped = savedOnly ? tagged.filter((p) => isSaved(savedSlugs, p.slug)) : tagged;
  const visible = searchPosts(scoped, query, lang);
  useDocumentMeta(
    meta.title[lang],
    tr
      ? 'Sürdürülebilirlik, yapay zeka ve davranış değişimi üzerine yazılar.'
      : 'Writing on sustainability, AI and behavior change.',
  );

  return (
    <section className="relative py-20 lg:py-28 pt-32">
      <div className="mx-auto max-w-5xl px-6">
        <Reveal>
          <PageHeader
            color="emerald"
            eyebrow={tr ? 'Blog' : 'Blog'}
            title={tr ? 'Notlar & ' : 'Notes & '}
            titleAccent={tr ? 'içgörüler' : 'insights'}
            className="max-w-3xl mb-12"
          />
        </Reveal>

        {recents.length > 0 && (
          <Reveal delay={100}>
            <div className="mb-6">
              <div className="text-[10.5px] uppercase tracking-[.14em] font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
                {t.blog.recent}
              </div>
              <div className="flex flex-wrap gap-2">
                {recents.map((p) => (
                  <Link
                    key={p.slug}
                    to={`/blog/${p.slug}`}
                    className="inline-flex items-center gap-2 rounded-full bg-white/60 dark:bg-white/[.05] ring-1 ring-slate-900/[.07] dark:ring-white/[.08] pl-2.5 pr-3.5 py-1.5 text-[12.5px] text-slate-700 dark:text-slate-300 hover:ring-cyan-500/30 hover:text-slate-900 dark:hover:text-slate-100 transition max-w-[15rem]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 shrink-0" aria-hidden="true" />
                    <span className="truncate">{p.title[lang]}</span>
                  </Link>
                ))}
              </div>
            </div>
          </Reveal>
        )}

        <SearchInput
          className="mb-5 max-w-sm"
          value={query}
          onChange={setQuery}
          placeholder={t.blog.searchP}
          label={t.blog.searchLabel}
          clearLabel={t.blog.searchClear}
        />

        <FilterPills
          className="mb-8"
          options={TAGS}
          allLabel={t.blog.all}
          value={activeTag}
          onChange={setActiveTag}
          lang={lang}
          label={t.blog.filterLabel}
        >
          {savedSlugs.length > 0 && (
            <button
              type="button"
              onClick={() => setSavedOnly((v) => !v)}
              aria-pressed={savedOnly}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium ring-1 transition ${
                savedOnly
                  ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 ring-cyan-500/30'
                  : 'bg-white/70 dark:bg-white/[.06] text-slate-700 dark:text-slate-300 ring-slate-900/[.08] dark:ring-white/[.1] hover:ring-cyan-500/30'
              }`}
            >
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill={savedOnly ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 2.5h8v11l-4-2.6-4 2.6z" strokeLinejoin="round" /></svg>
              {t.blog.savedFilter}
            </button>
          )}
        </FilterPills>

        <div className="space-y-3">
          {visible.map((p, i) => (
            <Reveal key={p.slug} delay={i * 50}>
              <Link
                to={`/blog/${p.slug}`}
                className="group flex flex-col sm:flex-row gap-5 rounded-2xl eco-card p-5 lg:p-6 hover:ring-cyan-500/30 transition hover:-translate-y-1 hover:shadow-lg duration-300"
              >
                {/* Cover thumbnail */}
                <div
                  className="shrink-0 w-full sm:w-44 h-28 sm:h-auto rounded-xl overflow-hidden"
                  style={{
                    background: COVER_GRADIENTS[visible.indexOf(p) % COVER_GRADIENTS.length],
                  }}
                >
                  <div className="w-full h-full flex items-center justify-center text-white/70 group-hover:scale-105 transition-transform duration-500">
                    <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.2">
                      <rect x="3" y="3" width="18" height="18" rx="3" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <path d="M21 15l-5-5L5 21" />
                    </svg>
                  </div>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-500/[.12] text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-500/15 dark:ring-emerald-400/20 px-2 py-0.5 font-semibold">
                      {p.tag[lang]}
                    </span>
                    <time className="text-slate-500 dark:text-slate-400 font-mono">{p.date}</time>
                    <span className="text-slate-500 dark:text-slate-400 font-mono">· {readingTime(p, lang)} {t.blog.readMin}</span>
                  </div>
                  <h2 className="mt-2 font-display text-[18px] lg:text-[20px] tracking-tight text-slate-900 dark:text-slate-100 leading-snug group-hover:text-cyan-700 dark:group-hover:text-cyan-400 transition">
                    {p.title[lang]}
                  </h2>
                  <p className="mt-1.5 text-[13.5px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">{p.excerpt[lang]}</p>
                  <span className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-800 dark:text-slate-200">
                    {tr ? 'Devamını oku' : 'Read more'}
                    <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 6h6m-2-2 2 2-2 2" /></svg>
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
          {visible.length === 0 && (
            <p className="py-10 text-center text-[14px] text-slate-500 dark:text-slate-400">
              {query.trim() ? t.blog.noResults : savedOnly ? t.blog.savedEmpty : t.blog.empty}
            </p>
          )}
        </div>

        <NewsletterBlock />
      </div>
    </section>
  );
}
