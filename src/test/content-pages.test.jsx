// Slug-driven content pages: real content renders, unknown slugs leave.
import { describe, it, expect } from 'vitest';
import { render, screen, configure } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '@/app/providers/AppProvider';
import { AppRoutes } from '@/app/router';
import { CASES } from '@/core/data/cases';
import { POSTS } from '@/core/data/posts';

configure({ asyncUtilTimeout: 5000 });

const renderAt = (path) =>
  render(
    <AppProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProvider>,
  );

const h1 = (name) => screen.findByRole('heading', { level: 1, name });

describe('case study page', () => {
  it.each(CASES.map((c) => [c.slug, c]))('renders %s', async (slug, item) => {
    renderAt(`/cases/${slug}`);
    expect(await h1(item.client.tr)).toBeInTheDocument();
  });

  it('sends an unknown slug back to the index', async () => {
    renderAt('/cases/no-such-case');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('heading', { level: 1, name: CASES[0].client.tr })).toBeNull();
  });
});

describe('blog tag page', () => {
  it('lists the posts carrying the tag', async () => {
    const post = POSTS[0];
    const slug = post.tag.en.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    renderAt(`/blog/tag/${slug}`);
    expect(await screen.findByRole('heading', { level: 2, name: post.title.tr })).toBeInTheDocument();
  });
});
