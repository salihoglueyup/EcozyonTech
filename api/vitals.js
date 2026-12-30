import { ipOf } from './_lib/handlers/forms.js';
import { handleVitals } from './_lib/handlers/vitals.js';

// Web Vitals beacon sink. Validates the metric and forwards it to an
// env-configured webhook (VITALS_WEBHOOK_URL); demo mode acks cheaply when no
// sink is set. A valid beacon returns 204 (no body) since the client uses
// sendBeacon and never reads the response.
export default async function handler(req, res) {
  const { status, body } = await handleVitals(req.method, req.body, process.env, ipOf(req));
  if (body == null) {
    res.status(status).end();
    return;
  }
  res.status(status).json(body);
}
