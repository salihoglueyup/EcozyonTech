import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { usePauseOffscreen } from './usePauseOffscreen';

let report;
const watched = [];
afterEach(() => vi.unstubAllGlobals());

function Page({ late }) {
  const ref = usePauseOffscreen();
  return (
    <main ref={ref}>
      <section id="a"><svg /></section>
      {late && <section id="b" />}
    </main>
  );
}

describe('usePauseOffscreen', () => {
  it('stills the sections that are out of sight, including ones that arrive later', async () => {
    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb) { report = cb; }
      observe(el) { watched.push(el.id); }
      disconnect() {}
    });
    const { container, rerender } = render(<Page />);
    const section = container.querySelector('#a');
    const svg = section.querySelector('svg');
    svg.pauseAnimations = vi.fn();
    svg.unpauseAnimations = vi.fn();

    act(() => report([{ target: section, isIntersecting: false }]));
    expect(section.hasAttribute('data-offscreen')).toBe(true);
    expect(svg.pauseAnimations).toHaveBeenCalled();

    act(() => report([{ target: section, isIntersecting: true }]));
    expect(section.hasAttribute('data-offscreen')).toBe(false);
    expect(svg.unpauseAnimations).toHaveBeenCalled();

    rerender(<Page late />);
    await act(async () => {});
    expect(watched).toContain('b');
  });
});
