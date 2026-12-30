import { ipOf } from '../_lib/handlers/forms.js';
import { handleAdmin } from '../_lib/handlers/admin-router.js';
import { applyResult } from './_send.js';

// The only admin serverless function. vercel.json rewrites /api/admin/<path> to
// /api/admin?path=<path>.
export default async function handler(req, res) {
  const path = [].concat(req.query?.path ?? []).join('/').replace(/^\/+|\/+$/g, '');
  applyResult(res, await handleAdmin({
    method: req.method,
    path,
    body: req.body,
    cookie: req.headers.cookie || '',
    env: process.env,
    ip: ipOf(req),
    origin: req.headers.origin,
    host: req.headers['x-forwarded-host'] || req.headers.host,
  }));
}
