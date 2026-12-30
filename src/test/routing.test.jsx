import { describe, it, expect, vi } from 'vitest';
import { render, screen, configure, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '@/app/providers/AppProvider';
import { AppRoutes } from '@/app/router';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { POSTS } from '@/core/data/posts';
import { AboutBento } from '@/features/about';
import { ECO_I18N } from '@/core/i18n/dictionary';

// jsdom has no WebGL: a resolved globe chunk would crash the tree and leave
// nothing to assert on.
vi.mock('@/shared/3d/LazyGlobes', () => ({ EcoGlobe: () => null, WorldGlobe: () => null }));

// The first render of a route waits on its lazy chunk, which can exceed the 1s
// default when the suite runs under coverage.
configure({ asyncUtilTimeout: 5000 });

function renderAt(path) {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProvider>,
  );
}

describe('routing', () => {
  it('renders the 404 page for an unknown path', async () => {
    renderAt('/definitely-not-a-route');
    expect(await screen.findByText('404')).toBeInTheDocument();
  });

  it('renders a blog post by slug param', async () => {
    const post = POSTS[0];
    renderAt(`/blog/${post.slug}`);
    expect(await screen.findByRole('heading', { level: 1, name: post.title.tr })).toBeInTheDocument();
  });

  it('handles an unknown blog slug gracefully', async () => {
    renderAt('/blog/no-such-post');
    // Unknown slug renders the real 404 page (consistent dead-end UX).
    expect(await screen.findByText('404')).toBeInTheDocument();
  });

  it('exposes a skip link and a main landmark for a11y', () => {
    const { container } = renderAt('/');
    // Language-agnostic: a non-empty anchor that targets the main landmark.
    const skip = container.querySelector('a[href="#main"]');
    expect(skip).toBeTruthy();
    expect(skip.textContent.trim().length).toBeGreaterThan(0);
    expect(container.querySelector('main#main')).toBeTruthy();
  });
});

describe('route announcer', () => {
  const region = (c) => c.querySelector('.sr-only[aria-atomic="true"]');

  // On the first load the screen reader reads the page itself, and the title may
  // still be the prerendered (Turkish) one.
  it('stays silent on the first load and speaks after a navigation', async () => {
    document.title = 'Prerendered title';
    const { container } = renderAt('/no-such-page');
    await screen.findByText('404');
    await new Promise((done) => setTimeout(done, 300));
    expect(region(container).textContent).toBe('');

    fireEvent.click(container.querySelector('main a[href="/about"], main a[href="/contact"], main a[href="/"]'));
    await waitFor(() => expect(region(container).textContent).not.toBe(''));
  });
});

// A lazy page sets its title whenever its chunk arrives, not on a schedule.
describe('route announcer with a slow page', () => {
  it('follows a title that is set late', async () => {
    const { container } = renderAt('/no-such-page');
    await screen.findByText('404');
    fireEvent.click(container.querySelector('main a[href="/about"], main a[href="/contact"], main a[href="/"]'));
    await new Promise((done) => setTimeout(done, 1300));
    document.title = 'Arrived late';
    await waitFor(() => expect(container.querySelector('.sr-only[aria-atomic="true"]').textContent).toBe('Arrived late'));
  });
});

describe('culture gallery', () => {
  it('leaves the whole section out when none of its photos exist', async () => {
    vi.stubGlobal('Image', class {
      set src(_) {
        queueMicrotask(() => this.onerror?.());
      }
    });
    render(
      <AppProvider>
        <MemoryRouter>
          <AboutBento t={ECO_I18N.tr} lang="tr" />
        </MemoryRouter>
      </AppProvider>,
    );
    await waitFor(() => expect(screen.queryByText(ECO_I18N.tr.about.culture.title)).toBeNull());
    // the rest of the page is untouched
    expect(screen.getByText(ECO_I18N.tr.about.timeline.title)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});

describe('ErrorBoundary', () => {
  it('renders a fallback when a child throws', () => {
    const Boom = () => {
      throw new Error('boom');
    };
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <AppProvider>
        <MemoryRouter>
          <ErrorBoundary>
            <Boom />
          </ErrorBoundary>
        </MemoryRouter>
      </AppProvider>,
    );
    expect(screen.getByText(/something went wrong|bir şeyler ters gitti/i)).toBeInTheDocument();
    spy.mockRestore();
  });
});
