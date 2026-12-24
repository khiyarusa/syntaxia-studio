import type { BlockKind, BlockNode } from '../blocks';
import { BLOCK_KINDS, createBlock, parseBlockList } from '../blocks';
import type {
  Diagnostic,
  LanguageDefinition,
} from '../bridge/types';
import { ERROR_HELP } from '../errorCatalog';
import { EXAMPLE_GALLERY, type ExampleEntry } from '../exampleGallery';
import { findV5Jargon } from '../v5Guards';
import { V5_TEXT, v5Text, type V5Key } from './v5Text';

export type V5Lang = 'en' | 'fa';

export interface TrayItem {
  id: string;
  category: V5Key;
  label: V5Key;
  desc: V5Key;
  kind: BlockKind;
}

/** The bottom tray shows at most 7 context blocks (rule: tray <= 7). */
export const TRAY_ITEMS: TrayItem[] = [
  { id: 'say', category: 'category_say', label: 'block_say', desc: 'block_sayDesc', kind: 'print' },
  { id: 'ask', category: 'category_ask', label: 'block_ask', desc: 'block_askDesc', kind: 'print' },
  { id: 'remember', category: 'category_remember', label: 'block_remember', desc: 'block_rememberDesc', kind: 'let' },
  { id: 'if', category: 'category_if', label: 'block_if', desc: 'block_ifDesc', kind: 'if' },
  { id: 'repeat', category: 'category_repeat', label: 'block_repeat', desc: 'block_repeatDesc', kind: 'while' },
  { id: 'math', category: 'category_math', label: 'block_math', desc: 'block_mathDesc', kind: 'let' },
  { id: 'game', category: 'category_game', label: 'block_game', desc: 'block_gameDesc', kind: 'print' },
];

/** All blocks sheet: plain categories plus every extra block kind. */
export const ALL_BLOCK_ITEMS: TrayItem[] = [
  ...TRAY_ITEMS,
  { id: 'sound', category: 'category_sound', label: 'block_sound', desc: 'block_soundDesc', kind: 'print' },
  { id: 'change', category: 'category_remember', label: 'blockChange', desc: 'blockChangeDesc', kind: 'assign' },
  { id: 'helper', category: 'category_if', label: 'blockFunction', desc: 'blockFunctionDesc', kind: 'function' },
  { id: 'return', category: 'category_if', label: 'blockReturn', desc: 'blockReturnDesc', kind: 'return' },
  { id: 'note', category: 'category_game', label: 'blockNote', desc: 'blockNoteDesc', kind: 'comment' },
  { id: 'check', category: 'category_game', label: 'blockCheck', desc: 'blockCheckDesc', kind: 'assert' },
  { id: 'raw', category: 'category_sound', label: 'blockRaw', desc: 'blockRawDesc', kind: 'raw' },
];

export const HOME_EXAMPLES: ExampleEntry[] = [
  EXAMPLE_GALLERY.find((entry) => entry.id === 'kiddo-first')!,
  EXAMPLE_GALLERY.find((entry) => entry.id === 'salam-hello')!,
  EXAMPLE_GALLERY.find((entry) => entry.id === 'bolt-if')!,
].filter(Boolean);

export function quoteText(lang: V5Lang, key: 'hello' | 'question' | 'game' | 'yes' | 'again' | 'note'): string {
  const values = {
    hello: { en: 'Hello!', fa: 'سلام!' },
    question: { en: 'What is your name?', fa: 'اسمت چیه؟' },
    game: { en: 'Let’s play!', fa: 'بیا بازی کنیم!' },
    yes: { en: 'Yes!', fa: 'آره!' },
    again: { en: 'Again!', fa: 'دوباره!' },
    note: { en: 'A little note', fa: 'یک یادداشت کوچک' },
  } as const;
  return `"${values[key][lang]}"`;
}

export function createBlockFromItem(
  item: TrayItem,
  language: LanguageDefinition,
  lang: V5Lang,
): BlockNode {
  const base = createBlock(item.kind, language);
  switch (item.id) {
    case 'say':
      return { ...base, kind: 'print', value: quoteText(lang, 'hello') };
    case 'ask':
      return { ...base, kind: 'print', value: quoteText(lang, 'question') };
    case 'game':
      return { ...base, kind: 'print', value: quoteText(lang, 'game') };
    case 'sound':
      return { ...base, kind: 'print', value: '"♪"' };
    case 'math':
      return { ...base, kind: 'let', name: 'total', value: '2 + 3' };
    case 'remember':
      return { ...base, kind: 'let', name: 'x', value: '1' };
    case 'if':
      return {
        ...base,
        kind: 'if',
        condition: language.operators.comparison ? '1 < 2' : language.keywords.true?.[language.keywordLanguage] ?? 'true',
        children: [
          {
            id: `${base.id}-then`,
            kind: 'print',
            value: quoteText(lang, 'yes'),
          },
        ],
        elseChildren: [],
      };
    case 'repeat':
      return {
        ...base,
        kind: 'while',
        condition: language.operators.comparison ? '1 > 2' : language.keywords.false?.[language.keywordLanguage] ?? 'false',
        children: [
          {
            id: `${base.id}-body`,
            kind: 'print',
            value: quoteText(lang, 'again'),
          },
        ],
      };
    case 'note':
      return { ...base, kind: 'comment', comment: quoteText(lang, 'note').slice(1, -1) };
    case 'check':
      return {
        ...base,
        kind: 'assert',
        condition: language.keywords.true?.[language.keywordLanguage] ?? 'true',
        value: quoteText(lang, 'yes'),
      };
    case 'return':
      return { ...base, kind: 'return', value: '1' };
    case 'helper':
      return { ...base, kind: 'function', name: 'helper', params: '', type: 'any', children: [] };
    case 'raw':
      return { ...base, kind: 'raw', comment: 'kept safe' };
    case 'change':
      return { ...base, kind: 'assign', name: 'x', value: '2' };
    default:
      return base;
  }
}

export function blockPlainText(block: BlockNode, lang: V5Lang): string {
  const clean = (value: string | undefined, fallback = '…'): string => {
    const text = (value ?? '').trim();
    if (text.length === 0) return fallback;
    if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
      return text.slice(1, -1);
    }
    return text;
  };
  switch (block.kind) {
    case 'print':
      return `${v5Text(lang, 'category_say')}: ${clean(block.value)}`;
    case 'let':
      return `${v5Text(lang, 'block_remember')} ${block.name || 'x'} = ${clean(block.value, '1')}`;
    case 'assign':
      return `${block.name || 'x'} = ${clean(block.value, '1')}`;
    case 'if':
      return `${v5Text(lang, 'category_if')} ${block.condition || '…'}`;
    case 'while':
      return `${v5Text(lang, 'category_repeat')} ${block.condition || '…'}`;
    case 'function':
      return `${v5Text(lang, 'blockFunction')} ${block.name || 'helper'}`;
    case 'return':
      return `${v5Text(lang, 'blockReturn')} ${clean(block.value, '1')}`;
    case 'comment':
      return `# ${block.comment || ''}`.trim();
    case 'assert':
      return `${v5Text(lang, 'blockCheck')} ${block.condition || 'true'}`;
    default:
      return block.comment || block.kind;
  }
}

function sentenceForBlock(
  block: BlockNode,
  lang: V5Lang,
  describeList: (items: BlockNode[]) => string,
): string {
  const value = (raw: string | undefined, fallback = 'a value'): string => {
    const text = (raw ?? '').trim();
    if (!text) return fallback;
    if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
      return text.slice(1, -1);
    }
    return text;
  };
  const body = (children: BlockNode[] | undefined): string =>
    children && children.length > 0
      ? describeList(children)
      : v5Text(lang, 'sentenceEmptyBody');
  switch (block.kind) {
    case 'print':
      return v5Text(lang, 'sentencePrint', { value: value(block.value) });
    case 'let':
      return v5Text(lang, 'sentenceLet', {
        name: block.name || 'x',
        value: value(block.value, '1'),
      });
    case 'assign':
      return v5Text(lang, 'sentenceAssign', {
        name: block.name || 'x',
        value: value(block.value, '1'),
      });
    case 'if':
      return v5Text(lang, 'sentenceIf', {
        condition: block.condition || '…',
        body: body(block.children),
      });
    case 'while':
      return v5Text(lang, 'sentenceWhile', {
        condition: block.condition || '…',
        body: body(block.children),
      });
    case 'function':
      return v5Text(lang, 'sentenceFunction', { name: block.name || 'helper' });
    case 'return':
      return v5Text(lang, 'sentenceReturn', { value: value(block.value, '1') });
    case 'comment':
      return v5Text(lang, 'sentenceComment');
    case 'assert':
      return v5Text(lang, 'sentenceAssert', { condition: block.condition || 'true' });
    default:
      return v5Text(lang, 'sentenceRaw');
  }
}

/** Live plain sentence describing the whole program. */
export interface HighlightedSentence {
  before: string;
  match: string;
  after: string;
}

/** Stage 64: finds the plain-sentence phrase belonging to one block. */
export function highlightBlockInSentence(
  sentence: string,
  block: BlockNode,
  lang: V5Lang,
): HighlightedSentence | null {
  const clean = (raw: string | undefined, fallback = 'a value'): string => {
    const text = (raw ?? '').trim();
    if (!text) return fallback;
    if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
      return text.slice(1, -1);
    }
    return text;
  };
  let needle: string | null = null;
  switch (block.kind) {
    case 'print':
      needle = v5Text(lang, 'sentencePrint', { value: clean(block.value) });
      break;
    case 'let':
      needle = v5Text(lang, 'sentenceLet', {
        name: block.name || 'x',
        value: clean(block.value, '1'),
      });
      break;
    case 'assign':
      needle = v5Text(lang, 'sentenceAssign', {
        name: block.name || 'x',
        value: clean(block.value, '1'),
      });
      break;
    case 'function':
      needle = v5Text(lang, 'sentenceFunction', { name: block.name || 'helper' });
      break;
    case 'return':
      needle = v5Text(lang, 'sentenceReturn', { value: clean(block.value, '1') });
      break;
    case 'if':
      needle = block.condition?.trim() || null;
      break;
    case 'while':
      needle = block.condition?.trim() || null;
      break;
    default:
      needle = null;
  }
  if (!needle) return null;
  const index = sentence.indexOf(needle);
  if (index < 0) return null;
  return {
    before: sentence.slice(0, index),
    match: needle,
    after: sentence.slice(index + needle.length),
  };
}

export function describeProgram(blocks: BlockNode[], lang: V5Lang): string {
  if (blocks.length === 0) return v5Text(lang, 'emptySentences');
  const describeList = (items: BlockNode[]): string =>
    items
      .map((item) => sentenceForBlock(item, lang, describeList))
      .join(v5Text(lang, 'sentenceAnd'));
  const body = describeList(blocks);
  return `${v5Text(lang, 'sentenceFirst')}${body}${/[.!?؟]$/.test(body) ? '' : '.'}`;
}

export interface IntentSuggestion {
  id: string;
  label: string;
  kind: 'block' | 'action';
  item?: TrayItem;
  action?: 'run' | 'save' | 'advanced' | 'examples';
}

/** Local, offline intent matching: always returns at most 3 suggestions. */
export function matchIntent(query: string, lang: V5Lang): IntentSuggestion[] {
  const text = query.trim().toLowerCase();
  if (!text) return [];
  const tokens = text.split(/\s+/).filter(Boolean);
  const scored: Array<{ score: number; order: number; suggestion: IntentSuggestion }> = [];

  const blockCandidates = ALL_BLOCK_ITEMS.map((item, index) => {
    const kindInfo = BLOCK_KINDS.find((entry) => entry.kind === item.kind);
    const haystack = [
      item.id,
      v5Text('en', item.label),
      v5Text('fa', item.label),
      v5Text('en', item.desc),
      v5Text('fa', item.desc),
      v5Text('en', item.category),
      v5Text('fa', item.category),
      ...(kindInfo?.synonyms.en ?? []),
      ...(kindInfo?.synonyms.fa ?? []),
    ]
      .join(' ')
      .toLowerCase();
    let score = 0;
    if (haystack.includes(text)) score += 6;
    for (const token of tokens) {
      if (haystack.includes(token)) score += tokens.length === 1 ? 3 : 2;
    }
    if (v5Text(lang, item.label).toLowerCase().startsWith(text)) score += 2;
    if (v5Text(lang, item.label).toLowerCase().includes(text)) score += 2;
    return {
      score,
      order: index,
      suggestion: {
        id: item.id,
        label: v5Text(lang, item.label),
        kind: 'block' as const,
        item,
      },
    };
  });

  const rawActions: Array<{ id: string; key: V5Key; action: NonNullable<IntentSuggestion['action']>; words: string[] }> = [
    { id: 'action-run', key: 'intentRun', action: 'run', words: ['run', 'start', 'اجرا', 'بزن'] },
    { id: 'action-save', key: 'paletteActionSave', action: 'save', words: ['save', 'ذخیره', 'نگه'] },
    { id: 'action-advanced', key: 'advanced', action: 'advanced', words: ['advanced', 'settings', 'پیشرفته', 'تنظیم'] },
    { id: 'action-examples', key: 'paletteActionExamples', action: 'examples', words: ['example', 'sample', 'نمونه', 'مثال'] },
  ];
  const actionCandidates = rawActions.map((entry, index) => {
    const haystack = [
      v5Text('en', entry.key),
      v5Text('fa', entry.key),
      ...entry.words,
    ]
      .join(' ')
      .toLowerCase();
    let score = 0;
    if (haystack.includes(text)) score += 5;
    for (const token of tokens) {
      if (haystack.includes(token)) score += 2;
    }
    return {
      score,
      order: 100 + index,
      suggestion: {
        id: entry.id,
        label: v5Text(lang, entry.key),
        kind: 'action' as const,
        action: entry.action,
      },
    };
  });

  scored.push(...blockCandidates, ...actionCandidates);
  return scored
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, 3)
    .map((entry) => entry.suggestion);
}

export interface SearchableBlock extends TrayItem {
  searchText: string;
}

export function searchAllBlocks(query: string, _lang?: V5Lang): TrayItem[] {
  const text = query.trim().toLowerCase();
  if (!text) return ALL_BLOCK_ITEMS;
  return ALL_BLOCK_ITEMS.filter((item) => {
    const kindInfo = BLOCK_KINDS.find((entry) => entry.kind === item.kind);
    const hay = [
      v5Text('en', item.label),
      v5Text('fa', item.label),
      v5Text('en', item.desc),
      v5Text('fa', item.desc),
      v5Text('en', item.category),
      v5Text('fa', item.category),
      ...(kindInfo?.synonyms.en ?? []),
      ...(kindInfo?.synonyms.fa ?? []),
      item.id,
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(text);
  });
}

export interface PlainError {
  title: string;
  why: string;
  fix: string;
}

export function plainErrorForCode(code: string, lang: V5Lang): PlainError {
  const help = ERROR_HELP[code];
  if (!help) {
    return {
      title: v5Text(lang, 'errorFallbackTitle'),
      why: v5Text(lang, 'errorFallbackWhy'),
      fix: v5Text(lang, 'errorFallbackFix'),
    };
  }
  return {
    title: help.title[lang] || help.title.en,
    why: help.why[lang] || help.why.en,
    fix: help.fix[lang] || help.fix.en,
  };
}

export function plainErrorForDiagnostic(diagnostic: Pick<Diagnostic, 'code'>, lang: V5Lang): PlainError {
  return plainErrorForCode(diagnostic.code, lang);
}

export function plainTimeoutError(lang: V5Lang): PlainError {
  return {
    title: v5Text(lang, 'timedOutTitle'),
    why: v5Text(lang, 'timedOutWhy'),
    fix: v5Text(lang, 'timedOutFix'),
  };
}

export function parseBlocks(projectBlocksJson: string | undefined): BlockNode[] {
  return parseBlockList(projectBlocksJson);
}

export interface V5FeatureItem {
  id: string;
  label: V5Key;
  group: 'language' | 'code' | 'share' | 'extras';
  kind: 'topic' | 'dialog' | 'action';
  target: string;
  needsProject?: boolean;
}

/** Every advanced feature has exactly one entry, grouped in plain words. */
export const V5_FEATURE_ITEMS: V5FeatureItem[] = [
  { id: 'identity', label: 'feat_identity', group: 'language', kind: 'topic', target: 'identity' },
  { id: 'designer', label: 'feat_designer', group: 'language', kind: 'topic', target: 'designer' },
  { id: 'palette', label: 'feat_palette', group: 'language', kind: 'topic', target: 'palette' },
  { id: 'grammar', label: 'feat_grammar', group: 'language', kind: 'topic', target: 'grammar' },
  { id: 'packs', label: 'feat_packs', group: 'language', kind: 'topic', target: 'packs' },
  { id: 'starters', label: 'feat_starters', group: 'language', kind: 'topic', target: 'starters' },
  { id: 'blocks', label: 'feat_blocks', group: 'code', kind: 'topic', target: 'blocks' },
  { id: 'parser', label: 'feat_parser', group: 'code', kind: 'topic', target: 'parser' },
  { id: 'playground', label: 'feat_playground', group: 'code', kind: 'topic', target: 'playground' },
  { id: 'sample', label: 'feat_sample', group: 'code', kind: 'topic', target: 'sample' },
  { id: 'expert', label: 'feat_expert', group: 'code', kind: 'topic', target: 'expert' },
  { id: 'native', label: 'feat_native', group: 'share', kind: 'topic', target: 'native' },
  { id: 'web', label: 'feat_web', group: 'share', kind: 'topic', target: 'web' },
  { id: 'vscode', label: 'feat_vscode', group: 'share', kind: 'topic', target: 'vscode' },
  { id: 'docs', label: 'feat_docs', group: 'share', kind: 'topic', target: 'docs' },
  { id: 'savecopy', label: 'feat_savecopy', group: 'share', kind: 'action', target: 'saveCopy' },
  { id: 'openfile', label: 'feat_openfile', group: 'share', kind: 'action', target: 'openFile' },
  { id: 'share', label: 'feat_share', group: 'share', kind: 'dialog', target: 'share' },
  { id: 'packages', label: 'feat_packages', group: 'extras', kind: 'topic', target: 'packages' },
  { id: 'gallery', label: 'feat_gallery', group: 'extras', kind: 'dialog', target: 'gallery' },
  { id: 'copilot', label: 'feat_copilot', group: 'extras', kind: 'dialog', target: 'copilot' },
  { id: 'learn', label: 'feat_learn', group: 'extras', kind: 'dialog', target: 'learn' },
  { id: 'settings', label: 'feat_settings', group: 'extras', kind: 'dialog', target: 'settings' },
  { id: 'shortcuts', label: 'feat_shortcuts', group: 'extras', kind: 'dialog', target: 'shortcuts' },
  { id: 'about', label: 'feat_about', group: 'extras', kind: 'dialog', target: 'about' },
];

export const V5_GROUPS = ['language', 'code', 'share', 'extras'] as const;

export interface PaletteItem {
  id: string;
  label: V5Key;
  keywords: string;
  action: string;
}

/** Ctrl+K command palette: every hidden feature and common action is findable. */
export const PALETTE_ITEMS: PaletteItem[] = [
  { id: 'new', label: 'paletteActionNew', keywords: 'new create language start new built', action: 'new' },
  { id: 'examples', label: 'paletteActionExamples', keywords: 'examples sample try start', action: 'examples' },
  { id: 'home', label: 'paletteActionHome', keywords: 'home back start', action: 'home' },
  { id: 'run', label: 'paletteActionRun', keywords: 'run play execute start', action: 'run' },
  { id: 'save', label: 'paletteActionSave', keywords: 'save store keep', action: 'save' },
  { id: 'undo', label: 'paletteActionUndo', keywords: 'undo back revert', action: 'undo' },
  { id: 'redo', label: 'paletteActionRedo', keywords: 'redo again', action: 'redo' },
  { id: 'focus', label: 'paletteActionFocus', keywords: 'focus quiet clean canvas', action: 'focus' },
  { id: 'advanced', label: 'paletteActionAdvanced', keywords: 'advanced more options power', action: 'advanced' },
  { id: 'lang-en', label: 'paletteActionLanguageEnglish', keywords: 'english en language', action: 'lang-en' },
  { id: 'lang-fa', label: 'paletteActionLanguagePersian', keywords: 'persian fa farsi فارسی زبان', action: 'lang-fa' },
  { id: 'theme-light', label: 'paletteActionThemeLight', keywords: 'light theme white day', action: 'theme-light' },
  { id: 'theme-dark', label: 'paletteActionThemeDark', keywords: 'dark theme night espresso', action: 'theme-dark' },
  { id: 'theme-system', label: 'themeSystem', keywords: 'system auto theme', action: 'theme-system' },
  { id: 'debugger', label: 'paletteActionDebugger', keywords: 'debug step trace slow watch inspector', action: 'debugger' },
  { id: 'settings-quick', label: 'settingsQuickTitle', keywords: 'settings quick language theme sound motion reduce', action: 'settings-quick' },
  { id: 'shortcuts', label: 'paletteActionShortcuts', keywords: 'keys shortcuts help', action: 'shortcuts' },
  { id: 'about', label: 'paletteActionAbout', keywords: 'about version info', action: 'about' },
  ...V5_FEATURE_ITEMS.map((feature) => ({
    id: `feature-${feature.id}`,
    label: feature.label,
    keywords: `${feature.id} ${feature.group} feature advanced`,
    action: feature.id,
  })),
];

export interface PaletteMatch extends PaletteItem {
  labelText: string;
}

export function searchPalette(query: string, lang: V5Lang, recent: string[] = []): PaletteMatch[] {
  const text = query.trim().toLowerCase();
  const recentIndex = new Map(recent.map((id, index) => [id, index]));
  const items = PALETTE_ITEMS.map((item) => {
    const labelText = v5Text(lang, item.label);
    const hay = `${labelText} ${v5Text(lang === 'en' ? 'fa' : 'en', item.label)} ${item.keywords} ${item.id}`.toLowerCase();
    let score = 0;
    if (!text) score = 1;
    else if (hay.includes(text)) score = 10;
    else if (text.split(/\s+/).every((token) => hay.includes(token))) score = 6;
    const recentRank = recentIndex.has(item.id) ? recent.length - (recentIndex.get(item.id) ?? 0) : 0;
    return { item, labelText, score, recentRank };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.recentRank - a.recentRank);
  return items.map(({ item, labelText }) => ({ ...item, labelText }));
}

/**
 * Stage 50 inventory (48 items) mapped to a v5 target. Used by the stage 55
 * reachability test so hiding never becomes deleting.
 */
export const V5_REACHABILITY: Record<number, { where: 'default' | 'topbar' | 'advanced' | 'palette'; target: string }> = {
  1: { where: 'default', target: 'home' },
  2: { where: 'advanced', target: 'starters' },
  3: { where: 'default', target: 'guide' },
  4: { where: 'advanced', target: 'savecopy' },
  5: { where: 'advanced', target: 'identity' },
  6: { where: 'advanced', target: 'identity' },
  7: { where: 'advanced', target: 'palette' },
  8: { where: 'advanced', target: 'designer' },
  9: { where: 'advanced', target: 'designer' },
  10: { where: 'advanced', target: 'designer' },
  11: { where: 'advanced', target: 'grammar' },
  12: { where: 'advanced', target: 'grammar' },
  13: { where: 'advanced', target: 'packs' },
  14: { where: 'advanced', target: 'packages' },
  15: { where: 'default', target: 'tray' },
  16: { where: 'advanced', target: 'blocks' },
  17: { where: 'default', target: 'tray' },
  18: { where: 'advanced', target: 'blocks' },
  19: { where: 'advanced', target: 'parser' },
  20: { where: 'advanced', target: 'parser' },
  21: { where: 'default', target: 'run' },
  22: { where: 'advanced', target: 'playground' },
  23: { where: 'default', target: 'run' },
  24: { where: 'default', target: 'sentence' },
  25: { where: 'default', target: 'result' },
  26: { where: 'default', target: 'sentence' },
  27: { where: 'advanced', target: 'expert' },
  28: { where: 'advanced', target: 'native' },
  29: { where: 'advanced', target: 'web' },
  30: { where: 'advanced', target: 'vscode' },
  31: { where: 'advanced', target: 'docs' },
  32: { where: 'advanced', target: 'savecopy' },
  33: { where: 'advanced', target: 'share' },
  34: { where: 'advanced', target: 'copilot' },
  35: { where: 'advanced', target: 'gallery' },
  36: { where: 'advanced', target: 'learn' },
  37: { where: 'default', target: 'examples' },
  38: { where: 'default', target: 'theme' },
  39: { where: 'advanced', target: 'settings' },
  40: { where: 'advanced', target: 'settings' },
  41: { where: 'palette', target: 'shortcuts' },
  42: { where: 'advanced', target: 'about' },
  43: { where: 'topbar', target: 'undo' },
  44: { where: 'topbar', target: 'save' },
  45: { where: 'default', target: 'replaceConfirm' },
  46: { where: 'topbar', target: 'language' },
  47: { where: 'default', target: 'guide' },
  48: { where: 'advanced', target: 'about' },
};

export function v5TextHasJargon(lang: V5Lang): Array<{ key: string; hits: string[] }> {
  const entries = Object.entries(V5_TEXT[lang]);
  const failures: Array<{ key: string; hits: string[] }> = [];
  for (const [key, value] of entries) {
    const hits = findV5Jargon(String(value));
    if (hits.length > 0) failures.push({ key, hits });
  }
  return failures;
}
