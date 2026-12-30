import { describe, it, expect } from 'vitest';
import { formatCO2 } from './co2';

describe('formatCO2 by language', () => {
  it('writes the decimal mark of the language', () => {
    expect(formatCO2(1500, 'tr')).toBe('1,5 t');
    expect(formatCO2(1500, 'en')).toBe('1.5 t');
    expect(formatCO2(1500)).toBe('1.5 t');
    expect(formatCO2(2000, 'tr')).toBe('2,0 t');
  });
});
