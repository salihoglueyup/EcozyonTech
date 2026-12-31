// Fold a string for matching: lowercase + strip combining diacritics so
// "İstanbul" / "istanbul" / "Istanbul" all compare equal. Deterministic.
export const fold = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
