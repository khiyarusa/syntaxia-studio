import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './templates';
import { catalogEntry, errorAreaLabel, ERROR_HELP } from './errorCatalog';
import {
  looksLikeRawTechnical,
  sanitizeUserFacingText,
  suggestErrorFix,
  closestMatch,
  levenshtein,
} from './errors';
import { applyFixAction } from './validation';

const salam = TEMPLATES.find((item) => item.id === 'salam')!;
const core = TEMPLATES.find((item) => item.id === 'core')!;

function collectSourceCodes(dir: string, result: Set<string>) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) collectSourceCodes(path, result);
    else if (/\.(ts|tsx|rs)$/.test(entry)) {
      const text = readFileSync(path, 'utf8');
      for (const match of text.matchAll(/\b([EW]\d{4})\b/g)) result.add(match[1]!);
    }
  }
}

describe('stage 24 error catalog and human messages', () => {
  it('gives every catalog entry bilingual text, an area and an explanation', () => {
    for (const [code, entry] of Object.entries(ERROR_HELP)) {
      const catalog = catalogEntry(code);
      expect(catalog.area).toBeTruthy();
      expect(errorAreaLabel(catalog.area).en.length).toBeGreaterThan(0);
      expect(errorAreaLabel(catalog.area).fa.length).toBeGreaterThan(0);
      for (const field of ['title', 'cause', 'fix', 'eli5'] as const) {
        expect(catalog[field].en.trim().length, `${code}.${field}.en`).toBeGreaterThan(3);
        expect(catalog[field].fa.trim().length, `${code}.${field}.fa`).toBeGreaterThan(3);
        expect(/[\u0600-\u06FF]/.test(catalog[field].fa), `${code}.${field}.fa`).toBe(true);
      }
      expect(looksLikeRawTechnical(entry.five.en)).toBe(false);
    }
  });

  it('documents every diagnostic code used in the source tree', () => {
    const codes = new Set<string>();
    collectSourceCodes(resolve(process.cwd(), 'src'), codes);
    collectSourceCodes(resolve(process.cwd(), 'crates'), codes);
    const catalogDoc = readFileSync(
      resolve(process.cwd(), 'docs/error-catalog.md'),
      'utf8',
    );
    const missing = [...codes].filter((code) => !catalogDoc.includes(code));
    expect(missing).toEqual([]);
    // Every code has a usable friendly fallback even when not explicitly listed.
    for (const code of codes) {
      const entry = catalogEntry(code);
      expect(entry.title.en.length).toBeGreaterThan(3);
      expect(entry.title.fa.length).toBeGreaterThan(3);
    }
  });

  it('detects and strips raw engine stack traces before the UI shows them', () => {
    const traces = [
      'TypeError: undefined is not a function\n    at foo (app.js:1:2)',
      'thread \'main\' panicked at src/parser.rs:42:9',
      'stack backtrace:\n  0: std::panicking',
      'Error: boom\n at x (y:1:2)',
    ];
    for (const trace of traces) {
      expect(looksLikeRawTechnical(trace), trace).toBe(true);
      expect(sanitizeUserFacingText(trace, 'Something friendly')).toBe('Something friendly');
    }
    expect(looksLikeRawTechnical('Try adding a closing quote.')).toBe(false);
    expect(sanitizeUserFacingText('Try adding a closing quote.', 'fallback')).toBe(
      'Try adding a closing quote.',
    );
  });

  it('offers safe fixes for missing end block, quotes, unknown words, types and variables', () => {
    expect(levenshtein('print', 'prnt')).toBe(1);
    expect(closestMatch('prnt', ['print', 'if', 'let'])).toBe('print');

    const missingBrace = suggestErrorFix(
      {
        code: 'E5008',
        line: 3,
        column: 1,
        message: { en: 'Add “}” to close this block.', fa: 'برای بستن این بلاک «}» اضافه کنید.' },
      },
      'if true {\n  print("hi")\n',
      core,
    );
    expect(missingBrace?.kind).toBe('source');
    if (missingBrace?.kind === 'source') expect(missingBrace.nextSource.trimEnd()).toMatch(/}$/);

    const openQuote = suggestErrorFix(
      {
        code: 'E5002',
        line: 1,
        column: 9,
        message: { en: 'This text string never closes.', fa: 'این رشته بسته نشده.' },
      },
      'let x = "hi',
      core,
    );
    expect(openQuote?.kind).toBe('source');
    if (openQuote?.kind === 'source') expect(openQuote.nextSource).toBe('let x = "hi"');

    const unknownKeyword = suggestErrorFix(
      {
        code: 'E5004',
        line: 1,
        column: 1,
        message: {
          en: 'I didn\'t expect “prnt” here. Start a statement with one of your words.',
          fa: 'اینجا انتظار «prnt» را نداشتم.',
        },
      },
      'prnt("hi")\n',
      core,
    );
    expect(unknownKeyword?.kind).toBe('source');
    if (unknownKeyword?.kind === 'source') expect(unknownKeyword.nextSource).toContain('print(');

    const missingType = suggestErrorFix(
      {
        code: 'E7001',
        line: 1,
        column: 1,
        message: {
          en: 'Strict mode needs a type for “x”. Add “: number” after the name.',
          fa: 'حالت سخت‌گیر برای «x» به نوع نیاز دارد. بعد از نام «: number» اضافه کنید.',
        },
      },
      'let x = 1\n',
      core,
    );
    expect(missingType?.kind).toBe('source');
    if (missingType?.kind === 'source') {
      expect(missingType.nextSource).toMatch(/let x: (number|any) = 1/);
    }

    const nullableFix = suggestErrorFix(
      {
        code: 'E7010',
        line: 1,
        column: 1,
        message: {
          en: 'null can\'t be stored in a variable of type “number”. Make the type nullable with “number?”.',
          fa: 'مقدار null را نمی‌توان در متغیری از نوع «number» ذخیره کرد.',
        },
      },
      'let x: number = null\n',
      core,
    );
    expect(nullableFix?.kind).toBe('source');
    if (nullableFix?.kind === 'source') expect(nullableFix.nextSource).toContain('number?');

    const unknownVariable = suggestErrorFix(
      {
        code: 'E6001',
        line: 2,
        column: 1,
        message: {
          en: 'I couldn\'t find the variable “شمرش”.',
          fa: 'متغیر «شمرش» را پیدا نکردم.',
        },
      },
      'بگذار شمارش = 1\nچاپ(شمرش)\n',
      salam,
    );
    expect(unknownVariable?.kind).toBe('source');
    if (unknownVariable?.kind === 'source') {
      expect(unknownVariable.nextSource).toContain('چاپ(شمارش)');
    }

    const featureFix = suggestErrorFix(
      {
        code: 'E5006',
        line: 1,
        column: 1,
        message: {
          en: 'Lists are turned off in this language. Turn lists on.',
          fa: 'فهرست‌ها در این زبان خاموش‌اند.',
        },
      },
      '[1, 2]',
      salam,
    );
    expect(featureFix?.kind).toBe('language');
    if (featureFix?.kind === 'language') {
      expect(featureFix.action).toMatchObject({ type: 'setFeature', value: true });
    }
  });

  it('applies new operator and pack fixes through the shared validation fix path', () => {
    const operatorsOff = applyFixAction(salam, {
      type: 'setOperator',
      operator: 'arithmetic',
      value: true,
    });
    expect(operatorsOff.operators.arithmetic).toBe(true);
    const packsOn = applyFixAction(salam, {
      type: 'setPack',
      pack: 'math',
      value: true,
    });
    expect(packsOn.packs.math).toBe(true);
  });
});
