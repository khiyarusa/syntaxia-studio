import { describe, expect, it } from 'vitest';
import { TEMPLATES, cloneTemplate } from '../templates';
import type { ProjectFile } from '../bridge/types';
import { HISTORY_LIMIT, initialProjectHistory, projectReducer } from './projectReducer';

function makeProject(): ProjectFile {
  return {
    formatVersion: 1,
    revision: 1,
    language: cloneTemplate(TEMPLATES[0]!),
    workspace: {
      selectedBlockId: null,
      playgroundCode: '',
      playgroundOutput: [],
      rtlCode: false,
    },
  };
}

describe('projectReducer undo/redo and fixes', () => {
  it('loads a project with a clean history', () => {
    const project = makeProject();
    const state = projectReducer(initialProjectHistory, { type: 'load', project });
    expect(state.project).toEqual(project);
    expect(state.past).toEqual([]);
    expect(state.future).toEqual([]);
  });

  it('every edit bumps revision and can be undone and redone', () => {
    let state = projectReducer(initialProjectHistory, {
      type: 'load',
      project: makeProject(),
    });
    state = projectReducer(state, { type: 'setName', value: 'Salam Plus' });
    expect(state.project?.language.name).toBe('Salam Plus');
    expect(state.project?.revision).toBe(2);
    expect(state.past).toHaveLength(1);

    state = projectReducer(state, { type: 'undo' });
    expect(state.project?.language.name).toBe('Salam');
    expect(state.project?.revision).toBe(3);
    expect(state.future).toHaveLength(1);

    state = projectReducer(state, { type: 'redo' });
    expect(state.project?.language.name).toBe('Salam Plus');
    expect(state.project?.revision).toBe(4);
    expect(state.future).toHaveLength(0);
  });

  it('undo and redo are safe no-ops at the ends of history', () => {
    const initial = projectReducer(initialProjectHistory, {
      type: 'load',
      project: makeProject(),
    });
    expect(projectReducer(initial, { type: 'undo' })).toBe(initial);
    expect(projectReducer(initial, { type: 'redo' })).toBe(initial);
  });

  it('caps history at HISTORY_LIMIT entries', () => {
    let state = projectReducer(initialProjectHistory, {
      type: 'load',
      project: makeProject(),
    });
    for (let i = 0; i < HISTORY_LIMIT + 10; i += 1) {
      state = projectReducer(state, { type: 'setName', value: `Name ${i}` });
    }
    expect(state.past).toHaveLength(HISTORY_LIMIT);
    expect(state.project?.language.name).toBe(`Name ${HISTORY_LIMIT + 9}`);
  });

  it('applies a fix action and restores a clean language', () => {
    let state = projectReducer(initialProjectHistory, {
      type: 'load',
      project: makeProject(),
    });
    state = projectReducer(state, {
      type: 'setKeyword',
      role: 'if',
      lang: 'en',
      value: 'let',
    });
    expect(state.project?.language.keywords.if?.en).toBe('let');
    state = projectReducer(state, {
      type: 'applyFix',
      fix: { type: 'setKeyword', role: 'let', lang: 'en', value: 'let_2' },
    });
    expect(state.project?.language.keywords.let?.en).toBe('let_2');
  });

  it('supports tagline and keyword-language edits', () => {
    let state = projectReducer(initialProjectHistory, {
      type: 'load',
      project: makeProject(),
    });
    state = projectReducer(state, {
      type: 'setTagline',
      lang: 'en',
      value: 'A new tagline',
    });
    state = projectReducer(state, {
      type: 'setKeywordLanguage',
      value: 'en',
    });
    expect(state.project?.language.description.en).toBe('A new tagline');
    expect(state.project?.language.keywordLanguage).toBe('en');
  });

  it('resets the project and history', () => {
    let state = projectReducer(initialProjectHistory, {
      type: 'load',
      project: makeProject(),
    });
    state = projectReducer(state, { type: 'setName', value: 'X' });
    state = projectReducer(state, { type: 'reset' });
    expect(state).toEqual(initialProjectHistory);
  });

  it('edits designer choices (typing, syntax, operators, features) with undo', () => {
    let state = projectReducer(initialProjectHistory, {
      type: 'load',
      project: makeProject(),
    });
    state = projectReducer(state, { type: 'setTyping', value: 'strict' });
    state = projectReducer(state, { type: 'setSyntaxStyle', value: 'braces' });
    state = projectReducer(state, { type: 'setOperator', operator: 'logical', value: false });
    state = projectReducer(state, { type: 'setFeature', feature: 'network', value: true });
    expect(state.project?.language.typing).toBe('strict');
    expect(state.project?.language.syntaxStyle).toBe('braces');
    expect(state.project?.language.operators.logical).toBe(false);
    expect(state.project?.language.features.network).toBe(true);
    expect(state.project?.revision).toBe(5);
    expect(state.past).toHaveLength(4);
    state = projectReducer(state, { type: 'undo' });
    expect(state.project?.language.features.network).toBe(false);
    state = projectReducer(state, { type: 'redo' });
    expect(state.project?.language.features.network).toBe(true);
  });

  it('applies designer warning fixes through applyFix', () => {
    let state = projectReducer(initialProjectHistory, {
      type: 'load',
      project: makeProject(),
    });
    state = projectReducer(state, { type: 'setFeature', feature: 'nullSafety', value: true });
    state = projectReducer(state, {
      type: 'applyFix',
      fix: { type: 'setTyping', value: 'inferred' },
    });
    expect(state.project?.language.typing).toBe('inferred');
    state = projectReducer(state, {
      type: 'applyFix',
      fix: { type: 'setFeature', feature: 'classes', value: true },
    });
    expect(state.project?.language.features.classes).toBe(true);
  });

  it('edits without a loaded project do nothing', () => {
    const state = projectReducer(initialProjectHistory, {
      type: 'setName',
      value: 'X',
    });
    expect(state).toBe(initialProjectHistory);
  });
});
