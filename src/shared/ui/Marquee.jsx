import { useReducedMotion } from '@/shared/ui/useReducedMotion';

/**
 * Marquee - Infinite horizontal scrolling list
 * @param {Object} props
 * @param {React.ReactNode} props.children - Items to scroll. Duplicated to create the infinite effect.
 * @param {string} [props.className] - Container wrapper classes
 * @param {string} [props.speed="40s"] - Animation duration
 * @param {boolean} [props.pauseOnHover=true] - Pause animation on hover
 */
export function Marquee({ children, className = '', speed = '40s', pauseOnHover = true }) {
  const reducedMotion = useReducedMotion();

  // Reduced motion: one static, wrapped set — nothing moves, nothing repeats.
  if (reducedMotion) {
    return (
      <div className={`flex w-full flex-wrap items-center justify-center gap-4 ${className}`}>
        {children}
      </div>
    );
  }

  const track = `flex w-max min-w-full shrink-0 animate-marquee items-center justify-around gap-4 ${pauseOnHover ? 'hover:[animation-play-state:paused]' : ''}`;
  return (
    <div className={`relative flex w-full overflow-hidden ${className}`}>
      <div className={track} style={{ animationDuration: speed }}>
        {children}
      </div>
      <div className={track} style={{ animationDuration: speed }} aria-hidden="true">
        {children}
      </div>
    </div>
  );
}
