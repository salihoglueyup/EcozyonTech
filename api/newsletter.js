import { handle } from './_lib/handlers/forms.js';
import { handleUnsubscribe } from './_lib/handlers/unsubscribe.js';

const ipOf = (req) =>
  (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
  req.socket?.remoteAddress ||
  '';

export default async function handler(req, res) {
  const token = req.query?.unsubscribe;
  if (token) {
    const { status, html } = await handleUnsubscribe(req.method, token);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(status).send(html);
  }
  const { status, body } = await handle('newsletter', req.method, req.body, process.env, ipOf(req));
  res.status(status).json(body);
}
