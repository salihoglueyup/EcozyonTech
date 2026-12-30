import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { CustomCursor } from '@/shared/ui/CustomCursor';
import { MouseTrail } from '@/shared/ui/MouseTrail';
import { TiltCard } from '@/shared/ui/TiltCard';

const reduce = (matches) =>
  vi.stubGlobal('matchMedia', (query) => ({
    matches: matches && query.includes('reduced-motion'),
    addEventListener() {},
    removeEventListener() {},
  }));

afterEach(() => vi.unstubAllGlobals());

describe('pointer effects under reduced motion', () => {
  it('draw no cursor or trail, and do not tilt', () => {
    reduce(true);
    const { container } = render(
      <MemoryRouter>
        <CustomCursor />
        <MouseTrail />
        <TiltCard className="tilt">card</TiltCard>
      </MemoryRouter>,
    );
    fireEvent.mouseMove(window, { clientX: 10, clientY: 10 });
    fireEvent.mouseMove(container.querySelector('.tilt'), { clientX: 10, clientY: 10 });
    expect(container.querySelector('.rounded-full')).toBeNull();
    expect(container.querySelector('.tilt').style.transform).toBe('');
  });
});

describe('animated drawings', () => {
  const sources = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? sources(join(dir, e.name)) : /\.jsx$/.test(e.name) && !/test|Animate\.jsx/.test(e.name) ? [join(dir, e.name)] : [],
    );

  it('go through <Animate>, with fixed values', () => {
    for (const file of sources('src/features').filter((f) => !f.includes('dev-tweaks'))) {
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/<animate[\s>]/);
      expect(text, file).not.toMatch(/(dur|opacity)=\{[^}]*Math\.random/);
    }
  });
});
