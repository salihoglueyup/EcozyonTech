import { describe, it, expect } from 'vitest';
import { decodeRings, BORDER_RINGS } from './borders';

describe('border rings', () => {
  it('rebuilds absolute coordinates from the delta encoding', () => {
    expect(decodeRings({ scale: 5, rings: [[-900, -80, 1, 2, -3, 0]] })).toEqual([
      [-180, -16, -179.8, -15.6, -180.4, -15.6],
    ]);
  });

  it('decodes every shipped ring to on-globe lon/lat pairs', () => {
    expect(BORDER_RINGS.length).toBeGreaterThan(200);
    for (const ring of BORDER_RINGS) {
      expect(ring.length % 2).toBe(0);
      ring.forEach((v, i) => expect(Math.abs(v)).toBeLessThanOrEqual(i % 2 ? 90 : 180));
    }
  });
});
