// English pages live under /en; Turkish ones keep the bare address.
const EN = /^\/en(?=\/|\?|#|$)/;

export const langOf = (url) => (EN.test(url) ? 'en' : 'tr');

export function toLang(url, lang) {
  const bare = url.replace(EN, '').replace(/^(?=\?|#|$)/, '/');
  if (lang !== 'en') return bare;
  return `/en${bare.replace(/^\/(?=\?|#|$)/, '')}`;
}
