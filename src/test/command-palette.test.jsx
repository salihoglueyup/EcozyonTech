import { describe, it, expect } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AppProvider } from '@/app/providers/AppProvider';
import CommandPalette from '@/shared/ui/CommandPalette';

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function setup() {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={['/']}>
        <CommandPalette />
        <LocationProbe />
      </MemoryRouter>
    </AppProvider>,
  );
}

describe('CommandPalette', () => {
  it('renders nothing until opened', () => {
    setup();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens on Ctrl/⌘+K and closes on Escape', async () => {
    setup();
    act(() => { fireEvent.keyDown(window, { key: 'k', ctrlKey: true }); });
    expect(await screen.findByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens via the ecozyon:cmdk event (navbar affordance)', async () => {
    setup();
    act(() => { window.dispatchEvent(new Event('ecozyon:cmdk')); });
    expect(await screen.findByRole('combobox')).toBeTruthy();
  });

  it('filters by query and navigates to the chosen page', async () => {
    const user = userEvent.setup();
    setup();
    act(() => { window.dispatchEvent(new Event('ecozyon:cmdk')); });

    await user.type(await screen.findByRole('combobox'), 'hizmet'); // tr: Hizmetler
    // Full-content search may surface several hits; the Services page (a title
    // match) ranks first. Choosing it navigates and closes the palette.
    const options = screen.getAllByRole('option');
    expect(options.length).toBeGreaterThanOrEqual(1);
    expect(options[0]).toHaveTextContent(/hizmet/i);
    await user.click(options[0]);

    expect(screen.getByTestId('loc')).toHaveTextContent('/services');
    expect(screen.queryByRole('dialog')).toBeNull(); // closes after navigating
  });

  it('floats recently-viewed posts to the top of the empty-query view', async () => {
    localStorage.setItem('ecozyon.recents', JSON.stringify(['community-challenges']));
    setup();
    act(() => { window.dispatchEvent(new Event('ecozyon:cmdk')); });
    await screen.findByRole('combobox');
    const first = screen.getAllByRole('option')[0];
    expect(first).toHaveTextContent(/topluluk/i); // the community post, tr title
    localStorage.removeItem('ecozyon.recents');
  });

  it('shows a no-results message for an unmatched query', async () => {
    const user = userEvent.setup();
    setup();
    act(() => { window.dispatchEvent(new Event('ecozyon:cmdk')); });
    await user.type(await screen.findByRole('combobox'), 'zzzznotfound');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText(/sonuç bulunamadı/i)).toBeTruthy();
  });
});

describe('search asked for before the palette had loaded', () => {
  it('opens as soon as it mounts', async () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <CommandPalette initialOpen />
        </MemoryRouter>
      </AppProvider>,
    );
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });
});
