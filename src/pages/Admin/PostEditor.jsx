import { useEffect, useState } from 'react';
import { useToast } from '@/shared/ui/Toast';
import { useApp } from '@/app/providers/AppProvider';
import { slugify } from '@/core/data/posts';
import { bodyFromRows, payloadFromForm } from './postForm';
import { inputCls, labelCls, Field } from './ui';

export function PostEditor({ a, initial, onCancel, onSaved }) {
  const e = a.editor;
  const toast = useToast();
  const { lang } = useApp();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  // Auto-derive the slug from the EN title until the editor touches it by hand.
  // Editing an existing post starts "touched" so we never clobber its slug.
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (slugTouched) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm((f) => ({ ...f, slug: slugify(f.title.en) }));
  }, [form.title.en, slugTouched]);

  const setRow = (i, patch) =>
    setForm((f) => ({ ...f, rows: f.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));
  const addRow = (type) => setForm((f) => ({ ...f, rows: [...f.rows, { type, tr: '', en: '' }] }));
  const removeRow = (i) => setForm((f) => ({ ...f, rows: f.rows.filter((_, j) => j !== i) }));
  const moveRow = (i, dir) =>
    setForm((f) => {
      const j = i + dir;
      if (j < 0 || j >= f.rows.length) return f;
      const rows = [...f.rows];
      [rows[i], rows[j]] = [rows[j], rows[i]];
      return { ...f, rows };
    });

  const save = async () => {
    setErrors({});
    setSaving(true);
    try {
      const url = form.id ? `/api/admin/posts/${form.id}` : '/api/admin/posts';
      const res = await fetch(url, {
        method: form.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadFromForm(form)),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.errors) setErrors(data.errors);
        toast({ message: data.error === 'slug_taken' ? e.slugTaken : a.toast.saveError, type: 'error' });
        return;
      }
      toast({ message: a.toast.saved, type: 'success' });
      // Surface the social-publish result (silently dropped before): on publish
      // the API returns published.social = [{provider,posted,demo,error}].
      const li = data.published?.social?.find((s) => s.provider === 'linkedin');
      if (li?.posted) toast({ message: a.toast.linkedinPosted, type: 'success' });
      else if (li?.demo) toast({ message: a.toast.linkedinDemo, type: 'info' });
      else if (li) toast({ message: a.toast.linkedinError, type: 'error' });
      onSaved();
    } catch {
      toast({ message: a.toast.saveError, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const hasErrors = Object.keys(errors).length > 0;
  // Light client-side gate that complements the server's 422: every required
  // bilingual field present + at least one non-empty body row.
  const canSave = Boolean(
    form.title.tr && form.title.en &&
      form.excerpt.tr && form.excerpt.en &&
      form.tag.tr && form.tag.en &&
      form.author.name.trim() &&
      form.rows.some((r) => (r.tr || '').trim() || (r.en || '').trim()),
  );

  return (
    <div className="rounded-2xl eco-card p-6">
      <h2 className="mb-5 font-display text-[18px] tracking-tight text-slate-900 dark:text-slate-100">
        {form.id ? e.editTitle : e.createTitle}
      </h2>

      {hasErrors && (
        <div role="alert" className="mb-5 rounded-xl px-4 py-2.5 text-[13px] bg-rose-50 dark:bg-rose-500/[.12] text-rose-700 dark:text-rose-300 ring-1 ring-rose-500/20">
          {e.fixErrors}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="f-slug" label={`${e.slug} ${errors.slug ? '⚠' : ''}`}>
          <input id="f-slug" className={inputCls} value={form.slug} onChange={(ev) => { set({ slug: ev.target.value }); setSlugTouched(true); }} placeholder={e.slugHint} />
        </Field>
        <Field id="f-date" label={`${e.date} ${errors.date ? '⚠' : ''}`}>
          <input id="f-date" type="date" className={inputCls} value={form.date} onChange={(ev) => set({ date: ev.target.value })} />
        </Field>
        <Field id="f-status" label={e.status}>
          <select id="f-status" className={inputCls} value={form.status} onChange={(ev) => set({ status: ev.target.value })}>
            <option value="draft">{e.statusDraft}</option>
            <option value="published">{e.statusPublished}</option>
          </select>
        </Field>
        <Field id="f-terms" label={e.terms}>
          <input id="f-terms" className={inputCls} value={form.terms} onChange={(ev) => set({ terms: ev.target.value })} placeholder={e.termsHint} />
        </Field>
      </div>

      <BilingualField id="title" label={`${e.titleField} ${errors.title ? '⚠' : ''}`} e={e} value={form.title} onChange={(v) => set({ title: v })} />
      <BilingualField id="excerpt" label={`${e.excerpt} ${errors.excerpt ? '⚠' : ''}`} e={e} value={form.excerpt} onChange={(v) => set({ excerpt: v })} textarea />
      <BilingualField id="tag" label={`${e.tag} ${errors.tag ? '⚠' : ''}`} e={e} value={form.tag} onChange={(v) => set({ tag: v })} />

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field id="f-author" label={`${e.authorName} ${errors.author ? '⚠' : ''}`}>
          <input id="f-author" className={inputCls} value={form.author.name} onChange={(ev) => set({ author: { ...form.author, name: ev.target.value } })} />
        </Field>
      </div>
      <BilingualField
        id="role"
        label={e.authorRole}
        e={e}
        value={form.author.role}
        onChange={(v) => set({ author: { ...form.author, role: v } })}
      />

      {/* Body blocks */}
      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <span className={`${labelCls} mb-0`}>{`${e.body} ${errors.body ? '⚠' : ''}`}</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => addRow('heading')} className="rounded-full bg-slate-900/[.05] dark:bg-white/[.06] px-3 py-1 text-[12px] text-slate-700 dark:text-slate-300 hover:bg-slate-900/[.1]">{e.addHeading}</button>
            <button type="button" onClick={() => addRow('paragraph')} className="rounded-full bg-slate-900/[.05] dark:bg-white/[.06] px-3 py-1 text-[12px] text-slate-700 dark:text-slate-300 hover:bg-slate-900/[.1]">{e.addParagraph}</button>
          </div>
        </div>
        <ul className="space-y-3">
          {form.rows.map((row, i) => (
            <li key={i} className="rounded-xl ring-1 ring-slate-900/[.08] dark:ring-white/[.08] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wide font-semibold text-slate-500 dark:text-slate-400">{row.type === 'heading' ? e.heading : e.paragraph}</span>
                <div className="flex gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <button type="button" aria-label={e.moveUp} onClick={() => moveRow(i, -1)} className="hover:text-slate-700 dark:hover:text-slate-200">↑</button>
                  <button type="button" aria-label={e.moveDown} onClick={() => moveRow(i, 1)} className="hover:text-slate-700 dark:hover:text-slate-200">↓</button>
                  <button type="button" aria-label={e.remove} onClick={() => removeRow(i)} className="hover:text-rose-600">✕</button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <RowInput id={`row-${i}-tr`} lang={e.tr} heading={row.type === 'heading'} value={row.tr} onChange={(val) => setRow(i, { tr: val })} />
                <RowInput id={`row-${i}-en`} lang={e.en} heading={row.type === 'heading'} value={row.en} onChange={(val) => setRow(i, { en: val })} />
              </div>
            </li>
          ))}
        </ul>
      </div>

      {preview && (
        <div className="mt-6 rounded-xl ring-1 ring-cyan-500/20 bg-cyan-500/[.03] p-5">
          <div className="mb-3 text-[11px] uppercase tracking-wide font-semibold text-cyan-700 dark:text-cyan-400">{e.preview}</div>
          <h3 className="font-display text-[22px] tracking-tight text-slate-900 dark:text-slate-100">{form.title[lang] || '—'}</h3>
          {form.excerpt[lang] && <p className="mt-2 text-[14px] text-slate-600 dark:text-slate-400">{form.excerpt[lang]}</p>}
          <div className="mt-4 space-y-4">
            {bodyFromRows(form.rows)[lang].map((b, i) =>
              typeof b === 'object' && b ? (
                <h2 key={i} id={b.id} className="font-display text-[18px] tracking-tight text-slate-900 dark:text-slate-100">{b.h}</h2>
              ) : (
                <p key={i} className="text-[15px] text-slate-700 dark:text-slate-300 leading-[1.7]">{b}</p>
              ),
            )}
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setPreview((p) => !p)}
          aria-pressed={preview}
          className="rounded-full px-4 py-2 text-[13px] text-slate-600 dark:text-slate-300 ring-1 ring-slate-900/[.1] dark:ring-white/[.1] hover:ring-cyan-500/30 transition"
        >
          {e.preview}
        </button>
        <div className="flex gap-3">
          <button type="button" onClick={onCancel} className="rounded-full px-4 py-2 text-[13px] text-slate-600 dark:text-slate-300 hover:bg-slate-900/[.05] dark:hover:bg-white/[.06]">{e.cancel}</button>
          <button type="button" onClick={save} disabled={saving || !canSave} className="rounded-full bg-slate-900 dark:bg-white px-5 py-2 text-[13px] font-medium text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-60 transition">
            {saving ? e.saving : e.save}
          </button>
        </div>
      </div>
    </div>
  );
}

function BilingualField({ id, label, e, value, onChange, textarea }) {
  return (
    <div className="mt-4">
      <span className={labelCls}>{label}</span>
      <div className="grid gap-2 sm:grid-cols-2">
        {['tr', 'en'].map((lang) => (
          <div key={lang}>
            <label htmlFor={`${id}-${lang}`} className="sr-only">{`${label} (${e[lang]})`}</label>
            {textarea ? (
              <textarea id={`${id}-${lang}`} rows={2} className={inputCls} value={value[lang]} onChange={(ev) => onChange({ ...value, [lang]: ev.target.value })} placeholder={e[lang]} />
            ) : (
              <input id={`${id}-${lang}`} className={inputCls} value={value[lang]} onChange={(ev) => onChange({ ...value, [lang]: ev.target.value })} placeholder={e[lang]} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function RowInput({ id, lang, heading, value, onChange }) {
  return (
    <div>
      <label htmlFor={id} className="sr-only">{lang}</label>
      {heading ? (
        <input id={id} className={inputCls} value={value} onChange={(ev) => onChange(ev.target.value)} placeholder={lang} />
      ) : (
        <textarea id={id} rows={3} className={inputCls} value={value} onChange={(ev) => onChange(ev.target.value)} placeholder={lang} />
      )}
    </div>
  );
}
