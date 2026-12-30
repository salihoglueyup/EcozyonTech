import { useRef, useState } from 'react';
import { Modal } from '@/shared/ui/Modal';
import { LIMITS } from '@/core/config/formLimits';
import { send } from '../api';
import { ListState, TabHeader, Field, inputCls, primaryCls, quietCls, dialogCls, headingCls, dangerLinkCls } from '../ui';

function Result({ a, result }) {
  const n = a.newsletter;
  const { ok, data } = result;
  if (!ok) return <p role="alert" className="text-[13.5px] text-rose-700 dark:text-rose-300">{n.failed}</p>;
  return (
    <div role="status" className="text-[13.5px] text-slate-700 dark:text-slate-300 space-y-2">
      <p>{n.sent.replace('{count}', data.count)}</p>
      {data.demo && <p>{n.demo}</p>}
      {data.failed > 0 && (
        <>
          <p className="text-rose-700 dark:text-rose-300">{n.failedTo.replace('{count}', data.failed)}</p>
          <ul className="max-h-40 overflow-auto font-mono text-[12px]">
            {data.failedAddresses?.map((email) => <li key={email}>{email}</li>)}
          </ul>
        </>
      )}
    </div>
  );
}

/** Write, confirm, send once, report. */
function BroadcastDialog({ a, onClose, onExpired }) {
  const n = a.newsletter;
  // One id per dialog: the mail service drops a batch it already has.
  const [id] = useState(() => globalThis.crypto?.randomUUID?.() ?? String(Date.now()));
  const [form, setForm] = useState({ subject: '', message: '' });
  const [step, setStep] = useState('write');
  const [result, setResult] = useState(null);
  const sent = useRef(false); // a double click lands before the next render

  const submit = async () => {
    if (sent.current) return;
    sent.current = true;
    setStep('sending');
    setResult(await send('/api/admin/newsletter/broadcast', 'POST', { ...form, id }, onExpired));
    setStep('done');
  };

  const edit = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  return (
    <Modal onClose={onClose} label={n.broadcast} className={dialogCls}>
      <h2 className={`${headingCls} mb-4`}>{n.broadcast}</h2>
      {step === 'write' && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setStep('confirm'); }}>
          <Field id="bc-subject" label={n.subject}>
            <input id="bc-subject" required maxLength={LIMITS.subject} value={form.subject} onChange={edit('subject')} className={inputCls} />
          </Field>
          <Field id="bc-message" label={n.message}>
            <textarea id="bc-message" rows={8} required maxLength={LIMITS.broadcast} value={form.message} onChange={edit('message')} className={inputCls} />
          </Field>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className={quietCls}>{a.mail.cancel}</button>
            <button type="submit" disabled={!form.subject.trim() || !form.message.trim()} className={primaryCls}>{n.next}</button>
          </div>
        </form>
      )}
      {(step === 'confirm' || step === 'sending') && (
        <div className="space-y-4">
          <p className="text-[13.5px] text-slate-700 dark:text-slate-300">{n.confirm}</p>
          <p className="text-[13.5px] font-medium text-slate-900 dark:text-slate-100">{form.subject}</p>
          <div className="flex justify-end gap-3">
            <button type="button" disabled={step === 'sending'} onClick={() => setStep('write')} className={quietCls}>{n.back}</button>
            <button type="button" disabled={step === 'sending'} onClick={submit} className={primaryCls}>
              {step === 'sending' ? n.sending : n.sendAll}
            </button>
          </div>
        </div>
      )}
      {step === 'done' && (
        <div className="space-y-4">
          <Result a={a} result={result} />
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className={primaryCls}>{n.close}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function Newsletter({ a, lang, list, onDelete, onExpired }) {
  const [writing, setWriting] = useState(false);
  return (
    <>
      <TabHeader
        title={a.nav.newsletter}
        action={<button type="button" onClick={() => setWriting(true)} className={primaryCls}>{a.newsletter.broadcast}</button>}
      />
      <ListState list={list} a={a}>
        {(page) => (
          <ul className="space-y-2">
            {page.map((s) => (
              <li key={s.id} className="flex justify-between items-center gap-3 rounded-2xl eco-card p-4">
                <div className="min-w-0 truncate font-mono text-[13px] text-slate-900 dark:text-slate-100">
                  {s.email}
                  {s.confirmed_at === null && <span className="ml-2 text-[11px] text-amber-700 dark:text-amber-300">{a.newsletter.pending}</span>}
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{new Date(s.created_at).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB')}</div>
                  <button type="button" onClick={() => onDelete(s.id, 'newsletter')} className={dangerLinkCls}>{a.list.delete}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ListState>
      {writing && <BroadcastDialog a={a} onExpired={onExpired} onClose={() => setWriting(false)} />}
    </>
  );
}
