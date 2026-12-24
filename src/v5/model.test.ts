import { describe, expect, it } from 'vitest';
import { ERROR_HELP } from '../errorCatalog';
import { MISTAKE_CORPUS } from '../errorCorpus';
import { findV5Jargon } from '../v5Guards';
import { TEMPLATES } from '../templates';
import {
  ALL_BLOCK_ITEMS,
  PALETTE_ITEMS,
  TRAY_ITEMS,
  V5_FEATURE_ITEMS,
  V5_REACHABILITY,
  createBlockFromItem,
  describeProgram,
  highlightBlockInSentence,
  matchIntent,
  parseBlocks,
  plainErrorForCode,
  searchAllBlocks,
  searchPalette,
  v5TextHasJargon,
} from './model';
import { V5_TEXT, v5Text } from './v5Text';
import { serializeBlocks } from '../blocks';

describe('v5 plain language and model', () => {
  it('has every string in English and Persian with zero banned jargon', () => {
    expect(Object.keys(V5_TEXT.en).sort()).toEqual(Object.keys(V5_TEXT.fa).sort());
    for (const key of Object.keys(V5_TEXT.en) as Array<keyof typeof V5_TEXT.en>) {
      expect(V5_TEXT.en[key].trim(), `empty English string: ${key}`).not.toBe('');
      expect(V5_TEXT.fa[key].trim(), `empty Persian string: ${key}`).not.toBe('');
      const slots = (text: string) =>
        [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
      expect(slots(V5_TEXT.fa[key]), `placeholder parity for ${key}`).toEqual(
        slots(V5_TEXT.en[key]),
      );
    }
    expect(v5TextHasJargon('en')).toEqual([]);
    expect(v5TextHasJargon('fa')).toEqual([]);
    for (const [key, value] of Object.entries(V5_TEXT.fa)) {
      expect(value.length, key).toBeGreaterThan(0);
      expect(/[A-Za-z]/.test(value) && key !== 'feat_vscode' && key !== 'paletteHint' && !value.includes('{'), key).toBe(false);
    }
  });

  it('keeps the bottom tray to at most 7 blocks and plain category names', () => {
    expect(TRAY_ITEMS.length).toBeLessThanOrEqual(7);
    const categories = new Set(TRAY_ITEMS.map((item) => v5Text('en', item.category)));
    for (const name of ['Say', 'Ask', 'Remember', 'If', 'Repeat', 'Math', 'Game']) {
      expect(categories.has(name)).toBe(true);
    }
    expect(ALL_BLOCK_ITEMS.length).toBeGreaterThanOrEqual(10);
    expect(searchAllBlocks('repeat', 'en').map((item) => item.id)).toContain('repeat');
    expect(searchAllBlocks('تکرار', 'fa').map((item) => item.id)).toContain('repeat');
    expect(searchAllBlocks('zzzz-nothing', 'en')).toEqual([]);
  });

  it('intent matching is local, offline and always returns at most 3 useful suggestions', () => {
    for (const query of ['say hello', 'loop', 'تکرار', 'if', 'اگه', 'math', 'run', 'anything random', '']) {
      for (const lang of ['en', 'fa'] as const) {
        const result = matchIntent(query, lang);
        expect(result.length).toBeLessThanOrEqual(3);
      }
    }
    expect(matchIntent('say hello', 'en').map((item) => item.id)).toContain('say');
    expect(matchIntent('loop', 'en').map((item) => item.id)).toContain('repeat');
    expect(matchIntent('تکرار', 'fa').map((item) => item.id)).toContain('repeat');
    expect(matchIntent('if', 'en').map((item) => item.id)).toContain('if');
  });

  it('describes blocks as a live plain sentence in both languages', () => {
    const language = TEMPLATES.find((item) => item.id === 'kiddo')!;
    const print = createBlockFromItem(TRAY_ITEMS[0], language, 'en');
    const ask = createBlockFromItem(TRAY_ITEMS[1], language, 'en');
    const en = describeProgram([print, ask], 'en');
    expect(en).toContain('First');
    expect(en).toContain('Hello!');
    expect(findV5Jargon(en)).toEqual([]);
    const faPrint = createBlockFromItem(TRAY_ITEMS[0], language, 'fa');
    const faAsk = createBlockFromItem(TRAY_ITEMS[1], language, 'fa');
    const fa = describeProgram([faPrint, faAsk], 'fa');
    expect(fa).toContain('اول');
    expect(fa).toContain('سلام!');
    expect(findV5Jargon(fa)).toEqual([]);
    expect(describeProgram([], 'en')).toBe(v5Text('en', 'emptySentences'));
  });

  it('stage 64 highlight finds the sentence phrase for a block in fa+en without double punctuation', () => {
    const language = TEMPLATES.find((item) => item.id === 'kiddo')!;
    const print = { ...createBlockFromItem(TRAY_ITEMS[0], language, 'en'), value: '"Hello!"' };
    const enSentence = describeProgram([print], 'en');
    const en = highlightBlockInSentence(enSentence, print, 'en');
    expect(en).not.toBeNull();
    expect(en!.match).toBe('it says Hello!');
    expect(`${en!.before}${en!.match}${en!.after}`).toBe(enSentence);
    expect(enSentence.includes('!.')).toBe(false);
    expect(enSentence.endsWith('Hello!')).toBe(true);
    const faPrint = { ...createBlockFromItem(TRAY_ITEMS[0], language, 'fa'), value: '"سلام!"' };
    const faSentence = describeProgram([faPrint], 'fa');
    const fa = highlightBlockInSentence(faSentence, faPrint, 'fa');
    expect(fa).not.toBeNull();
    expect(fa!.match).toContain('سلام!');
    expect(`${fa!.before}${fa!.match}${fa!.after}`).toBe(faSentence);
    const missing = highlightBlockInSentence(enSentence, { ...print, kind: 'comment', comment: 'x' }, 'en');
    expect(missing).toBeNull();
  });

  it('stage 64 block <-> text round-trip preserves blocks for both syntax styles', () => {
    const language = TEMPLATES.find((item) => item.id === 'kiddo')!;
    for (const lang of ['en', 'fa'] as const) {
      const blocks = [
        createBlockFromItem(TRAY_ITEMS[0], language, lang),
        createBlockFromItem(TRAY_ITEMS[3], language, lang),
        createBlockFromItem(TRAY_ITEMS[5], language, lang),
      ];
      const text = serializeBlocks(language, blocks);
      const parsed = parseBlocks(JSON.stringify(blocks));
      expect(parsed).toHaveLength(blocks.length);
      expect(serializeBlocks(language, parsed).trim()).toBe(text.trim());
    }
  });

  it('every known error code renders a plain fa+en sentence with zero jargon', () => {
    const codes = new Set<string>([
      ...Object.keys(ERROR_HELP),
      ...MISTAKE_CORPUS.map((entry) => entry.expectedCode),
      'UNKNOWN-CODE',
    ]);
    for (const code of codes) {
      for (const lang of ['en', 'fa'] as const) {
        const plain = plainErrorForCode(code, lang);
        expect(plain.title.length, `${code}.${lang}.title`).toBeGreaterThan(0);
        expect(plain.fix.length, `${code}.${lang}.fix`).toBeGreaterThan(0);
        for (const field of [plain.title, plain.why, plain.fix]) {
          expect(findV5Jargon(field), `${code}.${lang}: ${field}`).toEqual([]);
        }
      }
    }
  });

  it('palette searches fuzzy in fa+en and ranks recent actions first', () => {
    expect(searchPalette('advanced', 'en')[0].action).toBe('advanced');
    expect(searchPalette('پیشرفته', 'fa').some((item) => item.action === 'advanced')).toBe(true);
    expect(searchPalette('نگارخانه', 'fa').some((item) => item.action === 'gallery')).toBe(true);
    expect(searchPalette('تنظیمات', 'fa').some((item) => item.action === 'settings')).toBe(true);
    expect(searchPalette('واگرد', 'fa').some((item) => item.action === 'undo')).toBe(true);
    expect(searchPalette('lang', 'en').map((item) => item.action)).toContain('lang-fa');
    expect(searchPalette('', 'en', ['run', 'save']).slice(0, 2).map((item) => item.id)).toEqual([
      'run',
      'save',
    ]);
  });

  it('stage 50 inventory 48/48 reachable via default, top bar, Advanced or palette', () => {
    const ids = Object.keys(V5_REACHABILITY).map(Number);
    expect(ids.sort((a, b) => a - b)).toEqual(Array.from({ length: 48 }, (_, i) => i + 1));
    const featureIds = new Set(V5_FEATURE_ITEMS.map((item) => item.id));
    const paletteActions = new Set(PALETTE_ITEMS.map((item) => item.action));
    const defaultTargets = new Set([
      'home', 'guide', 'examples', 'tray', 'run', 'sentence', 'result',
      'theme', 'replaceConfirm', 'language', 'undo', 'redo', 'save', 'shortcuts',
    ]);
    for (const [id, entry] of Object.entries(V5_REACHABILITY)) {
      if (entry.where === 'advanced') {
        expect(featureIds.has(entry.target), `#${id} ${entry.target}`).toBe(true);
        expect(paletteActions.has(entry.target), `#${id} palette ${entry.target}`).toBe(true);
      } else if (entry.where === 'palette') {
        expect(paletteActions.has(entry.target), `#${id} palette ${entry.target}`).toBe(true);
      } else {
        expect(defaultTargets.has(entry.target), `#${id} default ${entry.target}`).toBe(true);
      }
    }
    // Every Advanced feature also appears in the command palette.
    for (const feature of V5_FEATURE_ITEMS) {
      expect(paletteActions.has(feature.id), feature.id).toBe(true);
    }
  });
});
