import { describe, expect, it } from 'vitest';
import fixtures from '../examples/fixtures/type-cases.json';
import type {
  FeatureKey,
  LanguageDefinition,
  OperatorKey,
  TypeDefinitions,
  TypingMode,
} from './bridge/types';
import { TEMPLATES, cloneTemplate } from './templates';
import { checkTypesLocal } from './typeChecker';

interface Patch {
  op: 'setTyping' | 'setFeature' | 'setOperator' | 'setTypes';
  value?: string | boolean | TypeDefinitions;
  feature?: string;
  operator?: string;
}

interface TypeCase {
  name: string;
  template: string;
  patches?: Patch[];
  source: string;
  expectedOk: boolean;
  expectedInferred?: Record<string, string>;
  expectedDiagnostics: Array<{ code: string; line: number; column: number }>;
}

const cases = fixtures as unknown as TypeCase[];

function baseTemplate(id: string): LanguageDefinition {
  const template = TEMPLATES.find((item) => item.id === id);
  if (!template) throw new Error(`missing template ${id}`);
  return template;
}

function applyPatches(language: LanguageDefinition, patches: Patch[] = []): LanguageDefinition {
  let next = cloneTemplate(language);
  for (const patch of patches) {
    if (patch.op === 'setTyping') {
      next = { ...next, typing: patch.value as TypingMode };
    } else if (patch.op === 'setFeature') {
      const feature = patch.feature as FeatureKey;
      next = { ...next, features: { ...next.features, [feature]: Boolean(patch.value) } };
    } else if (patch.op === 'setOperator') {
      const operator = patch.operator as OperatorKey;
      next = { ...next, operators: { ...next.operators, [operator]: Boolean(patch.value) } };
    } else if (patch.op === 'setTypes') {
      next = { ...next, types: patch.value as TypeDefinitions };
    }
  }
  return next;
}

describe('shared type fixtures (parity with Rust checker)', () => {
  it('covers dynamic, inferred, strict, generics, structs, enums, unions and null safety', () => {
    expect(cases.length).toBeGreaterThanOrEqual(20);
  });

  for (const testCase of cases) {
    it(`matches expected type result: ${testCase.name}`, () => {
      const language = applyPatches(baseTemplate(testCase.template), testCase.patches);
      const result = checkTypesLocal(language, testCase.source);
      expect(result.ok).toBe(testCase.expectedOk);
      expect(
        result.diagnostics.map((item) => ({
          code: item.code,
          line: item.line,
          column: item.column,
        })),
      ).toEqual(testCase.expectedDiagnostics);
      if (testCase.expectedInferred) {
        expect(result.inferred).toEqual(testCase.expectedInferred);
      }
      for (const diagnostic of result.diagnostics) {
        expect(diagnostic.message.en.trim().length).toBeGreaterThan(0);
        expect(diagnostic.message.fa.trim().length).toBeGreaterThan(0);
        expect(diagnostic.line).toBeGreaterThanOrEqual(1);
        expect(diagnostic.column).toBeGreaterThanOrEqual(1);
      }
    });
  }
});

describe('type diagnostics quality', () => {
  it('includes bilingual hints and examples for mistakes', () => {
    const result = checkTypesLocal(
      baseTemplate('core'),
      'let score: number = "many"\nprint(score)\n',
    );
    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.hint).toBeDefined();
    expect(result.diagnostics[0]?.example).toBeDefined();
    expect(result.diagnostics[0]?.message.fa.length).toBeGreaterThan(0);
  });

  it('never throws on malformed or tricky programs', () => {
    const language = baseTemplate('core');
    for (const source of ['', 'let x: number? = 1', 'function f<T>(x: T): T { return x }', 'let x = [1, "a"]']) {
      expect(() => checkTypesLocal(language, source)).not.toThrow();
    }
  });
});
