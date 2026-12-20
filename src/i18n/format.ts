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

export function formatNumber(value: number | string, lang: FormatLang): string {
  const text = typeof value === 'number' ? String(value) : value;
  return lang === 'fa' ? toPersianDigits(text) : text;
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

export function formatTime(date: Date, lang: FormatLang): string {
  try {
    return new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: lang === 'en',
    }).format(date);
  } catch {
    const fallback = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
    return lang === 'fa' ? toPersianDigits(fallback) : fallback;
  }
}

export function formatDate(date: Date, lang: FormatLang): string {
  try {
    if (lang === 'fa') {
      return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(date);
    }
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    const fallback = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
      date.getDate(),
    )}`;
    return lang === 'fa' ? toPersianDigits(fallback) : fallback;
  }
}

export function formatList(items: string[], lang: FormatLang): string {
  return items.join(lang === 'fa' ? '، ' : ', ');
}
