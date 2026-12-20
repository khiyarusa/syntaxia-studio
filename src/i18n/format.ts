export type UiLanguage = 'en' | 'fa';

export type FormatLang = UiLanguage;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const PERSIAN_DIGIT_RE = /[۰-۹]/g;
const LATIN_DIGIT_RE = /\d/g;

export function dirFor(lang: UiLanguage): 'ltr' | 'rtl' {
  return lang === 'fa' ? 'rtl' : 'ltr';
}

export function toPersianDigits(input: string): string {
  return input.replace(LATIN_DIGIT_RE, (digit) => PERSIAN_DIGITS[Number(digit)]);
}

export function toLatinDigits(input: string): string {
  return input.replace(PERSIAN_DIGIT_RE, (digit) =>
    String(PERSIAN_DIGITS.indexOf(digit)),
  );
}

function normalizeDigits(input: string, persian: boolean): string {
  return persian ? toPersianDigits(toLatinDigits(input)) : toLatinDigits(input);
}

/**
 * Formats a number. By default Persian uses Persian digits and English uses
 * Latin digits; the explicit `persianDigits` argument follows the user's
 * numerals preference from Display settings.
 */
export function formatNumber(
  value: number | string,
  lang: FormatLang,
  persianDigits: boolean = lang === 'fa',
): string {
  const text = typeof value === 'number' ? String(value) : value;
  return normalizeDigits(text, persianDigits);
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

export function formatTime(
  date: Date,
  lang: FormatLang,
  persianDigits: boolean = lang === 'fa',
): string {
  try {
    const formatted = new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: lang === 'en',
    }).format(date);
    return normalizeDigits(formatted, persianDigits);
  } catch {
    const fallback = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
    return normalizeDigits(fallback, persianDigits);
  }
}

export function formatDate(
  date: Date,
  lang: FormatLang,
  persianDigits: boolean = lang === 'fa',
): string {
  try {
    if (lang === 'fa') {
      const formatted = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(date);
      return normalizeDigits(formatted, persianDigits);
    }
    const formatted = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
    return normalizeDigits(formatted, persianDigits);
  } catch {
    const fallback = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
      date.getDate(),
    )}`;
    return normalizeDigits(fallback, persianDigits);
  }
}

export function formatList(items: string[], lang: FormatLang): string {
  return items.join(lang === 'fa' ? '، ' : ', ');
}
