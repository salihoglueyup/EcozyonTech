// What the host does with a page request, so `npm run preview` (and the browser
// tests on top of it) see the same answers: a file on disk, else the first
// vercel.json rewrite that matches, else 404.html with status 404.
const matcher = (source) => new RegExp(`^${source.replace(/:[^/]+/g, '[^/]+')}/?$`);

export function resolveStatic(pathname, { exists, rewrites }) {
  const clean = pathname.replace(/\/+$/, '');
  const found = [clean, `${clean}/index.html`].find((file) => file && exists(file));
  if (found) return { file: found, status: 200 };
  const rule = rewrites.find(({ source }) => matcher(source).test(pathname));
  if (rule) return { file: rule.destination, status: 200 };
  return { file: '/404.html', status: 404 };
}
