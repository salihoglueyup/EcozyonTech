import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppProvider } from '@/app/providers/AppProvider';
import { ECO_I18N } from '@/core/i18n/dictionary';
import { Testimonials } from './index';

const items = ECO_I18N.tr.testimonials.items;

describe('Testimonials', () => {
  it('shows every testimonial, with the scrolling duplicate hidden from screen readers', () => {
    const { container } = render(
      <AppProvider>
        <Testimonials />
      </AppProvider>,
    );
    for (const item of items) {
      expect(screen.getAllByText(item.name)).toHaveLength(2); // original + duplicate
      expect(screen.getAllByText(item.quote, { exact: false })).toHaveLength(2);
    }
    const duplicate = container.querySelectorAll('.animate-marquee')[1];
    expect(duplicate).toHaveAttribute('aria-hidden', 'true');
  });
});
