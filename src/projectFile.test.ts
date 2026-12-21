import { describe, expect, it } from 'vitest';
import { parseProjectJson, serializeProject } from './projectFile';
import type { ProjectFile } from './bridge/types';

const legacyProject = {
  formatVersion: 1,
  revision: 1,
  language: {
    irVersion: 1,
    id: 'legacy',
    version: '0.1.0',
    name: 'Legacy',
    description: { en: 'Old project', fa: 'پروژهٔ قدیمی' },
    keywordLanguage: 'en',
    keywords: {},
    typing: 'dynamic',
  },
  workspace: { selectedBlockId: null, playgroundCode: '', playgroundOutput: [] },
};

describe('project file parsing and normalization', () => {
  it('fills safe designer defaults for Stage 00 projects', () => {
    const result = parseProjectJson(JSON.stringify(legacyProject));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const language = result.project.language;
    expect(language.templateKind).toBe('scripting');
    expect(language.syntaxStyle).toBe('indentation');
    expect(language.operators).toEqual({
      arithmetic: true,
      comparison: true,
      logical: true,
      assignment: true,
    });
    expect(language.features).toEqual({
      functions: false,
      classes: false,
      lists: false,
      maps: false,
      files: false,
      network: false,
      async: false,
      generics: false,
      nullSafety: false,
    });
  });

  it('keeps explicit designer fields through serialize/parse roundtrips', () => {
    const parsed = parseProjectJson(JSON.stringify(legacyProject));
    if (!parsed.ok) throw new Error('legacy fixture should parse');
    const project: ProjectFile = {
      ...parsed.project,
      language: {
        ...parsed.project.language,
        templateKind: 'game',
        syntaxStyle: 'braces',
        operators: {
          arithmetic: true,
          comparison: false,
          logical: false,
          assignment: true,
        },
      },
    };
    const roundtripped = parseProjectJson(serializeProject(project));
    expect(roundtripped.ok).toBe(true);
    if (roundtripped.ok) {
      expect(roundtripped.project.language.templateKind).toBe('game');
      expect(roundtripped.project.language.syntaxStyle).toBe('braces');
      expect(roundtripped.project.language.operators.comparison).toBe(false);
    }
  });

  it('rejects invalid designer field shapes with friendly localized errors', () => {
    const bad = {
      ...legacyProject,
      language: { ...legacyProject.language, templateKind: 'alien' },
    };
    const result = parseProjectJson(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E2005');
      expect(result.error.messageEn).toContain('templateKind');
      expect(result.error.messageFa).toContain('templateKind');
    }

    const badOperator = {
      ...legacyProject,
      language: {
        ...legacyProject.language,
        operators: { arithmetic: 'yes' },
      },
    };
    const operatorResult = parseProjectJson(JSON.stringify(badOperator));
    expect(operatorResult.ok).toBe(false);
  });
  it('fills default library packs for older projects and rejects invalid pack flags', () => {
    const parsed = parseProjectJson(JSON.stringify(legacyProject));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.project.language.packs.math).toBe(true);
      expect(parsed.project.language.packs.core).toBe(true);
      expect(parsed.project.language.packs.games).toBe(true);
      expect(parsed.project.language.packs.ui).toBe(true);
      expect(parsed.project.language.packs.automation).toBe(false);
    }
    const bad = {
      ...legacyProject,
      language: { ...legacyProject.language, packs: { math: 'yes' } },
    };
    const result = parseProjectJson(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E2005');
      expect(result.error.messageEn).toContain('packs.math');
    }
  });

});
