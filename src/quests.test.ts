import { describe, expect, it } from 'vitest';
import { TEMPLATES, cloneTemplate } from './templates';
import { QUESTS, emptyQuestProgress, evaluateQuestCheck, findQuest, loadQuestProgress, normalizeQuestProgress, saveQuestProgress, QUEST_STORAGE_KEY } from './quests';
import { EXAMPLE_GALLERY } from './exampleGallery';
import { addBlock, serializeBlocks, type BlockNode } from './blocks';
import { runProgramLocal } from './interpreter';
import { checkTypesLocal } from './typeChecker';
import type { ProjectFile } from './bridge/types';

function template(id: string) {
  return cloneTemplate(TEMPLATES.find((item) => item.id === id)!);
}

function projectWith(templateId: string, code = '', blocks: BlockNode[] = []): ProjectFile {
  const language = template(templateId);
  return {
    formatVersion: 1,
    revision: 1,
    language,
    workspace: {
      selectedBlockId: null,
      playgroundCode: blocks.length > 0 ? serializeBlocks(language, blocks) : code,
      playgroundOutput: [],
      rtlCode: false,
      blocksJson: JSON.stringify(blocks),
    },
  };
}

describe('stage 27 quests and examples gallery', () => {
  it('ships at least 10 short bilingual quests with graduated hints', () => {
    expect(QUESTS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(QUESTS.map((quest) => quest.id)).size).toBe(QUESTS.length);
    for (const quest of QUESTS) {
      expect(quest.minutes).toBeGreaterThanOrEqual(3);
      expect(quest.minutes).toBeLessThanOrEqual(7);
      expect(quest.steps.length).toBeGreaterThanOrEqual(2);
      for (const field of [quest.title, quest.summary]) {
        expect(field.en.length).toBeGreaterThan(3);
        expect(field.fa.length).toBeGreaterThan(3);
        expect(/[\u0600-\u06FF]/.test(field.fa)).toBe(true);
      }
      for (const step of quest.steps) {
        expect(step.title.en.length).toBeGreaterThan(2);
        expect(step.title.fa.length).toBeGreaterThan(2);
        expect(step.instruction.en.length).toBeGreaterThan(8);
        expect(step.instruction.fa.length).toBeGreaterThan(5);
        expect(step.hints.length).toBeGreaterThanOrEqual(2);
        for (const hint of step.hints) {
          expect(hint.en.length).toBeGreaterThan(5);
          expect(hint.fa.length).toBeGreaterThan(4);
        }
      }
    }
  });

  it('checks actual blocks, nested blocks, source, runs and tidy state', () => {
    const first = findQuest('first-words')!;
    const empty = projectWith('salam');
    expect(evaluateQuestCheck(first.steps[0]!.check, empty)).toBe(false);
    const withPrint = addBlock([], 'print', null, 'children', template('salam')).blocks;
    const printed = projectWith('salam', '', withPrint);
    expect(evaluateQuestCheck(first.steps[0]!.check, printed)).toBe(true);
    expect(evaluateQuestCheck(first.steps[1]!.check, printed)).toBe(true);

    const choice = findQuest('choose-path')!;
    let blocks = addBlock([], 'if', null, 'children', template('salam')).blocks;
    expect(evaluateQuestCheck(choice.steps[1]!.check, projectWith('salam', '', blocks))).toBe(false);
    blocks = addBlock(blocks, 'print', blocks[0]!.id, 'children', template('salam')).blocks;
    expect(evaluateQuestCheck(choice.steps[1]!.check, projectWith('salam', '', blocks))).toBe(true);

    const note = findQuest('leave-note')!;
    const comment = addBlock([], 'comment', null, 'children', template('salam')).blocks;
    expect(evaluateQuestCheck(note.steps[0]!.check, projectWith('salam', '', comment))).toBe(true);

    const tidy = findQuest('tidy-up')!;
    expect(evaluateQuestCheck(tidy.steps[1]!.check, projectWith('salam', '', withPrint))).toBe(false);
    let messy = addBlock([], 'print', null, 'children', template('salam')).blocks;
    messy = addBlock(messy, 'let', null, 'children', template('salam')).blocks;
    messy = addBlock(messy, 'if', null, 'children', template('salam')).blocks;
    expect(evaluateQuestCheck(tidy.steps[1]!.check, projectWith('salam', '', messy))).toBe(false);
    const sorted = projectWith('salam', 'let x = 1\nprint(x)\nif 1 < 2\n  print("hi")\n');
    expect(evaluateQuestCheck(tidy.steps[1]!.check, sorted)).toBe(false); // no blocks state

    const lists = findQuest('lists-of-things')!;
    const listProject = projectWith('salam', 'چاپ(sort([3, 1, 2]))\n');
    expect(evaluateQuestCheck(lists.steps[1]!.check, listProject)).toBe(true);
  });

  it('saves, reloads, sanitizes and resets progress locally', () => {
    const progress = {
      completed: ['first-words', 'unknown'],
      activeQuestId: 'remember-value',
      stepIndex: 99,
    };
    saveQuestProgress(normalizeQuestProgress(progress));
    const loaded = loadQuestProgress();
    expect(loaded.completed).toEqual(['first-words']);
    expect(loaded.activeQuestId).toBe('remember-value');
    expect(loaded.stepIndex).toBe(findQuest('remember-value')!.steps.length - 1);
    expect(window.localStorage.getItem(QUEST_STORAGE_KEY)).toContain('first-words');
    expect(normalizeQuestProgress({ completed: 'nope' })).toEqual(emptyQuestProgress());
    window.localStorage.removeItem(QUEST_STORAGE_KEY);
  });

  it('every examples gallery entry is runnable, outputs something and type-checks', () => {
    expect(EXAMPLE_GALLERY.length).toBeGreaterThanOrEqual(10);
    for (const example of EXAMPLE_GALLERY) {
      const language = template(example.templateId);
      const run = runProgramLocal(language, example.source);
      expect(run.ok, `${example.id}: ${JSON.stringify(run.diagnostics)}`).toBe(true);
      expect(run.output.length, example.id).toBeGreaterThan(0);
      if (language.typing !== 'dynamic') {
        const checked = checkTypesLocal(language, example.source);
        expect(checked.ok, `${example.id}: ${JSON.stringify(checked.diagnostics)}`).toBe(true);
      }
      expect(example.title.en.length).toBeGreaterThan(2);
      expect(example.title.fa.length).toBeGreaterThan(2);
      expect(example.description.en.length).toBeGreaterThan(5);
      expect(example.description.fa.length).toBeGreaterThan(5);
    }
  });
});
