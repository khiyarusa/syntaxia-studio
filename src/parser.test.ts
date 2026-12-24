import { describe, expect, it } from 'vitest';
import fixtures from '../examples/fixtures/parser-cases.json';
import type {
  FeatureKey,
  KeywordLanguage,
  LanguageDefinition,
  OperatorKey,
} from './bridge/types';
import { TEMPLATES, cloneTemplate } from './templates';
import { normalizeKeywordWord, parseProgramLocal, statementKinds } from './parser';

interface Patch {
  op: 'setFeature' | 'setOperator' | 'setGrammar';
  feature?: string;
  operator?: string;
  key?: string;
  value?: boolean | string | string[];
}

interface ParserCase {
  name: string;
  template: string;
  patches?: Patch[];
  source: string;
  expectedOk: boolean;
  expectedStatementKinds: string[];
  expectedDiagnostics: Array<{ code: string; line: number; column: number }>;
}

const cases = fixtures as unknown as ParserCase[];

function baseTemplate(id: string): LanguageDefinition {
  const template = TEMPLATES.find((item) => item.id === id);
  if (!template) throw new Error(`missing template ${id}`);
  return template;
}

function applyPatches(language: LanguageDefinition, patches: Patch[] = []): LanguageDefinition {
  let next = cloneTemplate(language);
  for (const patch of patches) {
    if (patch.op === 'setFeature') {
      const feature = patch.feature as FeatureKey;
      next = {
        ...next,
        features: { ...next.features, [feature]: Boolean(patch.value) },
      };
    } else if (patch.op === 'setOperator') {
      const operator = patch.operator as OperatorKey;
      next = {
        ...next,
        operators: { ...next.operators, [operator]: Boolean(patch.value) },
      };
    } else if (patch.op === 'setGrammar') {
      const grammar = {
        comments: ['#', '//'],
        mixedKeywords: false,
        hexNumbers: true,
        binaryNumbers: true,
        numericUnderscores: true,
        singleQuotes: true,
        associativity: 'left' as const,
        ...(next.grammar ?? {}),
      };
      if (patch.key === 'comments' && Array.isArray(patch.value)) {
        grammar.comments = patch.value;
      } else if (patch.key === 'associativity') {
        grammar.associativity = patch.value === 'right' ? 'right' : 'left';
      } else if (patch.key) {
        (grammar as unknown as Record<string, unknown>)[patch.key] = Boolean(patch.value);
      }
      next = { ...next, grammar };
    }
  }
  return next;
}

describe('shared parser fixtures (parity with Rust compiler)', () => {
  it('covers a meaningful set of valid and invalid programs', () => {
    expect(cases.length).toBeGreaterThanOrEqual(12);
  });

  for (const testCase of cases) {
    it(`matches expected result: ${testCase.name}`, () => {
      const language = applyPatches(baseTemplate(testCase.template), testCase.patches);
      const result = parseProgramLocal(language, testCase.source);
      expect(result.ok).toBe(testCase.expectedOk);
      expect(statementKinds(result)).toEqual(testCase.expectedStatementKinds);
      expect(
        result.diagnostics.map((diagnostic) => ({
          code: diagnostic.code,
          line: diagnostic.line,
          column: diagnostic.column,
        })),
      ).toEqual(testCase.expectedDiagnostics);
      for (const diagnostic of result.diagnostics) {
        expect(diagnostic.message.en.trim().length).toBeGreaterThan(0);
        expect(diagnostic.message.fa.trim().length).toBeGreaterThan(0);
        expect(diagnostic.line).toBeGreaterThanOrEqual(1);
        expect(diagnostic.column).toBeGreaterThanOrEqual(1);
      }
    });
  }
});

describe('stage 65 Persian keyword ZWNJ normalisation', () => {
  it('accepts ZWNJ / space / Arabic letter variants of a keyword without mangling identifiers', () => {
    const salam = baseTemplate('salam');
    const language: LanguageDefinition = cloneTemplate(salam);
    language.keywords.print.fa = 'چاپ‌کن';
    const joined = parseProgramLocal(language, 'چاپ‌کن("سلام")\n');
    expect(joined.ok).toBe(true);
    expect(statementKinds(joined)).toEqual(['print']);
    const arabic = parseProgramLocal(language, 'چاپ‌كن("سلام")\n');
    expect(arabic.ok).toBe(true);
    expect(normalizeKeywordWord('چاپ‌كن')).toBe('چاپکن');
    // Ordinary identifiers with Persian letters and ZWNJ stay identifiers.
    const variable = parseProgramLocal(language, 'بگذار می‌خواهم = 1\nچاپ‌کن(می‌خواهم)\n');
    expect(variable.ok).toBe(true);
    expect(statementKinds(variable)).toEqual(['let', 'print']);
  });
});

describe('parser local behaviour', () => {
  it('never throws on arbitrary input and generates stable token views', () => {
    const salam = baseTemplate('salam');
    for (const source of ['', '{}{}', 'let', '😀🚀', 'بگذار x = "abc', '\u0000\u0001']) {
      const result = parseProgramLocal(salam, source);
      expect(Array.isArray(result.program.statements)).toBe(true);
      for (const diagnostic of result.diagnostics) {
        expect(diagnostic.message.en.length).toBeGreaterThan(0);
      }
    }
  });

  it('respects keyword language when parsing', () => {
    const salam = baseTemplate('salam');
    const persian = parseProgramLocal(salam, 'بگذار پیام = 1\nچاپ(پیام)\n');
    expect(persian.ok).toBe(true);
    const english = parseProgramLocal(
      { ...salam, keywordLanguage: 'en' as KeywordLanguage },
      'بگذار پیام = 1\n',
    );
    expect(english.ok).toBe(false);
  });

  it('reports deep nesting cleanly instead of crashing', () => {
    const salam = baseTemplate('salam');
    const deepParens = `چاپ(${'('.repeat(2000)}1${')'.repeat(2000)})\n`;
    const parenResult = parseProgramLocal(salam, deepParens);
    expect(parenResult.ok).toBe(false);
    expect(parenResult.diagnostics.some((item) => item.code === 'E5013')).toBe(true);

    const core = baseTemplate('core');
    const deepBlocks = `${'if true {\n'.repeat(500)}print(1)\n${'}\n'.repeat(500)}`;
    const blockResult = parseProgramLocal(core, deepBlocks);
    expect(blockResult.ok).toBe(false);
    expect(blockResult.diagnostics.some((item) => item.code === 'E5013')).toBe(true);
  });
});
