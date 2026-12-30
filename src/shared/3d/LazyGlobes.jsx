import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useApp } from '@/app/providers/AppProvider';

// Three.js is its own chunk, and by far the largest. It is only fetched when a
// globe comes near the screen; readers saving data ask for it themselves.
const EcoGlobeInner = lazy(() =>
  import('./EcoGlobe').then((m) => ({ default: m.EcoGlobe })),
);
const WorldGlobeInner = lazy(() =>
  import('./WorldGlobe').then((m) => ({ default: m.WorldGlobe })),
);

function GlobeFallback() {
  return (
    <div className="grid place-items-center h-full w-full text-slate-500 dark:text-slate-400 text-[12px]">
      <span className="inline-flex items-center gap-2">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
        Loading globe…
      </span>
    </div>
  );
}

function Deferred({ children }) {
  const { lang } = useApp();
  const ref = useRef(null);
  const [state, setState] = useState('waiting');

  useEffect(() => {
    if (state !== 'waiting') return;
    const near = () => setState(navigator.connection?.saveData ? 'ask' : 'show');
    if (typeof IntersectionObserver === 'undefined') {
      queueMicrotask(near);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && near(), { rootMargin: '200px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [state]);

  if (state === 'show') return <Suspense fallback={<GlobeFallback />}>{children}</Suspense>;
  return (
    <div ref={ref} className="h-full w-full">
      {state === 'ask' ? (
        <div className="grid place-items-center h-full w-full">
          <button type="button" onClick={() => setState('show')} className="rounded-full px-4 py-2 text-[13px] font-medium eco-card text-slate-700 dark:text-slate-200">
            {lang === 'tr' ? '3B küreyi göster' : 'Show the 3D globe'}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function EcoGlobe(props) {
  return (
    <Deferred>
      <EcoGlobeInner {...props} />
    </Deferred>
  );
}

export function WorldGlobe(props) {
  return (
    <Deferred>
      <WorldGlobeInner {...props} />
    </Deferred>
  );
}
