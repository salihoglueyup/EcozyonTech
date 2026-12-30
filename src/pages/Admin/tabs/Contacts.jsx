import { useState } from 'react';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { send } from '../api';
import { ListState, TabHeader, Field, inputCls, primaryCls, quietCls, selectCls, dialogCls, headingCls, dangerLinkCls, linkCls } from '../ui';

const STATUSES = ['unread', 'read', 'in_progress', 'resolved'];
const BADGE = { unread: 'bg-emerald-700', in_progress: 'bg-amber-700', resolved: 'bg-cyan-700' };

// The server takes replies up to this long.
const MAX_REPLY = 5000;

function ReplyDialog({ a, contact, onClose, onSent, onExpired }) {
  const toast = useToast();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const res = await send(`/api/admin/contacts/${contact.id}/reply`, 'POST', { message }, onExpired);
    if (!res.ok) {
      setBusy(false);
      toast({ message: a.mail.failed, type: 'error' });
      return;
    }
    toast({ message: a.mail.sent, type: 'success' });
    onSent();
  };

  const title = a.contacts.replyTo.replace('{email}', contact.email);
  return (
    <Modal onClose={onClose} label={title} className={dialogCls}>
      <form onSubmit={submit} className="space-y-4">
        <h2 className={headingCls}>{title}</h2>
        <Field id="reply-message" label={a.mail.message}>
          <textarea id="reply-message" rows={6} required maxLength={MAX_REPLY} value={message} onChange={(e) => setMessage(e.target.value)} className={inputCls} />
        </Field>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={quietCls}>{a.mail.cancel}</button>
          <button type="submit" disabled={busy || !message.trim()} className={primaryCls}>{a.mail.send}</button>
        </div>
      </form>
    </Modal>
  );
}

export function Contacts({ a, list, onStatus, onDelete, onExpired }) {
  const [replyTo, setReplyTo] = useState(null);
  return (
    <>
      <TabHeader title={a.nav.contacts} />
      <ListState list={list} a={a}>
        {(page) => (
          <div className="space-y-4">
            {page.map((c) => (
              <div key={c.id} className={`rounded-2xl eco-card p-5 border-l-4 ${c.status === 'unread' ? 'border-l-emerald-500' : 'border-l-slate-200 dark:border-l-slate-800'}`}>
                <div className="flex flex-wrap justify-between items-start gap-3 mb-2">
                  <div>
                    <h3 className="font-display text-[16px] text-slate-900 dark:text-white flex items-center gap-2">
                      {c.name} <span className="text-sm font-normal text-slate-500 dark:text-slate-400">({c.company})</span>
                      {BADGE[c.status] && (
                        <span className={`text-[10px] text-white px-2 py-0.5 rounded-full ${BADGE[c.status]}`}>
                          {c.status === 'unread' ? a.list.new_badge : a.contacts[c.status]}
                        </span>
                      )}
                    </h3>
                    <a href={`mailto:${c.email}`} className="text-[13px] text-emerald-700 dark:text-emerald-400 hover:underline">{c.email}</a>
                  </div>
                  <div className="flex gap-3 text-[12px] items-center">
                    <select aria-label={a.contacts.statusOf.replace('{name}', c.name)} value={c.status} onChange={(e) => onStatus(c.id, e.target.value)} className={selectCls}>
                      {STATUSES.map((s) => <option key={s} value={s}>{a.contacts[s]}</option>)}
                    </select>
                    <button type="button" onClick={() => setReplyTo(c)} className={linkCls}>{a.contacts.reply}</button>
                    <button type="button" onClick={() => onDelete(c.id, 'contacts')} className={dangerLinkCls}>{a.list.delete}</button>
                  </div>
                </div>
                <div className="mt-2 text-[12px] uppercase tracking-widest text-slate-500 dark:text-slate-400 font-semibold">{c.purpose}</div>
                <div className="mt-2 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl text-[14px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{c.message}</div>
              </div>
            ))}
          </div>
        )}
      </ListState>
      {replyTo && (
        <ReplyDialog a={a} contact={replyTo} onExpired={onExpired} onClose={() => setReplyTo(null)} onSent={() => { setReplyTo(null); list.reload(); }} />
      )}
    </>
  );
}
