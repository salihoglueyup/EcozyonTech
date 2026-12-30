import { handle } from './_lib/handlers/forms.js';
import { handleConfirm, handleUnsubscribe } from './_lib/handlers/unsubscribe.js';

const ipOf = (req) =>
  (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
  req.socket?.remoteAddress ||
  '';

export default async function handler(req, res) {
  const { unsubscribe, confirm } = req.query || {};
  if (unsubscribe || confirm) {
    const run = confirm ? handleConfirm : handleUnsubscribe;
    const { status, html } = await run(req.method, confirm || unsubscribe);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(status).send(html);
  }
  const { status, body } = await handle('newsletter', req.method, req.body, process.env, ipOf(req));
  res.status(status).json(body);
}
