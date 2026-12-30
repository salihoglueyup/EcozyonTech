// Names the service worker's cache after the built files, so every release that
// changes anything starts a fresh cache and nothing else does.
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

export async function stampServiceWorker(dist) {
  const sw = join(dist, 'sw.js');
  const entries = await readdir(dist, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name))
    .filter((f) => f !== sw)
    .sort();
  const hash = createHash('sha256');
  for (const f of files) hash.update(relative(dist, f)).update(await readFile(f));
  const version = hash.digest('hex').slice(0, 10);
  await writeFile(sw, (await readFile(sw, 'utf8')).replace('__VERSION__', version));
}
