import { describe, it, expect, vi } from 'vitest';
import { render, screen, configure } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '@/app/providers/AppProvider';
import { AppRoutes } from '@/app/router';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { POSTS } from '@/core/data/posts';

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
