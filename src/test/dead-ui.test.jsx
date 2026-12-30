import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DeveloperPreview } from '@/features/home-extras/DeveloperPreview';
import { UseCases } from '@/features/use-cases';
import { DashboardPreview } from '@/features/dashboard';
import { ECO_I18N } from '@/core/i18n/dictionary';
import { AppProvider } from '@/app/providers/AppProvider';

vi.mock('@/shared/3d/LazyGlobes', () => ({ WorldGlobe: () => null, EcoGlobe: () => null }));

afterEach(() => vi.restoreAllMocks());

const show = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('developer section', () => {
  it('links to the docs and the repository', () => {
    show(
      <AppProvider>
        <DeveloperPreview />
      </AppProvider>,
    );
    expect(screen.getByRole('link', { name: 'Belgeleri oku' })).toHaveAttribute('href', '/developers');
    expect(screen.getByRole('link', { name: 'GitHub’da gör' })).toHaveAttribute(
      'href',
      'https://github.com/salihoglueyup/EcozyonTech',
    );
  });
});

describe('sample ESG report', () => {
  it('downloads the figures it shows as CSV', async () => {
    let blob;
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn((b) => ((blob = b), 'blob:x')), revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    show(<UseCases t={ECO_I18N.en} lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${ECO_I18N.en.useCases.personas[2].label}`) }));
    fireEvent.click(screen.getByRole('button', { name: 'Download CSV' }));

    expect(click).toHaveBeenCalled();
    // jsdom's Blob is not the one Response reads, so go through its FileReader.
    const text = await new Promise((done) => {
      const reader = new FileReader();
      reader.onload = () => done(reader.result);
      reader.readAsText(blob);
    });
    expect(text).toContain('"Scope 1","412 t"');
    expect(text).toContain('"GRI 305-3 Other indirect","47% complete"');
  });
});

describe('dashboard suggestions', () => {
  it('can be applied, and "similar" opens the insights', () => {
    show(<DashboardPreview t={ECO_I18N.en} lang="en" />);
    const apply = screen.getByRole('button', { name: 'Apply suggestion' });
    fireEvent.click(apply);
    expect(apply).toHaveAttribute('aria-pressed', 'true');
    expect(apply).toHaveTextContent('Applied');
    fireEvent.click(screen.getByRole('button', { name: 'Show similar' }));
    expect(screen.getByText("This week's insights")).toBeInTheDocument();
  });
});
