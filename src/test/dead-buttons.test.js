import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

// A button that neither handles a click nor submits a form does nothing when
// pressed. Draw those as text, or make them do something.
const root = resolve(process.cwd(), 'src');
// Vendored design panel (dev only) and the styleguide, whose buttons are samples.
const SKIP = /features[\\/]dev-tweaks|pages[\\/]Styleguide|\.test\./;

const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

// The opening tag, up to the ">" that is not inside {…} or a string.
function openingTag(source, start) {
  let depth = 0;
  let quote = '';
  for (let i = start; i < source.length; i += 1) {
    const c = source[i];
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '{') depth += 1;
    else if (c === '}') depth -= 1;
    else if (c === '>' && depth === 0) return source.slice(start, i + 1);
  }
  return source.slice(start);
}

describe('buttons', () => {
  it('all do something when pressed', () => {
    const dead = [];
    for (const file of files(root).filter((f) => /\.jsx$/.test(f) && !SKIP.test(f))) {
      // Blank out block comments (usage examples) without moving any line.
      const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
      for (const match of source.matchAll(/<(?:motion\.)?button\b/g)) {
        const tag = openingTag(source, match.index);
        if (/\bon[A-Z]\w*=|type="submit"|\{\.\.\./.test(tag)) continue;
        const line = source.slice(0, match.index).split('\n').length;
        dead.push(`${relative(root, file).replace(/\\/g, '/')}:${line}`);
      }
    }
    expect(dead).toEqual([]);
  });
});
