import { describe, it, expect, vi } from 'vitest';
import { ECO_I18N } from '@/core/i18n/dictionary';

// jsdom has no WebGL: stub the lazy globes so a resolved chunk cannot crash a page.
vi.mock('@/shared/3d/LazyGlobes', () => ({ EcoGlobe: () => null, WorldGlobe: () => null }));
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '@/app/providers/AppProvider';

import HomePage from '@/pages/Home';
import ServicesPage from '@/pages/Services';
import ImpactPage from '@/pages/Impact';
import AboutPage from '@/pages/About';
import BlogPage from '@/pages/Blog';
import CareersPage from '@/pages/Careers';
import ContactPage from '@/pages/Contact';
import LegalPage from '@/pages/Legal';

const pages = {
  Home: HomePage,
  Services: ServicesPage,
  Impact: ImpactPage,
  About: AboutPage,
  Blog: BlogPage,
  Careers: CareersPage,
  Contact: ContactPage,
  Legal: LegalPage,
};

function renderPage(Page) {
  return render(
    <AppProvider>
      <MemoryRouter>
        <Page />
      </MemoryRouter>
    </AppProvider>,
  );
}

describe('page smoke render', () => {
  for (const [name, Page] of Object.entries(pages)) {
    it(`${name} mounts without throwing and renders a section`, () => {
      const { container } = renderPage(Page);
      expect(container.querySelector('section, h1')).toBeTruthy();
    });
  }

  it('Home sets the document title', () => {
    renderPage(HomePage);
    expect(document.title).toContain('Ecozyon Tech');
  });

  it('About renders the journey timeline with all milestones', () => {
    const { getByText, getAllByText } = renderPage(AboutPage);
    expect(getByText('// Yolculuğumuz')).toBeTruthy(); // eyebrow (default tr)
    for (const item of ECO_I18N.tr.about.timeline.items) {
      expect(getByText(item.title)).toBeTruthy();
    }
    expect(getAllByText('2026').length).toBeGreaterThanOrEqual(2); // two milestones share 2026
  });
});
