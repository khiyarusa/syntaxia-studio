import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './templates';
import { parseProgramLocal } from './parser';
import { runProgramLocal } from './interpreter';
import { validateLanguage } from './validation';
import { buildSampleSource } from './components/SamplePreview';
import {
  GUIDED_BASE_IDS,
  buildGuidedLanguage,
  buildGuidedProject,
} from './guided';
import {
  parseTemplateFile,
  serializeTemplateFile,
  templateFileName,
} from './templateFile';

const template = (id: string) => TEMPLATES.find((item) => item.id === id)!;

describe('stage 23 templates gallery', () => {
  it('ships five new beginner templates that all validate and run immediately', () => {
    for (const id of GUIDED_BASE_IDS) {
      const language = template(id);
      expect(validateLanguage(language).filter((item) => item.severity === 'error')).toEqual([]);
      for (const sampleLang of ['en', 'fa'] as const) {
        const source = buildSampleSource(language, sampleLang);
        const parsed = parseProgramLocal(language, source);
        expect(parsed.ok, `${id} ${sampleLang}: ${JSON.stringify(parsed.diagnostics)}`).toBe(true);
        const run = runProgramLocal(language, source);
        expect(run.ok, `${id} ${sampleLang}: ${JSON.stringify(run.diagnostics)}`).toBe(true);
        expect(run.output.length).toBeGreaterThan(0);
      }
    }
    expect(TEMPLATES).toHaveLength(11);
  });

  it('guided answers always produce a valid, runnable language even with bad input', () => {
    for (const id of GUIDED_BASE_IDS) {
      const base = template(id);
      const language = buildGuidedLanguage(base, {
        name: '   ',
        baseId: id,
        words: { print: 'say something!', if: '1bad', while: '' },
      });
      expect(validateLanguage(language).filter((item) => item.severity === 'error')).toEqual([]);
      expect(language.name.trim().length).toBeGreaterThan(0);
      const source = buildSampleSource(language, 'en');
      expect(parseProgramLocal(language, source).ok).toBe(true);
      const run = runProgramLocal(language, source);
      expect(run.ok).toBe(true);
      expect(run.output.length).toBeGreaterThan(0);
    }
  });

  it('guided answers keep duplicate words unique and trim names', () => {
    const base = template('calc');
    const language = buildGuidedLanguage(base, {
      name: 'A'.repeat(120),
      baseId: 'calc',
      words: { print: 'if', if: 'if', while: 'while' },
    });
    expect(Array.from(language.name)).toHaveLength(80);
    const errors = validateLanguage(language).filter((item) => item.severity === 'error');
    expect(errors).toEqual([]);
    const words = Object.values(language.keywords).map((item) => item[language.keywordLanguage]);
    expect(new Set(words.map((word) => word.toLowerCase())).size).toBe(words.length);
    expect(language.keywords.print?.en).not.toBe(language.keywords.if?.en);
  });

  it('builds a guided project with a preloaded working sample', () => {
    const project = buildGuidedProject(
      template('kiddo'),
      {
        name: 'Star Box',
        baseId: 'kiddo',
        words: { print: 'tell', if: 'check', while: 'again' },
      },
      'en',
    );
    expect(project.formatVersion).toBe(1);
    expect(project.language.name).toBe('Star Box');
    expect(project.language.keywords.print?.en).toBe('tell');
    expect(project.workspace.playgroundCode.length).toBeGreaterThan(0);
    const run = runProgramLocal(project.language, project.workspace.playgroundCode);
    expect(run.ok).toBe(true);
    expect(run.output.length).toBeGreaterThan(0);
  });

  it('exports and imports templates as single files, including bare IR files', () => {
    const calc = template('calc');
    const serialized = serializeTemplateFile(calc, 'en');
    expect(templateFileName(calc)).toBe('syntaxia-calc.syntaxia.json');
    const roundtrip = parseTemplateFile(serialized);
    expect(roundtrip.ok).toBe(true);
    if (roundtrip.ok) {
      expect(roundtrip.project.language.id).toBe('calc');
      expect(roundtrip.project.workspace.playgroundCode.length).toBeGreaterThan(0);
    }

    const bare = parseTemplateFile(JSON.stringify(calc));
    expect(bare.ok).toBe(true);
    if (bare.ok) expect(bare.project.language.name).toBe('Calc');

    const badJson = parseTemplateFile('{broken');
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) {
      expect(badJson.error.code).toBe('E2101');
      expect(badJson.error.messageEn.length).toBeGreaterThan(0);
      expect(badJson.error.messageFa.length).toBeGreaterThan(0);
    }

    const invalidTemplate = parseTemplateFile(
      JSON.stringify({ ...calc, keywords: { ...calc.keywords, print: { en: '', fa: '' } } }),
    );
    expect(invalidTemplate.ok).toBe(false);
    if (!invalidTemplate.ok) {
      expect(invalidTemplate.error.code).toBe('E2102');
    }
  });
});
