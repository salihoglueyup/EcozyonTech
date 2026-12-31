import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '@/app/providers/AppProvider';
import { ToastProvider } from '@/shared/ui/Toast';
import AssessmentPage from '@/pages/Assessment';
import Navbar from '@/layouts/Main/Navbar';
import CommandPalette from '@/shared/ui/CommandPalette';
import { JOBS, searchJobs } from '@/core/data/jobs';
import { searchHelp } from '@/core/data/help';
import { filterCommands } from '@/shared/ui/commands';

const mount = (ui) =>
  render(
    <AppProvider>
      <ToastProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </ToastProvider>
    </AppProvider>,
  );

afterEach(() => vi.useRealTimers());

const step = () => document.body.textContent.match(/(\d)\/4/)?.[1];
const wait = (ms) => act(() => vi.advanceTimersByTime(ms));

describe('F16.5-6 assessment input', () => {
  const press = (key, extra) => act(() => { fireEvent.keyDown(document.body, { key, ...extra }); });

  it('advances one question for two quick presses', () => {
    vi.useFakeTimers();
    mount(<AssessmentPage />);
    press('a');
    press('b');
    wait(1000);
    expect(step()).toBe('2');
  });

  it('ignores shortcuts and typing in a field', () => {
    vi.useFakeTimers();
    mount(<><input aria-label="other" /><AssessmentPage /></>);
    press('a', { ctrlKey: true });
    press('a', { metaKey: true });
    act(() => { fireEvent.keyDown(screen.getByLabelText('other'), { key: 'a' }); });
    wait(1000);
    expect(step()).toBe('1');
  });
});

describe('F16.7 Turkish capital İ', () => {
  it('matches plain typing', () => {
    expect(searchJobs(JOBS, 'istanbul', 'tr').length).toBeGreaterThan(0);
    expect(filterCommands([{ label: 'İletişim' }], 'iletişim')).toHaveLength(1);
    const entry = { q: { tr: 'İptal' }, a: { tr: '' }, category: { tr: '' } };
    expect(searchHelp([entry], 'iptal', 'tr')).toHaveLength(1);
  });
});

describe('F16.8 mobile menu', () => {
  it('is a modal dialog that takes focus and locks scroll', () => {
    mount(<Navbar />);
    const opener = screen.getByRole('button', { name: /menüyü aç|open menu/i });
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    act(() => { fireEvent.keyDown(document.activeElement, { key: 'Escape' }); });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(opener);
  });
});

describe('F16.9 command palette', () => {
  it('scrolls the highlighted row into view', () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = function scrollIntoView() { scrolled(this.getAttribute('aria-selected')); };
    mount(<CommandPalette initialOpen />);
    scrolled.mockClear();
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
    expect(scrolled).toHaveBeenCalledWith('true');
    delete Element.prototype.scrollIntoView;
  });
});

describe('F16.10 globe on touch screens', () => {
  it('leaves vertical swipes to the page', () => {
    const src = readFileSync('src/shared/3d/WorldGlobe.jsx', 'utf8');
    expect(src).toMatch(/touchAction = ['"]pan-y['"]/);
  });
});
