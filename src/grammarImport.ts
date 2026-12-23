import { createBlock, type BlockKind, type BlockNode } from './blocks';
import type { LocalizedText } from './bridge/types';

export interface GrammarImportResult {
  blocks: BlockNode[];
  lines: string[];
  mappedCount: number;
  rawCount: number;
  warnings: LocalizedText[];
}

const ROLES: BlockKind[] = [
  'let',
  'assign',
  'print',
  'if',
  'while',
  'function',
  'return',
  'comment',
  'assert',
];

function looksLikeRule(line: string): { name: string; rhs: string } | null {
  const match = line.match(/^([A-Za-z_][\w-]*)\s*(?:=|::=)\s*(.+?)\s*;?\s*$/);
  if (!match) return null;
  return { name: match[1]!.toLowerCase(), rhs: match[2]!.replace(/;\s*$/, '') };
}

/**
 * Stage 46: import BNF-like rule text into blocks without silent loss.
 * Every input line is preserved in the resulting block's comment; readable
 * rules map to regular blocks, anything else becomes a marked `raw` block.
 */
export function parseGrammarImport(text: string): GrammarImportResult {
  const rawLines = text.split(/\r?\n/);
  const blocks: BlockNode[] = [];
  const lines: string[] = [];
  let mappedCount = 0;
  let rawCount = 0;
  const warnings: LocalizedText[] = [];

  for (const original of rawLines) {
    const line = original.trim();
    if (!line) continue;
    lines.push(original);
    const rule = looksLikeRule(line);
    if (rule && ROLES.includes(rule.name as BlockKind) && rule.name !== 'comment') {
      const kind = rule.name as BlockKind;
      const block = createBlock(kind);
      block.comment = original;
      if (kind === 'let' || kind === 'function') {
        block.name = rule.name;
        if (kind === 'let') block.value = rule.rhs;
      } else if (kind === 'assign') {
        block.name = 'x';
        block.value = rule.rhs;
      } else if (kind === 'print' || kind === 'return') {
        block.value = rule.rhs;
      } else if (kind === 'if' || kind === 'while' || kind === 'assert') {
        block.condition = rule.rhs;
        if (kind === 'assert') block.value = '"kept rule"';
      }
      blocks.push(block);
      mappedCount += 1;
      continue;
    }
    if (line.startsWith('#') || line.startsWith('//')) {
      const block = createBlock('comment');
      block.comment = original;
      blocks.push(block);
      mappedCount += 1;
      continue;
    }
    const raw = createBlock('raw');
    raw.comment = original;
    blocks.push(raw);
    rawCount += 1;
  }

  if (rawCount > 0) {
    warnings.push({
      en: `${rawCount} line(s) were kept as clearly marked raw blocks so nothing is lost.`,
      fa: `${rawCount} خط به‌صورت بلاک خام با نشان روشن نگه داشته شد تا چیزی از دست نرود.`,
    });
  }
  return { blocks, lines, mappedCount, rawCount, warnings };
}

/** Round-trip helper: recover the original imported lines from blocks. */
export function grammarImportLines(blocks: BlockNode[]): string[] {
  return blocks
    .map((block) => block.comment ?? '')
    .filter((line) => line.trim().length > 0);
}
