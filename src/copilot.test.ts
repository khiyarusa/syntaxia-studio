import { describe, expect, it } from 'vitest';
import { TEMPLATES, cloneTemplate } from './templates';
import { runProgramLocal } from './interpreter';
import {
  answerCopilotQuestion,
  bindingSuggestions,
  detectIntent,
  exampleSuggestions,
  nextStepAdvice,
  problemArea,
  reviewDesign,
  suggestKeywords,
} from './copilot';
import type { LanguageDefinition } from './bridge/types';

function template(id: string): LanguageDefinition {
  const found = TEMPLATES.find((item) => item.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return cloneTemplate(found);
}

describe('stage 14 offline copilot', () => {
  it('suggests short bilingual keyword alternatives without duplicates', () => {
    const salam = template('salam');
    const suggestions = suggestKeywords(salam);
    expect(suggestions.length).toBeGreaterThanOrEqual(7);
    for (const suggestion of suggestions) {
      expect(suggestion.alternatives.length).toBeGreaterThan(0);
      for (const alt of suggestion.alternatives) {
        expect(alt.en.length).toBeGreaterThan(0);
        expect(alt.fa.length).toBeGreaterThan(0);
        expect(alt.en).not.toBe(suggestion.current.en);
        expect(alt.fa).not.toBe(suggestion.current.fa);
      }
    }
    const letSuggestion = suggestions.find((item) => item.role === 'let');
    expect(letSuggestion?.alternatives.some((alt) => alt.fa === 'بساز')).toBe(true);
  });

  it('reviews design pitfalls and stays quiet for healthy designs', () => {
    expect(reviewDesign(template('salam'))).toEqual([]);
    const core = template('core');
    const coreIds = reviewDesign(core).map((finding) => finding.id);
    expect(coreIds).toContain('classes-unimplemented');
    expect(coreIds).toContain('async-unimplemented');
    expect(coreIds).toContain('strict-reminder');

    const filesOff = template('salam');
    filesOff.features.files = true;
    filesOff.packs.files = false;
    filesOff.features.network = true;
    filesOff.packs.http = false;
    filesOff.keywords.let.fa = 'یک کلمه خیلی خیلی بلند';
    filesOff.description.fa = 'کوتاه';
    const ids = reviewDesign(filesOff).map((finding) => finding.id);
    expect(ids).toContain('files-pack-off');
    expect(ids).toContain('http-pack-off');
    expect(ids).toContain('long-keywords');
    expect(ids).toContain('short-description');
    for (const finding of reviewDesign(filesOff)) {
      expect(finding.title.en.length).toBeGreaterThan(2);
      expect(finding.title.fa.length).toBeGreaterThan(2);
      expect(finding.detail.en.length).toBeGreaterThan(10);
      expect(finding.detail.fa.length).toBeGreaterThan(10);
    }
  });

  it('produces runnable examples and binding demos for every template', () => {
    for (const language of TEMPLATES) {
      const examples = exampleSuggestions(language);
      expect(examples.length).toBeGreaterThanOrEqual(5);
      const bindings = bindingSuggestions(language);
      expect(bindings.length).toBeGreaterThanOrEqual(6);
      for (const binding of bindings) {
        expect(binding.functions.length).toBeGreaterThan(0);
        const result = runProgramLocal(language, binding.sample);
        expect(
          result.ok,
          `${language.id}/${binding.packId}: ${JSON.stringify(result.diagnostics)}`,
        ).toBe(true);
        expect(result.output.length).toBeGreaterThan(0);
      }
      if (language.typing !== 'dynamic') {
        const checked = runProgramLocal(language, bindings[0]!.sample);
        expect(checked.ok).toBe(true);
      }
    }
    const salamBindings = bindingSuggestions(template('salam'));
    const ids = salamBindings.map((item) => item.packId);
    expect(ids).toContain('games');
    expect(ids).toContain('ui');
    expect(ids).toContain('strings');
  });

  it('explains problem areas, next steps, intents and answers in both languages', () => {
    expect(problemArea('E5001').en).toContain('Syntax');
    expect(problemArea('E5001').fa).toContain('نحو');
    expect(problemArea('E7008').en).toContain('Type');
    expect(problemArea('W1005').en).toContain('warning');
    expect(problemArea('E9000').en).toContain('Tools');
    expect(problemArea('E8001').en).toContain('Export');
    for (const code of ['E1005', 'E5001', 'E6022', 'E7008', 'W1101', 'E8001']) {
      expect(nextStepAdvice(code).en.length).toBeGreaterThan(10);
      expect(nextStepAdvice(code).fa.length).toBeGreaterThan(10);
    }
    expect(detectIntent('suggest keywords')).toBe('keywords');
    expect(detectIntent('کلمه‌های بهتری بده')).toBe('keywords');
    expect(detectIntent('explain this error')).toBe('errors');
    expect(detectIntent('خطا را توضیح بده')).toBe('errors');
    expect(detectIntent('generate example')).toBe('examples');
    expect(detectIntent('نمونه بده')).toBe('examples');
    expect(detectIntent('stdlib bindings')).toBe('bindings');
    expect(detectIntent('کتابخانه')).toBe('bindings');
    expect(detectIntent('review my design')).toBe('review');
    expect(detectIntent('بازبینی طراحی')).toBe('review');
    expect(detectIntent('hello there')).toBe('help');
    const salam = template('salam');
    for (const question of ['example', 'clean examples', 'خطا', 'کتابخانه', 'review', 'anything']) {
      const answer = answerCopilotQuestion(question, salam);
      expect(answer.en.length).toBeGreaterThan(15);
      expect(answer.fa.length).toBeGreaterThan(15);
    }
  });
});
