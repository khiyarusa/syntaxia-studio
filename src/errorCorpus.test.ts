import { describe, expect, it } from 'vitest';
import { catalogEntry } from './errorCatalog';
import {
  CORPUS_MINIMUM,
  MISTAKE_CORPUS,
  type MistakeEntry,
} from './errorCorpus';
import { runProgramLocal } from './interpreter';
import { parseProgramLocal } from './parser';
import { checkTypesLocal } from './typeChecker';
import { validateLanguage } from './validation';
import { parseTemplateFile } from './templateFile';
import { findJargon } from './plainLanguage';
import { TEMPLATES } from './templates';

function baseLanguage(entry: MistakeEntry) {
  // Each entry's language function replaces specific fields; start from core.
  const base = JSON.parse(JSON.stringify(TEMPLATES.find((item) => item.id === 'core')!));
  return entry.language(base);
}

function runEntry(entry: MistakeEntry): string[] {
  if (entry.mode === 'validate') {
    return validateLanguage(baseLanguage(entry)).map((item) => item.code);
  }
  if (entry.mode === 'template') {
    const result = parseTemplateFile(entry.raw ?? '');
    return result.ok ? [] : [result.error.code];
  }
  if (entry.mode === 'parse') {
    return parseProgramLocal(baseLanguage(entry), entry.source ?? '').diagnostics.map((item) => item.code);
  }
  if (entry.mode === 'types') {
    return checkTypesLocal(baseLanguage(entry), entry.source ?? '').diagnostics.map((item) => item.code);
  }
  return runProgramLocal(baseLanguage(entry), entry.source ?? '', {
    maxSteps: entry.maxSteps ?? 5000,
  }).diagnostics.map((item) => item.code);
}

describe('Stage 35 human error corpus (≥30 common mistakes)', () => {
  it('covers at least 30 real beginner mistakes and every one triggers its expected diagnostic', () => {
    expect(MISTAKE_CORPUS.length).toBeGreaterThanOrEqual(CORPUS_MINIMUM);
    const failures: string[] = [];
    const ids = new Set<string>();
    for (const entry of MISTAKE_CORPUS) {
      expect(ids.has(entry.id), `duplicate id ${entry.id}`).toBe(false);
      ids.add(entry.id);
      const codes = runEntry(entry);
      if (!codes.includes(entry.expectedCode)) {
        failures.push(`${entry.id}: expected ${entry.expectedCode}, got ${codes.join(',') || 'none'}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it('every corpus diagnostic has a plain bilingual human message (what/why/fix) with no jargon', () => {
    const failures: string[] = [];
    for (const entry of MISTAKE_CORPUS) {
      const help = catalogEntry(entry.expectedCode);
      for (const lang of ['en', 'fa'] as const) {
        for (const field of ['title', 'cause', 'fix'] as const) {
          const text = help[field][lang];
          if (!text || text.trim().length < 4) failures.push(`${entry.id}.${field}.${lang} empty`);
          if (lang === 'fa' && !/[\u0600-\u06FF]/.test(text)) failures.push(`${entry.id}.${field}.fa not Persian`);
          if (findJargon(text).length > 0) failures.push(`${entry.id}.${field}.${lang} jargon`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
});
