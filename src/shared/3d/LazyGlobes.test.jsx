import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';

const loaded = vi.fn();
vi.mock('./WorldGlobe', () => {
  loaded();
  return { WorldGlobe: () => <div>globe drawn</div> };
});
vi.mock('@/app/providers/AppProvider', () => ({ useApp: () => ({ lang: 'en' }) }));

let intersect;
const observe = () =>
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb) { intersect = () => cb([{ isIntersecting: true }]); }
    observe() {}
    disconnect() {}
  });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const mount = async () => {
  const { WorldGlobe } = await import('./LazyGlobes');
  render(<WorldGlobe />);
};

describe('lazy globes', () => {
  it('fetch nothing until they come near the screen', async () => {
    observe();
    await mount();
    expect(loaded).not.toHaveBeenCalled();
    // Text that later vanishes would count as the page jumping.
    expect(document.body.textContent).toBe('');
    await act(async () => intersect());
    expect(await screen.findByText('globe drawn')).toBeTruthy();
  });

  it('wait to be asked when the reader is saving data', async () => {
    observe();
    vi.stubGlobal('navigator', { connection: { saveData: true } });
    await mount();
    await act(async () => intersect());
    expect(screen.queryByText('globe drawn')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show the 3D globe' }));
    expect(await screen.findByText('globe drawn')).toBeTruthy();
  });
});
