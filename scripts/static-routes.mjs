// What the host does with a page request, so `npm run preview` (and the browser
// tests on top of it) see the same answers: a file on disk, else the first
// vercel.json rewrite that matches, else 404.html with status 404.
// vercel.json sources: ':name' is one path segment, ':name(regex)' a custom one.
const PARAM = /:(\w+)(\((?:[^()]|\([^()]*\))*\))?/g;

function match(source, pathname) {
  const names = [];
  const pattern = source.replace(PARAM, (_, name, custom) => {
    names.push(name);
    return custom || '([^/]+)';
  });
  const found = new RegExp(`^${pattern}/?$`).exec(pathname);
  return found && Object.fromEntries(names.map((name, i) => [name, found[i + 1]]));
}

export function resolveStatic(pathname, { exists, rewrites, redirects = [], query }) {
  for (const { source, has = [], destination, permanent } of redirects) {
    const params = has.every((h) => query?.get(h.key) === h.value) && match(source, pathname);
    if (params) {
      const location = destination.replace(/:(\w+)/g, (_, name) => params[name]);
      return { location, status: permanent ? 308 : 307 };
    }
  }
  const clean = pathname.replace(/\/+$/, '');
  const found = [clean, `${clean}/index.html`].find((file) => file && exists(file));
  if (found) return { file: found, status: 200 };
  const rule = rewrites.find(({ source }) => match(source, pathname));
  if (rule) return { file: rule.destination, status: 200 };
  return { file: '/404.html', status: 404 };
}
