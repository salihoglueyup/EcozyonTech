import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BentoForm } from '@/features/contact';
import NewsletterForm from '@/shared/ui/NewsletterForm';
import { ECO_I18N } from '@/core/i18n/dictionary';
import { LIMITS } from '@/core/config/formLimits';

// The server cuts longer values off; the field must stop the visitor first.
describe('form field limits', () => {
  it('match the server on the contact form', () => {
    render(
      <MemoryRouter>
        <BentoForm t={ECO_I18N.en} lang="en" />
      </MemoryRouter>,
    );
    for (const [label, max] of [['Company', LIMITS.company], ['Name', LIMITS.name], ['Email', LIMITS.email]]) {
      expect(screen.getByLabelText(label)).toHaveAttribute('maxlength', String(max));
    }
  });

  it('match the server on the newsletter form', () => {
    render(<NewsletterForm lang="en" placeholder="Email" />);
    expect(screen.getByLabelText('Email')).toHaveAttribute('maxlength', String(LIMITS.email));
  });
});
