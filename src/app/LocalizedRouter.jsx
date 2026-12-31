// A browser router whose basename follows the address: '/en' for English pages.
// BrowserRouter keeps its location to itself, so changing its basename while it
// runs would render nothing for a frame and drop the page's state. Here both come
// from the same state.
import { startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import { Router, createPath } from 'react-router-dom';
import { langOf, toLang } from '@/core/lib/langPath';
import { UrlLangContext } from './urlLang';

const read = (action) => ({
  action,
  location: {
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
    state: window.history.state?.usr ?? null,
    key: window.history.state?.key ?? 'default',
  },
});

export default function LocalizedRouter({ children }) {
  const [{ action, location }, setState] = useState(() => read('POP'));
  const show = useCallback((next) => startTransition(() => setState(read(next))), []);

  useEffect(() => {
    const onPop = () => show('POP');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [show]);

  const navigator = useMemo(() => {
    const write = (method, type) => (to, state) => {
      const key = Math.random().toString(36).slice(2, 10);
      window.history[method]({ usr: state, key }, '', typeof to === 'string' ? to : createPath(to));
      show(type);
    };
    return {
      createHref: (to) => (typeof to === 'string' ? to : createPath(to)),
      push: write('pushState', 'PUSH'),
      replace: write('replaceState', 'REPLACE'),
      go: (delta) => window.history.go(delta),
    };
  }, [show]);

  const lang = langOf(location.pathname);
  const urlLang = useMemo(() => {
    if (location.pathname.startsWith('/admin')) return null;
    return {
      lang,
      switchTo: (next) => {
        const { pathname, search, hash } = window.location;
        if (next !== lang) navigator.replace(toLang(pathname + search + hash, next), window.history.state?.usr);
      },
    };
  }, [lang, location.pathname, navigator]);

  return (
    <Router basename={lang === 'en' ? '/en' : '/'} location={location} navigationType={action} navigator={navigator}>
      <UrlLangContext.Provider value={urlLang}>{children}</UrlLangContext.Provider>
    </Router>
  );
}
