// Tells an open page that a newer release is live. A new worker taking over is
// not enough: pages come from the network, so the one just loaded may already be
// new. The page's own entry script settles it.
const ENTRY = /<script type="module"[^>]*src="([^"]+)"/;

export async function isStale(doc = document, get = fetch) {
  const own = doc.querySelector('script[type="module"][src]')?.getAttribute('src');
  try {
    const res = await get('/', { cache: 'no-store' });
    const live = res.ok && (await res.text()).match(ENTRY)?.[1];
    return Boolean(own && live && own !== live);
  } catch {
    return false;
  }
}

export function watchForUpdate(sw, doc = document, get = fetch, tell = () => window.dispatchEvent(new Event('ecozyon:update'))) {
  // No worker yet means this is the first visit: nothing to be behind.
  if (!sw.controller) return;
  sw.addEventListener('controllerchange', async () => {
    if (await isStale(doc, get)) tell();
  });
}
