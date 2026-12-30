// SMIL animation that stays still for readers who ask for less motion; CSS
// rules cannot reach these elements.
import { useReducedMotion } from './useReducedMotion';

export function Animate(props) {
  return useReducedMotion() ? null : <animate {...props} />;
}
