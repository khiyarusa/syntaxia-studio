import { describe, expect, it } from 'vitest';
import fixtures from '../examples/fixtures/validation-cases.json';
import type {
  Diagnostic,
  FixSuggestion,
  KeywordLanguage,
  LanguageDefinition,
  TypeDefinitions,
} from './bridge/types';
import { TEMPLATES, cloneTemplate } from './templates';
import { applyFix, hasErrors, validateLanguage } from './validation';

interface Patch {
  op:
    | 'setName'
    | 'setId'
    | 'setVersion'
    | 'setKeyword'
    | 'removeKeyword'
    | 'setTagline'
    | 'setFeature'
    | 'setTyping'
    | 'setSyntaxStyle'
    | 'setOperator'
    | 'setTypes';
  role?: string;
  lang?: KeywordLanguage;
  value?: string | boolean | TypeDefinitions;
  feature?: string;
  operator?: string;
}

interface Case {
  name: string;
  base: string;
  patches: Patch[];
  expectedCodes: string[];
}

const cases = fixtures as unknown as Case[];

function applyPatches(language: LanguageDefinition, patches: Patch[]): LanguageDefinition {
  let next = cloneTemplate(language);
  for (const patch of patches) {
    switch (patch.op) {
      case 'setName':
        next = { ...next, name: String(patch.value ?? '') };
        break;
      case 'setId':
        next = { ...next, id: String(patch.value ?? '') };
        break;
      case 'setVersion':
        next = { ...next, version: String(patch.value ?? '') };
        break;
      case 'setTagline':
        next = {
          ...next,
          description: { ...next.description, [patch.lang ?? 'en']: String(patch.value ?? '') },
        };
        break;
      case 'setFeature': {
        const feature = patch.feature as keyof LanguageDefinition['features'];
        next = {
          ...next,
          features: { ...next.features, [feature]: Boolean(patch.value) },
        };
        break;
      }
      case 'setTyping':
        next = {
          ...next,
          typing: String(patch.value) as LanguageDefinition['typing'],
        };
        break;
      case 'setSyntaxStyle':
        next = {
          ...next,
          syntaxStyle: String(patch.value) as LanguageDefinition['syntaxStyle'],
        };
        break;
      case 'setTypes':
        next = { ...next, types: patch.value as TypeDefinitions };
        break;
      case 'setOperator': {
        const operator = patch.operator as keyof LanguageDefinition['operators'];
        next = {
          ...next,
          operators: { ...next.operators, [operator]: Boolean(patch.value) },
        };
        break;
      }
      case 'setKeyword': {
        const role = patch.role ?? '';
        const lang = patch.lang ?? 'en';
        const existing = next.keywords[role];
        if (existing) {
          next = {
            ...next,
            keywords: {
              ...next.keywords,
              [role]: { ...existing, [lang]: String(patch.value ?? '') },
            },
          };
        }
        break;
      }
      case 'removeKeyword': {
        const keywords = { ...next.keywords };
        delete keywords[patch.role ?? ''];
        next = { ...next, keywords };
        break;
      }
    }
  }
  return next;
}

function baseTemplate(id: string): LanguageDefinition {
  const template = TEMPLATES.find((item) => item.id === id);
  if (!template) throw new Error(`missing template ${id}`);
  return template;
}

function applyFixesUntilClean(language: LanguageDefinition): {
  language: LanguageDefinition;
  diagnostics: Diagnostic[];
} {
  let current = language;
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const diagnostics = validateLanguage(current);
    if (!hasErrors(diagnostics)) return { language: current, diagnostics };
    const fix = diagnostics.find((diagnostic) => diagnostic.fix)?.fix;
    if (!fix) break;
    current = applyFix(current, fix);
  }
  return { language: current, diagnostics: validateLanguage(current) };
}

describe('shared validation fixtures (parity with Rust core)', () => {
  it('covers a meaningful set of user-shaped cases', () => {
    expect(cases.length).toBeGreaterThanOrEqual(10);
  });

  for (const testCase of cases) {
    it(`matches expected diagnostic codes: ${testCase.name}`, () => {
      const language = applyPatches(baseTemplate(testCase.base), testCase.patches);
      const diagnostics = validateLanguage(language);
      expect(diagnostics.map((diagnostic) => diagnostic.code)).toEqual(
        testCase.expectedCodes,
      );
      for (const diagnostic of diagnostics) {
        expect(diagnostic.message.en.trim().length).toBeGreaterThan(0);
        expect(diagnostic.message.fa.trim().length).toBeGreaterThan(0);
        expect(diagnostic.path.length).toBeGreaterThan(0);
        if (diagnostic.code.startsWith('E') && diagnostic.code !== 'E1007') {
          expect(diagnostic.fix).toBeDefined();
        }
      }
    });
  }

  for (const testCase of cases) {
    it(`offered fixes resolve every error: ${testCase.name}`, () => {
      const language = applyPatches(baseTemplate(testCase.base), testCase.patches);
      const { diagnostics } = applyFixesUntilClean(language);
      expect(hasErrors(diagnostics)).toBe(false);
    });
  }
});

describe('validation helpers', () => {
  it('keeps every built-in template clean', () => {
    for (const template of TEMPLATES) {
      expect(validateLanguage(template), template.id).toEqual([]);
    }
  });

  it('accepts Persian identifiers and rejects emoji with a one-click fix', () => {
    const salam = cloneTemplate(baseTemplate('salam'));
    expect(validateLanguage(salam)).toEqual([]);

    salam.keywords.print!.fa = 'چاپ!';
    const diagnostics = validateLanguage(salam);
    const error = diagnostics.find((diagnostic) => diagnostic.code === 'E1004');
    expect(error?.fix).toBeDefined();
    const fixed = applyFix(salam, error!.fix as FixSuggestion);
    expect(validateLanguage(fixed)).toEqual([]);
  });

  it('adds a missing keyword role via fix action', () => {
    const core = cloneTemplate(baseTemplate('core'));
    delete core.keywords.if;
    const diagnostics = validateLanguage(core);
    expect(diagnostics.map((d) => d.code)).toEqual(['E1006']);
    const fix = diagnostics[0]!.fix!;
    expect(fix.action.type).toBe('addKeyword');
    const fixed = applyFix(core, fix);
    expect(validateLanguage(fixed)).toEqual([]);
  });

  it('offered warning fixes clear designer conflicts', () => {
    const salam = cloneTemplate(baseTemplate('salam'));
    const asyncWarning = validateLanguage({
      ...salam,
      features: { ...salam.features, functions: false, async: true },
    }).find((diagnostic) => diagnostic.code === 'W1004');
    expect(asyncWarning?.fix?.action).toEqual({
      type: 'setFeature',
      feature: 'functions',
      value: true,
    });
    const afterAsyncFix = applyFix(
      { ...salam, features: { ...salam.features, functions: false, async: true } },
      asyncWarning!.fix!,
    );
    expect(validateLanguage(afterAsyncFix)).toEqual([]);

    const nullWarning = validateLanguage({
      ...salam,
      features: { ...salam.features, nullSafety: true },
    }).find((diagnostic) => diagnostic.code === 'W1005');
    expect(nullWarning?.fix?.action).toEqual({ type: 'setTyping', value: 'inferred' });
    const afterTypingFix = applyFix(
      { ...salam, features: { ...salam.features, nullSafety: true } },
      nullWarning!.fix!,
    );
    expect(validateLanguage(afterTypingFix)).toEqual([]);
  });

  it('never mutates the input language', () => {
    const pixel = cloneTemplate(baseTemplate('pixel'));
    const snapshot = JSON.stringify(pixel);
    pixel.name = '';
    validateLanguage(pixel);
    expect(JSON.stringify({ ...pixel, name: 'Pixel' })).toBe(snapshot);
  });
});
