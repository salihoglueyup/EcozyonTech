// Calls to the admin API. A 401 anywhere means the session ended.
import { useCallback, useEffect, useState } from 'react';

export async function send(url, method, body, onExpired) {
  try {
    const res = await fetch(url, {
      method,
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
    if (res.status === 401) onExpired?.();
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: {} };
  }
}

/** `items` is null until loaded; `failed` tells "could not load" from "empty". */
export function useList(resource, onExpired) {
  const [state, setState] = useState({ items: null, failed: false });
  const reload = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/${resource}`);
      if (res.status === 401) return onExpired();
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      // The newsletter endpoint names its list after what it holds.
      setState({ items: data[resource === 'newsletter' ? 'subscribers' : resource] || [], failed: false });
    } catch {
      setState({ items: null, failed: true });
    }
  }, [resource, onExpired]);
  useEffect(() => {
    reload(); // eslint-disable-line react-hooks/set-state-in-effect -- loads once, sets state when the answer arrives
  }, [reload]);
  return { ...state, reload };
}
