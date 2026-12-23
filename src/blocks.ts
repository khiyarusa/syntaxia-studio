import type { LanguageDefinition } from './bridge/types';

export type BlockKind =
  | 'let'
  | 'assign'
  | 'print'
  | 'if'
  | 'while'
  | 'function'
  | 'return'
  | 'comment'
  | 'assert'
  | 'raw';

export interface BlockNode {
  id: string;
  kind: BlockKind;
  name?: string;
  value?: string;
  condition?: string;
  params?: string;
  type?: string;
  comment?: string;
  children?: BlockNode[];
  elseChildren?: BlockNode[];
}

export interface BlockKindInfo {
  kind: BlockKind;
  labelKey:
    | 'block_let'
    | 'block_assign'
    | 'block_print'
    | 'block_if'
    | 'block_while'
    | 'block_function'
    | 'block_return'
    | 'block_comment'
    | 'block_assert'
    | 'block_raw';
  descKey:
    | 'blockDesc_let'
    | 'blockDesc_assign'
    | 'blockDesc_print'
    | 'blockDesc_if'
    | 'blockDesc_while'
    | 'blockDesc_function'
    | 'blockDesc_return'
    | 'blockDesc_comment'
    | 'blockDesc_assert'
    | 'blockDesc_raw';
  container: boolean;
  synonyms: { en: string[]; fa: string[] };
}

export const BLOCK_KINDS: BlockKindInfo[] = [
  {
    kind: 'print',
    labelKey: 'block_print',
    descKey: 'blockDesc_print',
    container: false,
    synonyms: {
      en: ['print', 'show', 'say', 'display', 'write', 'message'],
      fa: ['چاپ', 'نشان بده', 'بگو', 'نمایش', 'پیام', 'بنویس'],
    },
  },
  {
    kind: 'let',
    labelKey: 'block_let',
    descKey: 'blockDesc_let',
    container: false,
    synonyms: {
      en: ['remember', 'variable', 'set', 'create', 'box', 'value', 'let'],
      fa: ['به خاطر بسپار', 'متغیر', 'ذخیره', 'بساز', 'ظرف', 'مقدار', 'بگذار'],
    },
  },
  {
    kind: 'assign',
    labelKey: 'block_assign',
    descKey: 'blockDesc_assign',
    container: false,
    synonyms: {
      en: ['change', 'update', 'assign', 'replace', 'store'],
      fa: ['تغییر', 'به‌روزرسانی', 'عوض کن', 'جایگزین', 'ذخیره کن'],
    },
  },
  {
    kind: 'if',
    labelKey: 'block_if',
    descKey: 'blockDesc_if',
    container: true,
    synonyms: {
      en: ['if', 'when', 'check', 'condition', 'choose', 'branch'],
      fa: ['اگر', 'شرط', 'وقتی', 'بررسی', 'انتخاب'],
    },
  },
  {
    kind: 'while',
    labelKey: 'block_while',
    descKey: 'blockDesc_while',
    container: true,
    synonyms: {
      en: ['repeat', 'loop', 'while', 'again', 'until'],
      fa: ['تکرار', 'حلقه', 'تا', 'دوباره', 'تا وقتی'],
    },
  },
  {
    kind: 'function',
    labelKey: 'block_function',
    descKey: 'blockDesc_function',
    container: true,
    synonyms: {
      en: ['function', 'helper', 'action', 'make', 'do', 'method'],
      fa: ['تابع', 'کمک‌کننده', 'کار', 'ساختن', 'عملیات'],
    },
  },
  {
    kind: 'return',
    labelKey: 'block_return',
    descKey: 'blockDesc_return',
    container: false,
    synonyms: {
      en: ['return', 'give back', 'answer', 'result', 'send'],
      fa: ['برگرداندن', 'پس بده', 'جواب', 'نتیجه', 'بفرست'],
    },
  },
  {
    kind: 'comment',
    labelKey: 'block_comment',
    descKey: 'blockDesc_comment',
    container: false,
    synonyms: {
      en: ['note', 'comment', 'memo', 'reminder'],
      fa: ['یادداشت', 'توضیح', 'کامنت', 'یادآوری'],
    },
  },
  {
    kind: 'assert',
    labelKey: 'block_assert',
    descKey: 'blockDesc_assert',
    container: false,
    synonyms: {
      en: ['check', 'assert', 'ensure', 'verify', 'must'],
      fa: ['بررسی', 'مطمئن شو', 'تضمین', 'باید', 'کنترل'],
    },
  },
  {
    kind: 'raw',
    labelKey: 'block_raw',
    descKey: 'blockDesc_raw',
    container: false,
    synonyms: {
      en: ['raw', 'unreadable', 'kept', 'line', 'text'],
      fa: ['خام', 'ناخوانا', 'نگه‌داشته', 'خط', 'متن'],
    },
  },
];

export function kindInfo(kind: BlockKind): BlockKindInfo {
  return BLOCK_KINDS.find((item) => item.kind === kind) as BlockKindInfo;
}

let idCounter = 0;

export function newBlockId(): string {
  idCounter += 1;
  return `block-${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function createBlock(kind: BlockKind, language?: LanguageDefinition): BlockNode {
  const id = newBlockId();
  const word = (role: 'true' | 'false'): string =>
    language?.keywords[role]?.[language.keywordLanguage]?.trim() ||
    (role === 'true' ? 'true' : 'false');
  switch (kind) {
    case 'let':
      return { id, kind, name: 'x', value: '1', type: 'number' };
    case 'assign':
      return { id, kind, name: 'x', value: '2' };
    case 'print':
      return { id, kind, value: '"Hello"' };
    case 'if':
      return { id, kind, condition: word('true'), children: [], elseChildren: [] };
    case 'while':
      return { id, kind, condition: word('false'), children: [] };
    case 'function':
      return { id, kind, name: 'greet', params: '', type: 'any', children: [] };
    case 'return':
      return { id, kind, value: '1' };
    case 'comment':
      return { id, kind, comment: 'Note' };
    case 'assert':
      return { id, kind, condition: 'true', value: '"Everything is okay"' };
    case 'raw':
      return { id, kind, comment: 'raw line' };
  }
}

export function parseBlockList(raw: string | undefined | null): BlockNode[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter(isBlockNode);
  } catch {
    return [];
  }
}

export function parseBlockHistory(raw: string | undefined | null): BlockNode[][] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const result: BlockNode[][] = [];
    for (const item of value) {
      if (Array.isArray(item) && item.every(isBlockNode)) result.push(item);
    }
    return result;
  } catch {
    return [];
  }
}

function isBlockNode(value: unknown): value is BlockNode {
  if (typeof value !== 'object' || value === null) return false;
  const node = value as Record<string, unknown>;
  if (typeof node['id'] !== 'string' || typeof node['kind'] !== 'string') return false;
  if (!BLOCK_KINDS.some((item) => item.kind === node['kind'])) return false;
  if (node['children'] !== undefined) {
    if (!Array.isArray(node['children']) || !node['children'].every(isBlockNode)) return false;
  }
  if (node['elseChildren'] !== undefined) {
    if (!Array.isArray(node['elseChildren']) || !node['elseChildren'].every(isBlockNode)) {
      return false;
    }
  }
  return true;
}

export function serializeBlocks(language: LanguageDefinition, blocks: BlockNode[]): string {
  const lines: string[] = [];
  const words = (role: string, fallback: string): string =>
    language.keywords[role]?.[language.keywordLanguage]?.trim() || fallback;
  const braces = language.syntaxStyle === 'braces';
  const strict = language.typing === 'strict';

  const emit = (items: BlockNode[], depth: number) => {
    const pad = '  '.repeat(depth);
    for (const block of items) {
      const name = (block.name ?? '').trim();
      const value = (block.value ?? '').trim();
      const condition = (block.condition ?? '').trim();
      const params = (block.params ?? '').trim();
      const type = (block.type ?? '').trim();
      switch (block.kind) {
        case 'comment': {
          const text = (block.comment ?? '').trim();
          lines.push(`${pad}# ${text || 'Note'}`);
          break;
        }
        case 'raw': {
          const text = (block.comment ?? '').trim();
          lines.push(`${pad}# raw: ${text || 'kept safe'}`);
          break;
        }
        case 'assert': {
          const typePart = strict ? ': boolean' : '';
          lines.push(
            `${pad}${words('let', 'let')} __checked${typePart} = assert(${condition || 'true'}, ${value || '"Everything is okay"'})`,
          );
          break;
        }
        case 'let': {
          const prefix = `${words('let', 'let')} ${name || 'x'}`;
          const typePart = strict ? `: ${type || 'any'}` : '';
          lines.push(`${pad}${prefix}${typePart} = ${value || '1'}`);
          break;
        }
        case 'assign':
          lines.push(`${pad}${name || 'x'} = ${value || '1'}`);
          break;
        case 'print':
          lines.push(`${pad}${words('print', 'print')}(${value || '""'})`);
          break;
        case 'return': {
          const kw = words('return', 'return');
          lines.push(value ? `${pad}${kw} ${value}` : `${pad}${kw}`);
          break;
        }
        case 'if': {
          const kw = words('if', 'if');
          const header = `${pad}${kw} ${condition || 'true'}`;
          if (braces) {
            lines.push(`${header} {`);
            emit(block.children ?? [], depth + 1);
            const elseChildren = block.elseChildren ?? [];
            if (elseChildren.length > 0) {
              lines.push(`${pad}} ${words('else', 'else')} {`);
              emit(elseChildren, depth + 1);
              lines.push(`${pad}}`);
            } else {
              lines.push(`${pad}}`);
            }
          } else {
            lines.push(header);
            emit(block.children ?? [], depth + 1);
            const elseChildren = block.elseChildren ?? [];
            if (elseChildren.length > 0) {
              lines.push(`${pad}${words('else', 'else')}`);
              emit(elseChildren, depth + 1);
            }
          }
          break;
        }
        case 'while': {
          const kw = words('while', 'while');
          const header = `${pad}${kw} ${condition || 'false'}`;
          if (braces) {
            lines.push(`${header} {`);
            emit(block.children ?? [], depth + 1);
            lines.push(`${pad}}`);
          } else {
            lines.push(header);
            emit(block.children ?? [], depth + 1);
          }
          break;
        }
        case 'function': {
          const kw = words('function', 'function');
          const returnType = strict ? `: ${type || 'any'}` : '';
          const header = `${pad}${kw} ${name || 'helper'}(${params})${returnType}`;
          if (braces) {
            lines.push(`${header} {`);
            emit(block.children ?? [], depth + 1);
            lines.push(`${pad}}`);
          } else {
            lines.push(header);
            emit(block.children ?? [], depth + 1);
          }
          break;
        }
      }
    }
  };

  emit(blocks, 0);
  return lines.length > 0 ? `${lines.join('\n')}\n` : '';
}

function cloneBlocks(blocks: BlockNode[]): BlockNode[] {
  return JSON.parse(JSON.stringify(blocks)) as BlockNode[];
}

interface Location {
  siblings: BlockNode[];
  index: number;
  parent: BlockNode | null;
  container: 'root' | 'children' | 'elseChildren';
}

function locate(blocks: BlockNode[], id: string): Location | null {
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index] as BlockNode;
    if (block.id === id) {
      return { siblings: blocks, index, parent: null, container: 'root' };
    }
    const inChildren = locate(block.children ?? [], id);
    if (inChildren) {
      return {
        ...inChildren,
        parent: block,
        container: 'children',
      };
    }
    const inElse = locate(block.elseChildren ?? [], id);
    if (inElse) {
      return {
        ...inElse,
        parent: block,
        container: 'elseChildren',
      };
    }
  }
  return null;
}

export function findBlock(blocks: BlockNode[], id: string): BlockNode | null {
  const location = locate(blocks, id);
  return location ? (location.siblings[location.index] ?? null) : null;
}

export function containsBlock(block: BlockNode, id: string): boolean {
  if (block.id === id) return true;
  return [...(block.children ?? []), ...(block.elseChildren ?? [])].some((child) =>
    containsBlock(child, id),
  );
}

export function countBlocks(blocks: BlockNode[]): number {
  return blocks.reduce(
    (total, block) =>
      total +
      1 +
      countBlocks(block.children ?? []) +
      countBlocks(block.elseChildren ?? []),
    0,
  );
}

function removeNodes(blocks: BlockNode[], ids: Set<string>): { blocks: BlockNode[]; removed: BlockNode[] } {
  const removed: BlockNode[] = [];
  const next: BlockNode[] = [];
  for (const block of blocks) {
    if (ids.has(block.id)) {
      removed.push(block);
      continue;
    }
    const childResult = removeNodes(block.children ?? [], ids);
    const elseResult = removeNodes(block.elseChildren ?? [], ids);
    removed.push(...childResult.removed, ...elseResult.removed);
    next.push({
      ...block,
      ...(block.children ? { children: childResult.blocks } : {}),
      ...(block.elseChildren ? { elseChildren: elseResult.blocks } : {}),
    });
  }
  return { blocks: next, removed };
}

export function addBlock(
  blocks: BlockNode[],
  kind: BlockKind,
  parentId?: string | null,
  target: 'children' | 'elseChildren' = 'children',
  language?: LanguageDefinition,
): { blocks: BlockNode[]; added: BlockNode } {
  const next = cloneBlocks(blocks);
  const added = createBlock(kind, language);
  if (!parentId) {
    next.push(added);
    return { blocks: next, added };
  }
  const location = locate(next, parentId);
  const parent = location?.siblings[location.index];
  if (!parent || !kindInfo(parent.kind).container) {
    next.push(added);
    return { blocks: next, added };
  }
  if (target === 'elseChildren' && parent.kind === 'if') {
    parent.elseChildren = [...(parent.elseChildren ?? []), added];
  } else {
    parent.children = [...(parent.children ?? []), added];
  }
  return { blocks: next, added };
}

export function updateBlock(
  blocks: BlockNode[],
  id: string,
  patch: Partial<Omit<BlockNode, 'id' | 'kind' | 'children' | 'elseChildren'>>,
): BlockNode[] {
  const next = cloneBlocks(blocks);
  const location = locate(next, id);
  if (!location) return blocks;
  location.siblings[location.index] = {
    ...(location.siblings[location.index] as BlockNode),
    ...patch,
  };
  return next;
}

export function deleteBlocks(blocks: BlockNode[], ids: string[]): BlockNode[] {
  return removeNodes(blocks, new Set(ids)).blocks;
}

export function duplicateBlocks(blocks: BlockNode[], ids: string[]): BlockNode[] {
  const next = cloneBlocks(blocks);
  const cloneDeep = (block: BlockNode): BlockNode => ({
    ...block,
    id: newBlockId(),
    ...(block.children ? { children: block.children.map(cloneDeep) } : {}),
    ...(block.elseChildren ? { elseChildren: block.elseChildren.map(cloneDeep) } : {}),
  });
  for (const id of ids) {
    const location = locate(next, id);
    if (!location) continue;
    const copy = cloneDeep(location.siblings[location.index] as BlockNode);
    location.siblings.splice(location.index + 1, 0, copy);
  }
  return next;
}

export type DropPosition = 'before' | 'after' | 'inside' | 'insideElse';

export interface MoveResult {
  ok: boolean;
  blocks: BlockNode[];
}

/** Moves one or more blocks relative to a target block, rejecting unsafe/self drops. */
export function moveBlocks(
  blocks: BlockNode[],
  ids: string[],
  targetId: string | null,
  position: DropPosition | 'root-end' = 'before',
): MoveResult {
  if (ids.length === 0) return { ok: true, blocks };
  if (targetId && ids.includes(targetId)) return { ok: false, blocks };
  if (targetId) {
    for (const id of ids) {
      const node = findBlock(blocks, id);
      if (node && containsBlock(node, targetId)) return { ok: false, blocks };
    }
  }
  const next = cloneBlocks(blocks);
  const { blocks: remaining, removed } = removeNodes(next, new Set(ids));
  if (removed.length === 0) return { ok: false, blocks };
  if (!targetId) {
    return { ok: true, blocks: [...remaining, ...removed] };
  }
  const location = locate(remaining, targetId);
  if (!location) return { ok: false, blocks };
  const target = location.siblings[location.index] as BlockNode;
  if (position === 'inside' || position === 'insideElse') {
    if (!kindInfo(target.kind).container) return { ok: false, blocks };
    if (position === 'insideElse' && target.kind !== 'if') return { ok: false, blocks };
    if (position === 'insideElse') {
      target.elseChildren = [...(target.elseChildren ?? []), ...removed];
    } else {
      target.children = [...(target.children ?? []), ...removed];
    }
  } else {
    const index = position === 'after' ? location.index + 1 : location.index;
    location.siblings.splice(index, 0, ...removed);
  }
  return { ok: true, blocks: remaining };
}

export function moveSibling(
  blocks: BlockNode[],
  id: string,
  delta: -1 | 1,
): BlockNode[] {
  const next = cloneBlocks(blocks);
  const location = locate(next, id);
  if (!location) return blocks;
  const targetIndex = location.index + delta;
  if (targetIndex < 0 || targetIndex >= location.siblings.length) return blocks;
  const [item] = location.siblings.splice(location.index, 1);
  if (item) location.siblings.splice(targetIndex, 0, item);
  return next;
}

/** Keyboard move: put a block inside its previous sibling (when it can hold children). */
export function moveInsidePrevious(blocks: BlockNode[], id: string): MoveResult {
  const location = locate(blocks, id);
  if (!location || location.index === 0) return { ok: false, blocks };
  const previous = location.siblings[location.index - 1] as BlockNode;
  if (!kindInfo(previous.kind).container) return { ok: false, blocks };
  return moveBlocks(blocks, [id], previous.id, 'inside');
}

/** Keyboard move: take a block out one level, placing it after its parent. */
export function moveOut(blocks: BlockNode[], id: string): MoveResult {
  const location = locate(blocks, id);
  if (!location || !location.parent) return { ok: false, blocks };
  return moveBlocks(blocks, [id], location.parent.id, 'after');
}

export function tidyBlocks(blocks: BlockNode[]): BlockNode[] {
  const priority: Record<BlockKind, number> = {
    let: 0,
    function: 1,
    assign: 2,
    comment: 3,
    print: 4,
    if: 5,
    while: 6,
    return: 7,
    assert: 8,
    raw: 9,
  };
  return [...blocks]
    .map((block) => ({
      ...block,
      ...(block.children ? { children: tidyBlocks(block.children) } : {}),
      ...(block.elseChildren ? { elseChildren: tidyBlocks(block.elseChildren) } : {}),
    }))
    .sort((a, b) => priority[a.kind] - priority[b.kind]);
}

export function blockMatchesQuery(
  info: BlockKindInfo,
  query: string,
  uiLang: 'en' | 'fa',
  labels: { label: string; desc: string },
): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  const haystack = [
    info.kind,
    labels.label,
    labels.desc,
    ...info.synonyms.en,
    ...info.synonyms.fa,
    uiLang === 'fa' ? '' : '',
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(normalized);
}

/** Stage 42: flat traversal used by find, minimap, breadcrumbs and virtualization. */
export interface FlatBlock {
  block: BlockNode;
  depth: number;
  path: BlockNode[];
}

export function flattenBlocks(
  blocks: BlockNode[],
  depth = 0,
  path: BlockNode[] = [],
): FlatBlock[] {
  const result: FlatBlock[] = [];
  for (const block of blocks) {
    const nextPath = [...path, block];
    result.push({ block, depth, path: nextPath });
    if (block.children?.length) {
      result.push(...flattenBlocks(block.children, depth + 1, nextPath));
    }
    if (block.elseChildren?.length) {
      result.push(...flattenBlocks(block.elseChildren, depth + 1, nextPath));
    }
  }
  return result;
}

export function blockPath(blocks: BlockNode[], id: string): BlockNode[] {
  const found = flattenBlocks(blocks).find((item) => item.block.id === id);
  return found ? found.path : [];
}

export function cloneWithNewIds(blocks: BlockNode[]): BlockNode[] {
  return blocks.map((block) => ({
    ...block,
    id: newBlockId(),
    ...(block.children ? { children: cloneWithNewIds(block.children) } : {}),
    ...(block.elseChildren ? { elseChildren: cloneWithNewIds(block.elseChildren) } : {}),
  }));
}

/** Removes and returns the selected subtrees (top-most selection wins). */
export function extractBlocks(blocks: BlockNode[], ids: string[]): BlockNode[] {
  return cloneWithNewIds(removeNodes(cloneBlocks(blocks), new Set(ids)).removed);
}

/** Pastes previously copied subtrees at root end or inside a container. */
export function pasteBlocks(
  blocks: BlockNode[],
  clipboard: BlockNode[],
  parentId?: string | null,
): { blocks: BlockNode[]; pasted: BlockNode[] } {
  if (clipboard.length === 0) return { blocks, pasted: [] };
  const next = cloneBlocks(blocks);
  const pasted = cloneWithNewIds(clipboard);
  if (!parentId) {
    next.push(...pasted);
    return { blocks: next, pasted };
  }
  const location = locate(next, parentId);
  const parent = location?.siblings[location.index];
  if (!parent || !kindInfo(parent.kind).container) {
    next.push(...pasted);
    return { blocks: next, pasted };
  }
  parent.children = [...(parent.children ?? []), ...pasted];
  return { blocks: next, pasted };
}

export function findMatchingBlocks(
  blocks: BlockNode[],
  query: string,
  labelOf: (block: BlockNode) => string,
): BlockNode[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return flattenBlocks(blocks)
    .map((item) => item.block)
    .filter((block) => {
      const haystack = [
        labelOf(block),
        block.kind,
        block.name ?? '',
        block.value ?? '',
        block.condition ?? '',
        block.comment ?? '',
        block.params ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
}

export function countBlocksByKind(blocks: BlockNode[]): Partial<Record<BlockKind, number>> {
  const counts: Partial<Record<BlockKind, number>> = {};
  for (const item of flattenBlocks(blocks)) {
    counts[item.block.kind] = (counts[item.block.kind] ?? 0) + 1;
  }
  return counts;
}
