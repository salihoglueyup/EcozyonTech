import { useState } from 'react';
import { useToast } from '@/shared/ui/Toast';
import { Field, inputCls, labelCls } from './ui';

const blankJob = () => ({
  id: null,
  slug: '',
  status: 'draft',
  team: { tr: '', en: '' },
  type: { tr: '', en: '' },
  location: { tr: '', en: '' },
  level: { tr: '', en: '' },
  title: { tr: '', en: '' },
  desc: { tr: '', en: '' },
  responsibilities: { tr: [''], en: [''] },
  requirements: { tr: [''], en: [''] },
});

export function JobEditor({ a, initial, onCancel, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(initial || blankJob());
  const [saving, setSaving] = useState(false);
  const j = a.jobEditor;
  const e = a.editor;

  const set = (patch) => setForm(f => ({ ...f, ...patch }));
  
  const save = async () => {
    setSaving(true);
    try {
      const url = form.id ? `/api/admin/jobs/${form.id}` : '/api/admin/jobs';
      const res = await fetch(url, {
        method: form.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const why = data.error === 'slug_taken' ? e.slugTaken : data.errors ? e.fixErrors : j.saveError;
        toast({ message: why, type: 'error' });
        return;
      }
      toast({ message: j.saved, type: 'success' });
      onSaved();
    } catch {
      toast({ message: j.saveError, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl eco-card p-6">
      <h2 className="mb-5 font-display text-[18px] tracking-tight text-slate-900 dark:text-slate-100">{form.id ? j.editTitle : j.createTitle}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="j-slug" label={e.slug}>
          <input id="j-slug" className={inputCls} value={form.slug} onChange={(ev) => set({ slug: ev.target.value })} />
        </Field>
        <Field id="j-status" label={e.status}>
          <select id="j-status" className={inputCls} value={form.status} onChange={(ev) => set({ status: ev.target.value })}>
            <option value="draft">{e.statusDraft}</option>
            <option value="published">{e.statusPublished}</option>
          </select>
        </Field>
      </div>
      <BilingualField label={j.title} value={form.title} onChange={v => set({ title: v })} />
      <BilingualField label={j.desc} value={form.desc} onChange={v => set({ desc: v })} textarea />
      <div className="grid gap-4 sm:grid-cols-2">
        <BilingualField label={j.team} value={form.team} onChange={v => set({ team: v })} />
        <BilingualField label={j.type} value={form.type} onChange={v => set({ type: v })} />
        <BilingualField label={j.location} value={form.location} onChange={v => set({ location: v })} />
        <BilingualField label={j.level} value={form.level} onChange={v => set({ level: v })} />
      </div>
      
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={onCancel} className="rounded-full px-4 py-2 text-[13px] text-slate-600 dark:text-slate-300 hover:bg-slate-900/[.05] dark:hover:bg-white/[.06]">{e.cancel}</button>
        <button type="button" onClick={save} disabled={saving} className="rounded-full bg-slate-900 dark:bg-white px-5 py-2 text-[13px] font-medium text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-60 transition">
          {saving ? e.saving : e.save}
        </button>
      </div>
    </div>
  );
}

function BilingualField({ label, value, onChange, textarea }) {
  return (
    <div className="mt-4">
      <span className={labelCls}>{label}</span>
      <div className="grid gap-2 sm:grid-cols-2">
        {['tr', 'en'].map(l => (
          <div key={l}>
            {textarea ? (
              <textarea aria-label={`${label} (${l.toUpperCase()})`} rows={2} className={inputCls} value={value[l]} onChange={e => onChange({...value, [l]: e.target.value})} placeholder={l.toUpperCase()} />
            ) : (
              <input aria-label={`${label} (${l.toUpperCase()})`} className={inputCls} value={value[l]} onChange={e => onChange({...value, [l]: e.target.value})} placeholder={l.toUpperCase()} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
