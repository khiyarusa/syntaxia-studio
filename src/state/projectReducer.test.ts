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

  it('reset clears the project and history', () => {
    let state = projectReducer(initialProjectHistory, {
      type: 'load',
      project: makeProject(),
    });
    state = projectReducer(state, { type: 'setName', value: 'X' });
    state = projectReducer(state, { type: 'reset' });
    expect(state).toEqual(initialProjectHistory);
  });

  it('edits without a loaded project do nothing', () => {
    const state = projectReducer(initialProjectHistory, {
      type: 'setName',
      value: 'X',
    });
    expect(state).toBe(initialProjectHistory);
  });
});
