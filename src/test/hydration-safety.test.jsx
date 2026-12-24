// The prerendered HTML is hydrated, so a component's first render must not
// depend on anything only the browser knows.
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { SpotlightCard } from '@/shared/ui/SpotlightCard';
import { ImpactMap } from '@/features/impact-map';
import { ECO_I18N } from '@/core/i18n/dictionary';
import { AppProvider } from '@/app/providers/AppProvider';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/shared/3d/LazyGlobes', () => ({ EcoGlobe: () => null, WorldGlobe: () => null }));

const impact = () =>
  renderToString(
    <AppProvider>
      <MemoryRouter>
        <ImpactMap t={ECO_I18N.tr} />
      </MemoryRouter>
    </AppProvider>,
  );

describe('first render is the same on server and client', () => {
  it('SpotlightCard does not branch on pointer type', () => {
    expect(renderToString(<SpotlightCard>x</SpotlightCard>)).not.toContain('aria-hidden');
  });

  it('ImpactMap does not branch on the browser language', () => {
    const spy = vi.spyOn(navigator, 'language', 'get');
    spy.mockReturnValue('de-DE');
    const german = impact();
    spy.mockReturnValue('tr-TR');
    expect(german).toBe(impact());
    spy.mockRestore();
  });
});
