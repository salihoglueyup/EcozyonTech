import { useState } from 'react';
import { track } from '@/core/lib/telemetry';
import { formError } from '@/core/lib/formError';

// Subscribe logic shared by every newsletter form (footer, blog posts, the large
// block on /blog): posts to /api/newsletter with the honeypot and reports what
// the server actually answered.
export function useNewsletter(t) {
  const [email, setEmailValue] = useState('');
  const [hp, setHp] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | success | error
  const [failure, setFailure] = useState(null); // { code, data } of the last failed try
  const [confirm, setConfirm] = useState(false); // the address still has to be confirmed

  const reset = () => {
    setStatus('idle');
    setFailure(null);
  };

  const fail = (code, data) => {
    setFailure({ code, data });
    setStatus('error');
  };

  const setEmail = (value) => {
    setEmailValue(value);
    if (status === 'error') reset();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    reset();
    setStatus('sending');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, company_website: hp }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        track('newsletter_signup', { source: 'newsletter' });
        setConfirm(data.confirm === true);
        setStatus('success');
        setEmailValue('');
      } else {
        fail(res.status, data);
      }
    } catch {
      fail(0);
    }
  };

  return {
    email, setEmail, hp, setHp, status, onSubmit, reset, confirm,
    // Worded at render time, so it follows a language switch.
    error: failure ? formError(t, failure.code, failure.data) : '',
    invalid: failure?.code === 422, // the address itself was rejected
  };
}
