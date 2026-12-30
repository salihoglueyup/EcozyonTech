import { slugify } from '@/core/data/posts';

const todayISO = () => new Date().toISOString().slice(0, 10);

// ── Form <-> post mapping ────────────────────────────────────────────────────
// The body is edited as flat rows ({ type, tr, en }); on save each heading row
// gets a single shared id (slugified from EN, falling back to TR) so the TR and
// EN anchor ids stay identical across a language switch.
export const blankForm = () => ({
  id: null,
  slug: '',
  date: todayISO(),
  status: 'draft',
  title: { tr: '', en: '' },
  excerpt: { tr: '', en: '' },
  tag: { tr: '', en: '' },
  author: { name: '', role: { tr: '', en: '' } },
  terms: '',
  rows: [{ type: 'paragraph', tr: '', en: '' }],
});

function rowsFromBody(body = {}) {
  const tr = body.tr || [];
  const en = body.en || [];
  const n = Math.max(tr.length, en.length);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const bt = tr[i];
    const be = en[i];
    const isHeading = (bt && typeof bt === 'object') || (be && typeof be === 'object');
    rows.push({
      type: isHeading ? 'heading' : 'paragraph',
      tr: isHeading ? bt?.h || '' : bt || '',
      en: isHeading ? be?.h || '' : be || '',
    });
  }
  return rows.length ? rows : blankForm().rows;
}

export function bodyFromRows(rows) {
  const build = (lang) =>
    rows.map((r) =>
      r.type === 'heading' ? { h: r[lang], id: slugify(r.en || r.tr) || 'section' } : r[lang],
    );
  return { tr: build('tr'), en: build('en') };
}

export function formFromPost(post) {
  return {
    id: post.id,
    slug: post.slug || '',
    date: post.date || todayISO(),
    status: post.status || 'draft',
    title: { tr: post.title?.tr || '', en: post.title?.en || '' },
    excerpt: { tr: post.excerpt?.tr || '', en: post.excerpt?.en || '' },
    tag: { tr: post.tag?.tr || '', en: post.tag?.en || '' },
    author: { name: post.author?.name || '', role: { tr: post.author?.role?.tr || '', en: post.author?.role?.en || '' } },
    terms: (post.terms || []).join(', '),
    rows: rowsFromBody(post.body),
  };
}

export function payloadFromForm(f) {
  return {
    slug: f.slug,
    date: f.date,
    status: f.status,
    title: f.title,
    excerpt: f.excerpt,
    tag: f.tag,
    author: f.author,
    terms: f.terms.split(',').map((t) => t.trim()).filter(Boolean),
    body: bodyFromRows(f.rows),
  };
}
