import { describe, expect, it } from 'vitest';
import fixtures from '../examples/fixtures/interpreter-cases.json';
import type {
  FeatureKey,
  PackKey,
  LanguageDefinition,
  OperatorKey,
  RunPermissions,
} from './bridge/types';
import { TEMPLATES, cloneTemplate } from './templates';
import { runProgramLocal } from './interpreter';

interface Patch {
  op: 'setFeature' | 'setOperator' | 'setPack';
  feature?: string;
  operator?: string;
  pack?: string;
  value?: boolean;
}

interface InterpreterCase {
  name: string;
  template: string;
  patches?: Patch[];
  permissions?: RunPermissions;
  maxSteps?: number;
  source: string;
  expectedOk: boolean;
  expectedOutput: string[];
  expectedVariables: Record<string, string>;
  expectedDiagnostics: Array<{
    code: string;
    line: number;
    column: number;
    permission?: string;
  }>;
}

const cases = fixtures as unknown as InterpreterCase[];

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
      next = { ...next, features: { ...next.features, [feature]: Boolean(patch.value) } };
    } else if (patch.op === 'setOperator') {
      const operator = patch.operator as OperatorKey;
      next = { ...next, operators: { ...next.operators, [operator]: Boolean(patch.value) } };
    } else if (patch.op === 'setPack') {
      const pack = patch.pack as PackKey;
      next = { ...next, packs: { ...next.packs, [pack]: Boolean(patch.value) } };
    }
  }
  return next;
}

describe('shared interpreter fixtures (parity with Rust runtime)', () => {
  it('covers a meaningful set of programs and errors', () => {
    expect(cases.length).toBeGreaterThanOrEqual(15);
  });

  for (const testCase of cases) {
    it(`matches expected runtime result: ${testCase.name}`, () => {
      const language = applyPatches(baseTemplate(testCase.template), testCase.patches);
      const result = runProgramLocal(language, testCase.source, {
        permissions: testCase.permissions,
        maxSteps: testCase.maxSteps,
      });
      expect(result.ok).toBe(testCase.expectedOk);
      expect(result.output).toEqual(testCase.expectedOutput);
      expect(result.variables).toEqual(testCase.expectedVariables);
      expect(
        result.diagnostics.map((diagnostic) => ({
          code: diagnostic.code,
          line: diagnostic.line,
          column: diagnostic.column,
          permission: diagnostic.permission ?? null,
        })),
      ).toEqual(
        testCase.expectedDiagnostics.map((diagnostic) => ({
          code: diagnostic.code,
          line: diagnostic.line,
          column: diagnostic.column,
          permission: diagnostic.permission ?? null,
        })),
      );
      for (const diagnostic of result.diagnostics) {
        expect(diagnostic.message.en.trim().length).toBeGreaterThan(0);
        expect(diagnostic.message.fa.trim().length).toBeGreaterThan(0);
      }
    });
  }
});

describe('time-travel trace mirror', () => {
  it('records step snapshots and can replay earlier output/variables', () => {
    const salam = baseTemplate('salam');
    const result = runProgramLocal(
      salam,
      'بگذار x = 1\nتا x < 3\n  چاپ(x)\n  x = x + 1\n',
    );
    expect(result.ok).toBe(true);
    expect(result.output).toEqual(['1', '2']);
    expect(result.steps.map((step) => step.kind)).toEqual([
      'let',
      'while',
      'print',
      'assign',
      'while',
      'print',
      'assign',
      'while',
    ]);
    const firstPrint = result.steps.find(
      (step) => step.kind === 'print' && step.outputCount === 1,
    );
    expect(firstPrint?.variables.x).toBe('1');
    expect(result.steps[result.steps.length - 1]?.variables.x).toBe('3');
  });

  it('maps parse errors into run diagnostics without throwing', () => {
    const result = runProgramLocal(baseTemplate('salam'), 'چاپ(');
    expect(result.ok).toBe(false);
    expect(result.output).toEqual([]);
    expect(result.steps).toEqual([]);
    expect(result.diagnostics.every((diagnostic) => diagnostic.code.startsWith('E5'))).toBe(true);
  });
});
