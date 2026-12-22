import { describe, expect, it } from 'vitest';
import { dictionaries } from './translations';
import {
  dirFor,
  formatDate,
  formatNumber,
  formatTime,
  toLatinDigits,
  toPersianDigits,
} from './format';

describe('i18n dictionaries', () => {
  it('English and Persian have exactly the same keys and no empty strings', () => {
    const enKeys = Object.keys(dictionaries.en).sort();
    const faKeys = Object.keys(dictionaries.fa).sort();
    expect(faKeys).toEqual(enKeys);
    for (const key of enKeys) {
      expect(dictionaries.en[key as keyof typeof dictionaries.en].trim()).not.toBe('');
      expect(dictionaries.fa[key as keyof typeof dictionaries.fa].trim()).not.toBe('');
    }
  });

  it('Persian translations are actually Persian (except intentional English placeholders)', () => {
    const allowEnglish = new Set(['taglinePlaceholderEn']);
    for (const key of Object.keys(dictionaries.fa) as Array<keyof typeof dictionaries.fa>) {
      if (allowEnglish.has(key)) continue;
      expect(
        /[\u0600-\u06FF]/.test(dictionaries.fa[key]),
        `Persian string for ${key} lacks Persian letters`,
      ).toBe(true);
    }
  });


  it('has no untranslated English duplicates and keeps placeholders aligned', () => {
    const allowSame = new Set(['taglinePlaceholderEn', 'taglinePlaceholderFa', 'codeWordsFa', 'langEn', 'tab_en']);
    for (const key of Object.keys(dictionaries.en) as Array<keyof typeof dictionaries.en>) {
      if (!allowSame.has(key)) {
        expect(dictionaries.fa[key], `${key} should be translated`).not.toBe(
          dictionaries.en[key],
        );
      }
      const enSlots = [...dictionaries.en[key].matchAll(/\{(\w+)\}/g)]
        .map((match) => match[1])
        .sort();
      const faSlots = [...dictionaries.fa[key].matchAll(/\{(\w+)\}/g)]
        .map((match) => match[1])
        .sort();
      expect(faSlots, `placeholder parity for ${key}`).toEqual(enSlots);
    }
  });
});

describe('localization formatting', () => {
  it('maps digits both ways', () => {
    expect(toPersianDigits('0123456789')).toBe('۰۱۲۳۴۵۶۷۸۹');
    expect(toLatinDigits('۰۱۲۳۴۵۶۷۸۹')).toBe('0123456789');
    expect(formatNumber(42, 'en')).toBe('42');
    expect(formatNumber(42, 'fa')).toBe('۴۲');
    expect(formatNumber(42, 'fa', false)).toBe('42');
    expect(formatNumber(42, 'en', true)).toBe('۴۲');
    expect(formatNumber(42, 'fa', true)).toBe('۴۲');
  });

  it('sets direction per language', () => {
    expect(dirFor('en')).toBe('ltr');
    expect(dirFor('fa')).toBe('rtl');
  });

  it('formats time and dates with Persian digits in Persian', () => {
    const date = new Date(2026, 11, 20, 14, 5, 0);
    const enTime = formatTime(date, 'en');
    const faTime = formatTime(date, 'fa');
    expect(enTime).toMatch(/\d/);
    expect(faTime).toMatch(/[۰-۹]/);
    expect(faTime).not.toBe(enTime);

    const enDate = formatDate(date, 'en');
    const faDate = formatDate(date, 'fa');
    expect(enDate).toContain('2026');
    expect(faDate).toMatch(/[۰-۹]/);
    expect(faDate).not.toBe(enDate);

    // The Persian numerals preference works in both directions.
    const faTimeLatinDigits = formatTime(date, 'fa', false);
    expect(faTimeLatinDigits).toMatch(/\d/);
    expect(faTimeLatinDigits).not.toMatch(/[۰-۹]/);
    const enDatePersianDigits = formatDate(date, 'en', true);
    expect(enDatePersianDigits).toMatch(/[۰-۹]/);
    expect(formatDate(date, 'fa', false)).not.toMatch(/[۰-۹]/);
  });
});
