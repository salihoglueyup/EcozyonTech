import { describe, it, expect } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { AppProvider } from '@/app/providers/AppProvider';
import { UpdateNotice } from './UpdateNotice';

describe('UpdateNotice', () => {
  it('appears only when a new version is announced', () => {
    render(<AppProvider><UpdateNotice /></AppProvider>);
    expect(screen.queryByRole('button', { name: 'Yenile' })).toBeNull();
    act(() => { window.dispatchEvent(new Event('ecozyon:update')); });
    expect(screen.getByRole('status')).toHaveTextContent('Yeni sürüm hazır');
    expect(screen.getByRole('button', { name: 'Yenile' })).toBeInTheDocument();
  });
});
