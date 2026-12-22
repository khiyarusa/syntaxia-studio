import type {
  FixAction,
  KeywordLanguage,
  LanguageDefinition,
  LocalizedText,
} from './bridge/types';

/**
 * Safe one-click fixes for parser, runtime, type and codegen diagnostics.
 *
 * The engine works on the same diagnostic shape returned by both the
 * TypeScript mirrors and the Rust core, so fixes behave identically in the
 * browser preview and the Windows desktop app. Every source fix only
 * produces a new source string; applying it goes through the ordinary
 * undoable reducer path.
 */
export interface DiagnosticLike {
  code: string;
  line?: number;
  column?: number;
  message: LocalizedText;
  hint?: LocalizedText;
}

export interface SourceFixSuggestion {
  kind: 'source';
  id: string;
  label: LocalizedText;
  nextSource: string;
}

export interface LanguageFixSuggestion {
  kind: 'language';
  id: string;
  label: LocalizedText;
  action: FixAction;
}

export type ErrorFixSuggestion = SourceFixSuggestion | LanguageFixSuggestion;

function loc(en: string, fa: string): LocalizedText {
  return { en, fa };
}

export const BUILTIN_FUNCTIONS = [
  'len',
  'typeOf',
  'abs',
  'min',
  'max',
  'floor',
  'ceil',
  'sqrt',
  'round',
  'pow',
  'clamp',
  'upper',
  'lower',
  'trim',
  'contains',
  'startsWith',
  'endsWith',
  'replace',
  'split',
  'join',
  'substring',
  'toJson',
  'fromJson',
  'toJalali',
  'toGregorian',
  'isJalaliLeap',
  'sha256',
  'base64Encode',
  'base64Decode',
  'distance',
  'lerp',
  'sign',
  'rectOverlap',
  'circleOverlap',
  'sprite',
  'panel',
  'button',
  'textInput',
  'checkbox',
  'readFile',
  'writeFile',
  'fetch',
];

export const BUILTIN_TYPES = [
  'number',
  'text',
  'boolean',
  'any',
  'null',
  'list',
  'map',
];

const PACK_TITLES: Array<[string, string, string]> = [
  ['Core helpers', 'core', 'کمک‌کننده‌های هسته'],
  ['Math', 'math', 'ریاضی'],
  ['Strings', 'strings', 'رشته‌های متنی'],
  ['Lists & maps', 'lists', 'فهرست‌ها و نگاشت‌ها'],
  ['JSON', 'json', 'JSON'],
  ['Dates & Jalali', 'dates', 'تاریخ و جلالی'],
  ['Files', 'files', 'فایل‌ها'],
  ['HTTP', 'http', 'HTTP'],
  ['Games 2D', 'games', 'بازی‌های دوبعدی'],
  ['UI windows', 'ui', 'پنجره‌های رابط کاربری'],
  ['Crypto basics', 'crypto', 'مبانی رمزنگاری'],
];

export function levenshtein(a: string, b: string): number {
  const left = Array.from(a);
  const right = Array.from(b);
  const prev = new Array<number>(right.length + 1);
  const curr = new Array<number>(right.length + 1);
  for (let j = 0; j <= right.length; j += 1) prev[j] = j;
  for (let i = 1; i <= left.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        (prev[j] as number) + 1,
        (curr[j - 1] as number) + 1,
        (prev[j - 1] as number) + cost,
      );
    }
    for (let j = 0; j <= right.length; j += 1) prev[j] = curr[j] as number;
  }
  return prev[right.length] as number;
}

/** Finds the closest candidate within a small, length-aware edit distance. */
export function closestMatch(
  input: string,
  candidates: string[],
): string | null {
  const word = input.trim();
  if (!word) return null;
  const maxLen = Math.max(word.length, ...candidates.map((item) => item.length));
  if (maxLen <= 1) return null;
  const limit = maxLen <= 3 ? 1 : Math.max(2, Math.floor(maxLen / 3));
  const folded = word.toLocaleLowerCase();
  let best: string | null = null;
  let bestDistance = Infinity;
  const seen = new Set<string>();
  for (const candidate of candidates) {
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);
    if (candidate === word) continue;
    const distance = levenshtein(folded, candidate.toLocaleLowerCase());
    if (distance < bestDistance) {
      bestDistance = distance;
      best = candidate;
    }
  }
  if (best === null || bestDistance > limit) return null;
  if (bestDistance === word.length && word.length > 1) return null;
  return best;
}

function lineList(source: string): string[] {
  return source.split('\n').map((line) => line.replace(/\r$/, ''));
}

function lineSpan(
  source: string,
  lineNumber: number,
): { start: number; end: number; text: string } | null {
  if (!Number.isFinite(lineNumber) || lineNumber < 1) return null;
  let start = 0;
  for (let current = 1; current < lineNumber; current += 1) {
    const next = source.indexOf('\n', start);
    if (next < 0) return null;
    start = next + 1;
  }
  const next = source.indexOf('\n', start);
  let end = next < 0 ? source.length : next;
  if (end > start && source[end - 1] === '\r') end -= 1;
  return { start, end, text: source.slice(start, end) };
}

/** 1-based character (code point) column to UTF-16 offset within a line. */
function columnOffset(line: string, column: number): number {
  const chars = Array.from(line);
  const index = Math.max(0, Math.min(chars.length, Math.round(column) - 1));
  return chars.slice(0, index).join('').length;
}

function charAtIndex(line: string, column: number): string | null {
  const chars = Array.from(line);
  const index = column - 1;
  return index >= 0 && index < chars.length ? (chars[index] as string) : null;
}

function wordRangeAt(
  line: string,
  column: number,
): { start: number; end: number; text: string } | null {
  const chars = Array.from(line);
  let index = Math.max(0, Math.min(chars.length - 1, column - 1));
  const isWordChar = (ch: string | undefined) => ch !== undefined && /[\p{L}\p{N}_]/u.test(ch);
  if (column - 1 >= chars.length && chars.length > 0) index = chars.length - 1;
  if (!isWordChar(chars[index])) return null;
  let start = index;
  let end = index + 1;
  while (start > 0 && isWordChar(chars[start - 1])) start -= 1;
  while (end < chars.length && isWordChar(chars[end])) end += 1;
  return {
    start: chars.slice(0, start).join('').length,
    end: chars.slice(0, end).join('').length,
    text: chars.slice(start, end).join(''),
  };
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const WORD = '[\\p{L}\\p{N}_]';

function replaceWholeWord(source: string, word: string, replacement: string): string {
  const pattern = new RegExp(
    `(?<!${WORD})${escapeRegExp(word)}(?!${WORD})`,
    'gu',
  );
  return source.replace(pattern, replacement);
}

function sourceFix(
  id: string,
  label: LocalizedText,
  nextSource: string,
  source: string,
): SourceFixSuggestion | null {
  if (nextSource === source) return null;
  return { kind: 'source', id, label, nextSource };
}

function languageFix(
  id: string,
  label: LocalizedText,
  action: FixAction,
): LanguageFixSuggestion {
  return { kind: 'language', id, label, action };
}

function firstQuoted(text: string): string | null {
  const match = text.match(/[“"]([^”"]+)[”"]|«([^»]+)»/u);
  if (!match) return null;
  return match[1] ?? match[2] ?? null;
}

function quotedList(text: string): string[] {
  const results: string[] = [];
  const pattern = /[“"]([^”"]+)[”"]|«([^»]+)»/gu;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const value = match[1] ?? match[2];
    if (value) results.push(value);
  }
  return results;
}

function activeWords(language: LanguageDefinition): string[] {
  const words: string[] = [];
  for (const role of Object.keys(language.keywords).sort()) {
    const keyword = language.keywords[role];
    if (!keyword) continue;
    const value = keyword[language.keywordLanguage];
    if (value) words.push(value);
  }
  return words;
}

function wordFor(language: LanguageDefinition, role: string, fallback: string): string {
  const keyword = language.keywords[role];
  const lang: KeywordLanguage = language.keywordLanguage;
  const value = keyword?.[lang];
  return value && value.trim() ? value : fallback;
}

function declaredVariables(source: string, language: LanguageDefinition): string[] {
  const letWord = escapeRegExp(wordFor(language, 'let', 'let'));
  const fnWord = escapeRegExp(wordFor(language, 'function', 'function'));
  const names = new Set<string>();
  const letPattern = new RegExp(`^\\s*${letWord}\\s+([\\p{L}_][\\p{L}\\p{N}_]*)`, 'du');
  const fnPattern = new RegExp(
    `${fnWord}\\s+[\\p{L}_][\\p{L}\\p{N}_]*\\s*\\(([^)]*)\\)`,
    'du',
  );
  for (const line of source.split('\n')) {
    const letMatch = line.match(letPattern);
    if (letMatch?.[1]) names.add(letMatch[1]);
    const fnMatch = line.match(fnPattern);
    if (fnMatch?.[1]) {
      const params = fnMatch[1];
      const paramPattern = /([\p{L}_][\p{L}\p{N}_]*)\s*(?::|,|$)/du;
      let pm: RegExpExecArray | null;
      while ((pm = paramPattern.exec(params)) !== null) {
        if (pm[1]) names.add(pm[1]);
      }
    }
  }
  return Array.from(names);
}

function declaredFunctions(source: string, language: LanguageDefinition): string[] {
  const fnWord = escapeRegExp(wordFor(language, 'function', 'function'));
  const names: string[] = [];
  const pattern = new RegExp(
    `^\\s*${fnWord}\\s+([\\p{L}_][\\p{L}\\p{N}_]*)\\s*\\(`,
    'dmu',
  );
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    if (match[1]) names.push(match[1]);
  }
  return names;
}

function parseTypes(language: LanguageDefinition): string[] {
  const names = new Set<string>(BUILTIN_TYPES);
  for (const item of language.types.structs) names.add(item.name);
  for (const item of language.types.enums) names.add(item.name);
  for (const item of language.types.unions) names.add(item.name);
  return Array.from(names);
}

function fixMissingBracket(
  d: DiagnosticLike,
  source: string,
  token: string,
): SourceFixSuggestion | null {
  const lineNumber = d.line ?? 1;
  const span = lineSpan(source, lineNumber);
  if (!span) return null;
  const isOpener = token === '(' || token === '{';
  const label = loc(
    `Add “${token}”`,
    `اضافه کردن «${token}»`,
  );
  if (isOpener) {
    const trimmedEnd = span.text.replace(/\s+$/, '').length;
    const insertAt = span.start + trimmedEnd;
    return sourceFix(
      `add-${token}`,
      label,
      `${source.slice(0, insertAt)} ${token}${source.slice(insertAt)}`,
      source,
    );
  }
  const trimmedEnd = span.text.replace(/\s+$/, '').length;
  const insertAt = span.start + trimmedEnd;
  return sourceFix(
    `add-${token}`,
    label,
    `${source.slice(0, insertAt)}${token}${source.slice(insertAt)}`,
    source,
  );
}

function fixMissingBracketLanguageMessage(
  d: DiagnosticLike,
  source: string,
): SourceFixSuggestion | null {
  const message = `${d.message.en}\n${d.message.fa}`;
  for (const token of [')', ']', '}', '>', '(', '{']) {
    if (message.includes(`“${token}”`) || message.includes(`«${token}»`)) {
      return fixMissingBracket(d, source, token);
    }
  }
  return null;
}

function fixMissingAt(
  d: DiagnosticLike,
  source: string,
  token: '=' | ':' | '(',
): SourceFixSuggestion | null {
  const lineNumber = d.line ?? 1;
  const span = lineSpan(source, lineNumber);
  if (!span) return null;
  const rawOffset = columnOffset(span.text, d.column ?? span.text.length + 1);
  const insertAt = span.start + Math.min(rawOffset, span.text.length);
  const before = source.slice(0, insertAt);
  const needsLeadingSpace = before.length > 0 && !/\s$/.test(before) && token !== '(';
  const insertion = token === ':' ? (needsLeadingSpace ? ' : ' : ': ') : `${needsLeadingSpace ? ' ' : ''}${token} `;
  const label = loc(`Add “${token}”`, `اضافه کردن «${token}»`);
  return sourceFix(
    `add-${token}`,
    label,
    `${source.slice(0, insertAt)}${insertion}${source.slice(insertAt)}`,
    source,
  );
}

function featureFixForMessage(
  message: string,
): LanguageFixSuggestion | null {
  const lower = message.toLowerCase();
  if (lower.includes('functions') || message.includes('توابع')) {
    return languageFix(
      'turn-on-functions',
      loc('Turn on functions', 'روشن کردن تابع‌ها'),
      { type: 'setFeature', feature: 'functions', value: true },
    );
  }
  if (lower.includes('lists') || message.includes('فهرست‌ها')) {
    return languageFix(
      'turn-on-lists',
      loc('Turn on lists', 'روشن کردن فهرست‌ها'),
      { type: 'setFeature', feature: 'lists', value: true },
    );
  }
  if (lower.includes('maps') || message.includes('نگاشت‌ها')) {
    return languageFix(
      'turn-on-maps',
      loc('Turn on maps', 'روشن کردن نگاشت‌ها'),
      { type: 'setFeature', feature: 'maps', value: true },
    );
  }
  if (lower.includes('null safety')) {
    return languageFix(
      'turn-on-null-safety',
      loc('Turn on null safety', 'روشن کردن ایمنی تهی'),
      { type: 'setFeature', feature: 'nullSafety', value: true },
    );
  }
  if (lower.includes('files')) {
    return languageFix(
      'turn-on-files',
      loc('Turn on files', 'روشن کردن فایل‌ها'),
      { type: 'setFeature', feature: 'files', value: true },
    );
  }
  if (lower.includes('network')) {
    return languageFix(
      'turn-on-network',
      loc('Turn on network', 'روشن کردن شبکه'),
      { type: 'setFeature', feature: 'network', value: true },
    );
  }
  return null;
}

function operatorFixForMessage(message: string): LanguageFixSuggestion | null {
  const lower = message.toLowerCase();
  const entries: Array<[string, string, string]> = [
    ['arithmetic', 'Arithmetic', 'حساب'],
    ['comparison', 'Comparison', 'مقایسه'],
    ['logical', 'Logic', 'منطق'],
    ['assignment', 'Assignment', 'انتساب'],
  ];
  for (const [key, en, fa] of entries) {
    if (lower.includes(key) || lower.includes(en.toLowerCase())) {
      return languageFix(
        `turn-on-${key}`,
        loc(`Turn on ${en.toLowerCase()} operators`, `روشن کردن عملگرهای ${fa}`),
        { type: 'setOperator', operator: key, value: true },
      );
    }
  }
  return null;
}

function packFixForMessage(message: string): LanguageFixSuggestion | null {
  for (const [title, pack, faTitle] of PACK_TITLES) {
    if (message.includes(`${title} pack`)) {
      return languageFix(
        `turn-on-pack-${pack}`,
        loc(`Turn on ${title} tools`, `روشن کردن ابزارهای ${faTitle}`),
        { type: 'setPack', pack, value: true },
      );
    }
  }
  return null;
}

function fixUnknownWord(
  d: DiagnosticLike,
  source: string,
  candidates: string[],
  label: (next: string) => LocalizedText,
  id: string,
): SourceFixSuggestion | null {
  const quoted = firstQuoted(d.message.en) ?? firstQuoted(d.message.fa);
  if (!quoted || /\s/.test(quoted)) return null;
  const closest = closestMatch(quoted, candidates);
  if (!closest) return null;
  const nextSource = replaceWholeWord(source, quoted, closest);
  return sourceFix(id, label(closest), nextSource, source);
}

function fixWrongType(
  d: DiagnosticLike,
  source: string,
): SourceFixSuggestion | null {
  const english = d.message.en;
  const match =
    english.match(/expects “([^”]+)”, but this value is “([^”]+)”/) ??
    english.match(/expects “([^”]+)”, but got “([^”]+)”/);
  const faMatch = d.message.fa.match(/انتظار «([^»]+)» دارد، اما این مقدار «([^»]+)» است/);
  const expected = match?.[1] ?? faMatch?.[1];
  const actual = match?.[2] ?? faMatch?.[2];
  if (!expected || !actual || expected === actual) return null;
  const lineNumber = d.line ?? 1;
  const span = lineSpan(source, lineNumber);
  if (!span) return null;
  const pattern = new RegExp(
    `(:\\s*)${escapeRegExp(expected)}(?=\\s|[=,)}\\]]|$)`,
  );
  const replaced = span.text.replace(pattern, `$1${actual}`);
  if (replaced === span.text) return null;
  const nextSource =
    source.slice(0, span.start) + replaced + source.slice(span.start + span.text.length);
  return sourceFix(
    'change-type',
    loc(`Change the type to “${actual}”`, `تغییر نوع به «${actual}»`),
    nextSource,
    source,
  );
}

function fixNullability(
  d: DiagnosticLike,
  source: string,
): SourceFixSuggestion | null {
  const message = d.message.en;
  const quoted =
    message.match(/(?:stored in|of type) “([^”]+)”/)?.[1] ??
    quotedList(message)[0];
  if (!quoted) return null;
  const lineNumber = d.line ?? 1;
  const span = lineSpan(source, lineNumber);
  if (!span) return null;
  const pattern = new RegExp(
    `(:\\s*)${escapeRegExp(quoted)}(?=[\\s=,)}\\]])`,
  );
  if (!pattern.test(span.text)) return null;
  const replaced = span.text.replace(pattern, `$1${quoted}?`);
  const nextSource =
    source.slice(0, span.start) + replaced + source.slice(span.start + span.text.length);
  return sourceFix(
    'make-nullable',
    loc(`Make the type “${quoted}?”`, `تهی‌پذیر کردن نوع «${quoted}?»`),
    nextSource,
    source,
  );
}

function fixStrictAnnotation(
  d: DiagnosticLike,
  source: string,
  isParam: boolean,
): SourceFixSuggestion | null {
  const message = d.message.en;
  const name = quotedList(message)[0];
  const typeFromMessage = message.match(/(?::\s*|“:\s*)([\p{L}\p{N}_<>?, |]+)/u)?.[1];
  if (!name) return null;
  const lineNumber = d.line ?? 1;
  const span = lineSpan(source, lineNumber);
  if (!span) return null;
  let replaced = span.text;
  let label: LocalizedText;
  if (isParam) {
    const pattern = new RegExp(
      `(${escapeRegExp(name)})(\\s*[,)])`,
      'u',
    );
    if (!pattern.test(replaced)) return null;
    replaced = replaced.replace(pattern, `$1: any$2`);
    label = loc('Add “: any”', 'اضافه کردن «: any»');
  } else {
    const suggested = typeFromMessage || 'any';
    const pattern = new RegExp(
      `(${escapeRegExp(name)})(\\s*=)`,
      'u',
    );
    if (!pattern.test(replaced)) return null;
    replaced = replaced.replace(pattern, `$1: ${suggested}$2`);
    label = loc(`Add “: ${suggested}”`, `اضافه کردن «: ${suggested}»`);
  }
  if (replaced === span.text) return null;
  const nextSource =
    source.slice(0, span.start) + replaced + source.slice(span.start + span.text.length);
  return sourceFix('add-type-annotation', label, nextSource, source);
}

/**
 * Suggests a safe, undoable fix for a diagnostic when one is obvious.
 * Returns null when changing the user's code would be guesswork.
 */
export function suggestErrorFix(
  diagnostic: DiagnosticLike,
  source: string,
  language: LanguageDefinition,
): ErrorFixSuggestion | null {
  const code = diagnostic.code;
  const lineNumber = diagnostic.line ?? 1;
  const column = diagnostic.column ?? 1;
  const message = diagnostic.message.en;
  const span = lineSpan(source, lineNumber);

  if (code === 'E5001' && span) {
    const bad = charAtIndex(span.text, column);
    if (bad) {
      const offset = columnOffset(span.text, column);
      const next =
        source.slice(0, span.start + offset) +
        source.slice(span.start + offset + bad.length);
      return sourceFix(
        'remove-symbol',
        loc(`Remove “${bad}”`, `برداشتن «${bad}»`),
        next,
        source,
      );
    }
  }

  if (code === 'E5002' && span) {
    const end = span.start + span.text.length;
    return sourceFix(
      'close-quote',
      loc('Add the closing quote', 'اضافه کردن گیومهٔ پایانی'),
      `${source.slice(0, end)}"${source.slice(end)}`,
      source,
    );
  }

  if (code === 'E5005') {
    if (message.includes('“=”') || /«=»/.test(diagnostic.message.fa)) {
      return fixMissingAt(diagnostic, source, '=');
    }
    if (message.includes('“:”') || /«:»/.test(diagnostic.message.fa)) {
      return fixMissingAt(diagnostic, source, ':');
    }
    if (message.includes('“{”') || /«\{»/.test(diagnostic.message.fa)) {
      return fixMissingBracketLanguageMessage(diagnostic, source);
    }
    return fixMissingBracketLanguageMessage(diagnostic, source);
  }

  if (code === 'E5008') {
    const messageAll = `${diagnostic.message.en}\n${diagnostic.message.fa}`;
    if (messageAll.includes('“}”') || messageAll.includes('«}»')) {
      const trimmed = source.replace(/\s+$/, '');
      const next = `${trimmed}\n}`;
      return sourceFix(
        'close-block',
        loc('Add the closing brace “}”', 'اضافه کردن آکولاد پایانی «}»'),
        next,
        source,
      );
    }
    if (messageAll.includes('“{”') || messageAll.includes('«{»')) {
      return fixMissingBracket(diagnostic, source, '{');
    }
    if (span && /new indented line|خط جدید با تورفتگی/i.test(messageAll)) {
      const rawOffset = columnOffset(span.text, column);
      const at = span.start + Math.min(rawOffset, span.text.length);
      const next = `${source.slice(0, at)}\n  ${source.slice(at).replace(/^[ \t]+/, '')}`;
      return sourceFix(
        'start-indented-line',
        loc('Start the block on a new indented line', 'شروع بلاک در یک خط جدید با تورفتگی'),
        next,
        source,
      );
    }
    if (/indent the lines|فاصله تورفته|تورفته کنید/i.test(messageAll) && span) {
      const trimmedStart = span.text.replace(/^[ \t]*/, '');
      if (!trimmedStart) return null;
      const nextLine = `  ${span.text}`;
      const next =
        source.slice(0, span.start) +
        nextLine +
        source.slice(span.start + span.text.length);
      return sourceFix(
        'indent-line',
        loc('Indent the lines inside the block', 'تورفته کردن خط‌های داخل بلاک'),
        next,
        source,
      );
    }
    return null;
  }

  if (code === 'E5006') {
    return featureFixForMessage(message);
  }

  if (code === 'E5007') {
    return operatorFixForMessage(message);
  }

  if ((code === 'E5004' || code === 'E5009') && span) {
    const at = wordRangeAt(span.text, column);
    if (!at) return null;
    const raw = at.text;
    if (code === 'E5009') {
      const suffix = '_name';
      let candidate = `${raw}${suffix}`;
      let counter = 2;
      while (new RegExp(`(?<!${WORD})${escapeRegExp(candidate)}(?!${WORD})`, 'u').test(source)) {
        candidate = `${raw}${suffix}${counter}`;
        counter += 1;
      }
      const next =
        source.slice(0, span.start + at.start) +
        candidate +
        source.slice(span.start + at.end);
      return sourceFix(
        'rename-keyword',
        loc(`Rename it to “${candidate}”`, `تغییر نام به «${candidate}»`),
        next,
        source,
      );
    }
    const candidate = closestMatch(raw, activeWords(language));
    if (!candidate) return null;
    const next =
      source.slice(0, span.start + at.start) +
      candidate +
      source.slice(span.start + at.end);
    return sourceFix(
      'replace-word',
      loc(`Use “${candidate}” instead`, `استفاده از «${candidate}» به‌جای آن`),
      next,
      source,
    );
  }

  if (code === 'E6009') {
    return featureFixForMessage(message);
  }

  if (code === 'E6020') {
    return packFixForMessage(message);
  }

  if (code === 'E7011') {
    return languageFix(
      'turn-on-null-safety',
      loc('Turn on null safety', 'روشن کردن ایمنی تهی'),
      { type: 'setFeature', feature: 'nullSafety', value: true },
    );
  }

  if (code === 'E6001' || code === 'E7004' || code === 'E8007') {
    return fixUnknownWord(
      diagnostic,
      source,
      declaredVariables(source, language),
      (next) => loc(`Use “${next}” instead`, `استفاده از «${next}» به‌جای آن`),
      'rename-variable',
    );
  }

  if (code === 'E6004' || code === 'E7005' || code === 'E8003') {
    return fixUnknownWord(
      diagnostic,
      source,
      [...BUILTIN_FUNCTIONS, ...declaredFunctions(source, language)],
      (next) => loc(`Use “${next}” instead`, `استفاده از «${next}» به‌جای آن`),
      'rename-function',
    );
  }

  if (code === 'E7003') {
    return fixUnknownWord(
      diagnostic,
      source,
      parseTypes(language),
      (next) => loc(`Use “${next}” instead`, `استفاده از «${next}» به‌جای آن`),
      'rename-type',
    );
  }

  if (code === 'E7001') {
    return fixStrictAnnotation(diagnostic, source, false);
  }

  if (code === 'E7002') {
    return fixStrictAnnotation(diagnostic, source, true);
  }

  if (code === 'E7010') {
    return fixNullability(diagnostic, source);
  }

  if (['E7008', 'E7007', 'E7014', 'E7012', 'E8002', 'E8015'].includes(code)) {
    if (code === 'E8015') return packFixForMessage(message);
    return fixWrongType(diagnostic, source);
  }

  if (code === 'E5003') {
    const lines = lineList(source);
    const current = lines[lineNumber - 1] ?? '';
    const indent = current.match(/^[ \t]*/)?.[0] ?? '';
    if (indent.length > 0) {
      for (let other = lineNumber - 2; other >= 0; other -= 1) {
        const candidate = lines[other] ?? '';
        if (!candidate.trim()) continue;
        const otherIndent = candidate.match(/^[ \t]*/)?.[0] ?? '';
        if (otherIndent !== indent) {
          const targetSpan = lineSpan(source, lineNumber);
          if (!targetSpan) return null;
          const fixedLine = `${otherIndent}${current.replace(/^[ \t]*/, '')}`;
          const next =
            source.slice(0, targetSpan.start) +
            fixedLine +
            source.slice(targetSpan.start + targetSpan.text.length);
          return sourceFix(
            'align-indent',
            loc(
              `Line up with ${otherIndent.length} spaces`,
              `هم‌تراز کردن با ${otherIndent.length} فاصله`,
            ),
            next,
            source,
          );
        }
      }
    }
  }

  return null;
}
