import { describe, it, expect } from 'vitest';
import { LEGAL_SECTIONS } from './legal';

describe('legal copy', () => {
  it('keeps the anchors the footer and cookie banner link to', () => {
    expect(LEGAL_SECTIONS.map((s) => s.id)).toEqual(['privacy', 'cookies', 'terms']);
  });

  it('says the same number of things in Turkish and English', () => {
    for (const s of LEGAL_SECTIONS) {
      expect(s.items.en.length, s.id).toBe(s.items.tr.length);
      for (const item of [...s.items.tr, ...s.items.en]) {
        expect(item.h, s.id).toBeTruthy();
        expect(item.p, item.h).toBeTruthy();
      }
    }
  });
});
