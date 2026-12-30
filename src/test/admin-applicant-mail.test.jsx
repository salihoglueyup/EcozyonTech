// The applicant is only mailed when the admin ticks the box for it.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '@/app/providers/AppProvider';
import Admin from '@/pages/Admin';

const applicant = { id: 7, name: 'Ada', email: 'ada@example.test', role: 'QA', note: '', status: 'unread' };

afterEach(() => vi.unstubAllGlobals());

async function openApplications() {
  const fetchMock = vi.fn(async (url) => ({
    ok: true,
    status: 200,
    json: async () => {
      if (url === '/api/admin/me') return { login: 'owner@example.test' };
      if (url === '/api/admin/careers') return { careers: [applicant] };
      return { ok: true };
    },
  }));
  vi.stubGlobal('fetch', fetchMock);
  render(<AppProvider><MemoryRouter><Admin /></MemoryRouter></AppProvider>);
  fireEvent.click(await screen.findByRole('button', { name: /Kariyer Başvuruları/ }));
  await screen.findByText('Ada');
  const sentBody = () => {
    const put = fetchMock.mock.calls.find(([, o]) => o?.method === 'PUT');
    return put && JSON.parse(put[1].body);
  };
  const choose = (status) =>
    fireEvent.change(screen.getByRole('combobox', { name: 'Ada başvuru durumu' }), { target: { value: status } });
  const box = () => screen.getByRole('checkbox', { name: 'Adaya e-posta gönder' });
  return { sentBody, choose, box };
}

describe('applicant e-mail box', () => {
  it('is off by default, so a status change sends no mail', async () => {
    const { sentBody, choose, box } = await openApplications();
    expect(box()).not.toBeChecked();
    choose('rejected');
    await waitFor(() => expect(sentBody()).toEqual({ status: 'rejected', notify: false }));
  });

  it('asks for a mail when ticked, then unticks itself', async () => {
    const { sentBody, choose, box } = await openApplications();
    fireEvent.click(box());
    choose('interview');
    await waitFor(() => expect(sentBody()).toEqual({ status: 'interview', notify: true }));
    await waitFor(() => expect(box()).not.toBeChecked());
  });
});
