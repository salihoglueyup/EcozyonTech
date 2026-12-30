import { listAll, remove, updateStatus } from '../db/careers.db.js';
import { requireAdmin } from '../auth/session.js';

const json = (status, body) => ({ status, body });

const MAILS = {
  interview: {
    subject: 'Mülakat Daveti',
    text: (role) => `${role} pozisyonu için yaptığınız başvuru olumlu değerlendirilmiştir. Mülakat aşaması için sizinle en kısa sürede iletişime geçeceğiz.\n\nİlginiz için teşekkürler,`,
  },
  rejected: {
    subject: 'Başvuru Sonucu',
    text: (role) => `${role} pozisyonu için yaptığınız başvuru değerlendirilmiş ancak ne yazık ki şu anki ihtiyaçlarımızla tam örtüşmemektedir. Başvurunuz veritabanımızda saklanacak olup, uygun pozisyonlar oluştuğunda sizinle tekrar iletişime geçebiliriz.\n\nBaşarılar dileriz,`,
  },
  hired: {
    subject: 'Tebrikler!',
    text: (role) => `${role} pozisyonu için işe alım süreciniz olumlu sonuçlanmıştır. Aramıza hoş geldiniz!\n`,
  },
};

const STATUSES = new Set(['unread', 'reviewing', 'interview', 'hired', 'rejected']);

// True only when the mail service accepted the message.
async function mailApplicant(status, { name, email, role }, env) {
  if (!env.RESEND_API_KEY) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(8_000),
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.CONTACT_FROM || 'Ecozyon Tech <onboarding@resend.dev>',
        to: email,
        subject: `Ecozyon Tech Kariyer - ${MAILS[status].subject} (${role})`,
        text: `Merhaba ${name},\n\n${MAILS[status].text(role)}\nEcozyon Tech Ekibi`,
      }),
    });
    if (!res.ok) console.error('[admin-careers] applicant mail rejected', res.status);
    return res.ok;
  } catch (err) {
    console.error('[admin-careers] applicant mail failed', err);
    return false;
  }
}

export async function handleAdminCareers(method, route = '', body = {}, cookieHeader = '', env = process.env) {
  if (!requireAdmin(cookieHeader, env)) {
    return json(401, { ok: false, error: 'unauthorized' });
  }

  try {
    if (method === 'GET') {
      const careers = await listAll(env);
      return json(200, { ok: true, careers });
    }

    if (method === 'PUT' && route) { 
      const id = parseInt(route, 10);
      const status = body.status || 'reviewing';
      if (!STATUSES.has(status)) return json(422, { ok: false, error: 'bad_status' });

      const applicant = await updateStatus(id, status, env);
      if (!applicant) return json(404, { ok: false, error: 'not_found' });

      // Mail only on request, and only to the address stored with the application.
      if (body.notify !== true || !Object.hasOwn(MAILS, status)) return json(200, { ok: true });
      return json(200, { ok: true, mailed: await mailApplicant(status, applicant, env) });
    }

    if (method === 'DELETE' && route) { 
      const id = parseInt(route, 10);
      const deleted = await remove(id, env);
      if (!deleted) return json(404, { ok: false, error: 'not_found' });
      return json(200, { ok: true });
    }

    return json(405, { ok: false, error: 'method_not_allowed' });
  } catch (err) {
    console.error('[admin-careers] error', err);
    return json(500, { ok: false, error: 'internal_error' });
  }
}
