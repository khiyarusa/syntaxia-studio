import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './templates';
import { activeKeyword, buildCookbookExamples, buildTutorialSteps } from './docs';
import { runProgramLocal } from './interpreter';
import { checkTypesLocal } from './typeChecker';
import type { LanguageDefinition } from './bridge/types';

const goldenSources = import.meta.glob(
  '../examples/docs/salam/examples/*.syntaxia',
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const goldenOutputs = import.meta.glob(
  '../examples/docs/salam/examples/*.output.txt',
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

function byId(id: string): LanguageDefinition {
  const template = TEMPLATES.find((item) => item.id === id);
  if (!template) throw new Error(`missing template ${id}`);
  return template;
}

describe('stage 10 docs and examples generator', () => {
  it('matches the Rust golden example sources and documented outputs for Salam', () => {
    const salam = byId('salam');
    const examples = buildCookbookExamples(salam);
    const goldenEntries = Object.entries(goldenSources)
      .map(([path, source]) => ({
        id: path.split('/').pop()!.replace('.syntaxia', ''),
        source,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
    expect(examples.map((item) => item.id).sort()).toEqual(goldenEntries.map((item) => item.id));
    for (const example of examples) {
      const golden = goldenSources[`../examples/docs/salam/examples/${example.id}.syntaxia`];
      expect(example.source).toBe(golden);
      const expectedOutput =
        goldenOutputs[`../examples/docs/salam/examples/${example.id}.output.txt`];
      const result = runProgramLocal(salam, example.source);
      expect(result.ok).toBe(true);
      expect(`${result.output.join('\n')}\n`).toBe(expectedOutput);
      expect(result.output.length).toBeGreaterThan(0);
      expect(example.title.en.length).toBeGreaterThan(0);
      expect(example.title.fa.length).toBeGreaterThan(0);
    }
  });

  it('generates valid runnable examples for every built-in language', () => {
    for (const language of TEMPLATES) {
      const examples = buildCookbookExamples(language);
      expect(examples.length).toBeGreaterThanOrEqual(5);
      expect(examples.some((example) => example.id === 'hello')).toBe(true);
      for (const example of examples) {
        if (language.typing !== 'dynamic') {
          const checked = checkTypesLocal(language, example.source);
          expect(
            checked.ok,
            `${language.id}/${example.id} type errors: ${JSON.stringify(checked.diagnostics)}`,
          ).toBe(true);
        }
        const result = runProgramLocal(language, example.source);
        expect(
          result.ok,
          `${language.id}/${example.id} failed: ${JSON.stringify(result.diagnostics)}`,
        ).toBe(true);
        expect(result.output.length).toBeGreaterThan(0);
      }
      const steps = buildTutorialSteps(language);
      expect(steps.length).toBeGreaterThanOrEqual(4);
      for (const step of steps) {
        const result = runProgramLocal(language, step.source);
        expect(result.ok).toBe(true);
      }
    }
  });

  it('uses the language active keywords and style in generated code', () => {
    const salam = byId('salam');
    const core = byId('core');
    expect(activeKeyword(salam, 'print')).toBe('چاپ');
    expect(activeKeyword(core, 'function')).toBe('fn');
    const salamExamples = buildCookbookExamples(salam);
    expect(salamExamples.find((example) => example.id === 'functions')?.source).toContain(
      'کار add',
    );
    expect(salamExamples.find((example) => example.id === 'functions')?.source).not.toContain('{');
    const coreFunctions = buildCookbookExamples(core).find(
      (example) => example.id === 'functions',
    );
    expect(coreFunctions?.source).toContain('fn add(a: number, b: number): number');
    expect(coreFunctions?.source).toContain('{');
  });
});
