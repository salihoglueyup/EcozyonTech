// Each language mode shows its own language. Text that is meant to stay in the
// other one (code, a terminal) says so with a lang attribute and is skipped.
import { test, expect } from '@playwright/test';

const ROUTES = ['/', '/services', '/impact', '/about', '/contact', '/pricing', '/developers', '/careers', '/press'];

// Product, place and standard names read the same in both languages.
const NAMES = /Ecozyon|İstanbul|Türkiye|Çağlayan|Ayşe|Meryem|Erdoğdu|Dağeşen|Salihoğlu|Eyüp|GRI \d|Scope \d|CO₂|API|\/api\/\w+|ESG|KVKK/g;
const ENGLISH =
  /\b(the|and|your|with|our|apply|applied|read|view|powered|built|deploy|overview|devices|insights|team|report|budget|workspace|personal|transport|active|suggestions?|streak|days|week|month|share|battery|food|bike|complete|emissions|sensors|insight|live|paused|similar|toggle|leading|security|traffic|actual|target)\b/i;
const TURKISH = /[çğışİöüÇÖÜŞĞ]|\b(ve|bir|için|ile|daha|veri|hafta|gün|aktif|sosyal)\b/i;

async function foreign(page, lang) {
  const lines = await page.evaluate((own) => {
    const skip = (e) => e.closest('pre, code, script, style') || e.closest('[lang]')?.getAttribute('lang') !== own;
    return [...document.querySelectorAll('#root *')]
      .filter((e) => !skip(e))
      .flatMap((e) => [
        [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim(),
        e.getAttribute('title'),
      ])
      .filter(Boolean);
  }, lang);
  // A Turkish sentence may borrow an English word; it is then still Turkish.
  return lines.filter((line) => {
    const rest = line.replace(NAMES, '');
    return lang === 'tr' ? ENGLISH.test(rest) && !TURKISH.test(rest) : TURKISH.test(rest);
  });
}

// The address carries the language.
const at = (lang, route) => (lang === 'en' ? `/en${route === '/' ? '' : route}` : route);

async function visit(page, route) {
  await page.goto(route);
  await page.waitForLoadState('networkidle');
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 1000);
  await page.waitForTimeout(300);
}

for (const lang of ['tr', 'en']) {
  test.describe(`in ${lang}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('ecozyon.tour', 'done');
        localStorage.setItem('ecozyon.cookies.ack', '1');
      });
    });

    test('every page keeps to it', async ({ page }) => {
      test.setTimeout(90_000);
      const found = [];
      for (const route of ROUTES) {
        await visit(page, at(lang, route));
        found.push(...(await foreign(page, lang)).map((line) => `${route}: ${line}`));
      }
      expect([...new Set(found)]).toEqual([]);
    });

    test('so do the other views of the sample dashboard', async ({ page }) => {
      await visit(page, at(lang, '/services'));
      const found = [];
      for (const view of lang === 'tr' ? ['Cihazlar', 'İçgörüler'] : ['Devices', 'Insights']) {
        await page.getByRole('button', { name: view, exact: true }).click();
        found.push(...(await foreign(page, lang)));
      }
      expect([...new Set(found)]).toEqual([]);
    });
  });
}
