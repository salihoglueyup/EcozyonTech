import { useState } from 'react';
import { track } from '@/core/lib/telemetry';

// Subscribe logic shared by every newsletter form (footer, blog posts, the large
// block on /blog): posts to /api/newsletter with the honeypot and reports what
// the server actually answered.
export function useNewsletter() {
  const [email, setEmailValue] = useState('');
  const [hp, setHp] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | success | error | limited
  const [retryAfterSec, setRetryAfterSec] = useState(0);

  const setEmail = (value) => {
    setEmailValue(value);
    if (status === 'error') setStatus('idle');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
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
        setStatus('success');
        setEmailValue('');
      } else if (res.status === 429) {
        setRetryAfterSec(Math.ceil((data.retryAfterMs || 60_000) / 1000));
        setStatus('limited');
      } else {
        setStatus('error');
      }
    } catch {
      setStatus('error');
    }
  };

  return { email, setEmail, hp, setHp, status, retryAfterSec, onSubmit, reset: () => setStatus('idle') };
}
