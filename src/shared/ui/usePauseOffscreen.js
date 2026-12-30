import { useEffect, useRef } from 'react';

// Endless animations keep the processor busy even when nobody can see them.
// Sections that are out of sight are stilled: CSS through [data-offscreen],
// SVG animations through their own switch.
export function usePauseOffscreen() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const seen = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        target.toggleAttribute('data-offscreen', !isIntersecting);
        for (const svg of target.querySelectorAll('svg')) {
          if (isIntersecting) svg.unpauseAnimations?.();
          else svg.pauseAnimations?.();
        }
      }
    });
    // Watching an element twice does nothing, so every change can rescan.
    const scan = () => root.querySelectorAll('section').forEach((s) => seen.observe(s));
    const added = new MutationObserver(scan);
    added.observe(root, { childList: true, subtree: true });
    scan();
    return () => {
      added.disconnect();
      seen.disconnect();
    };
  }, []);
  return ref;
}
