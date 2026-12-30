// What to tell a visitor when a form endpoint does not answer ok. Shared by the
// contact, application and newsletter forms so the same failure reads the same.
//   429 → wait, 422 → something they can correct, anything else → not their fault
export function formError(t, status, data = {}) {
  const c = t.contact;
  if (status === 429) {
    return c.rateLimited.replace('{s}', Math.ceil((data.retryAfterMs || 60_000) / 1000));
  }
  if (status === 422) return data.errors?.email ? c.emailError : c.fieldsError;
  return c.sendError;
}
