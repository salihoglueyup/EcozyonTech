// Longest value each public form field takes. The forms stop the visitor there
// and api/_lib/handlers/forms.js cuts anything longer.
export const LIMITS = { name: 80, company: 120, email: 160, role: 120, purpose: 80, message: 2000, subject: 200, broadcast: 10000 };
