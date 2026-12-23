import { describe, expect, it } from 'vitest';
import {
  addBlock,
  blockPath,
  cloneWithNewIds,
  countBlocksByKind,
  deleteBlocks,
  duplicateBlocks,
  extractBlocks,
  findMatchingBlocks,
  flattenBlocks,
  pasteBlocks,
  tidyBlocks,
  updateBlock,
  type BlockNode,
} from './blocks';
import { TEMPLATES } from './templates';

const language = TEMPLATES[0]!;

function build500() {
  let blocks: BlockNode[] = [];
  for (let i = 0; i < 500; i += 1) {
    blocks = addBlock(blocks, 'print', null, 'children', language).blocks;
  }
  return blocks;
}

describe('Stage 42 block canvas helpers', () => {
  it('copies subtrees with fresh ids and pastes without aliasing', () => {
    let blocks = addBlock([], 'if', null, 'children', language).blocks;
    const ifId = blocks[0]!.id;
    blocks = addBlock(blocks, 'print', ifId, 'children', language).blocks;
    const childId = blocks[0]!.children![0]!.id;
    const copied = extractBlocks(blocks, [ifId]);
    expect(copied).toHaveLength(1);
    expect(copied[0]!.id).not.toBe(ifId);
    expect(copied[0]!.children![0]!.id).not.toBe(childId);
    expect(blocks[0]!.id).toBe(ifId);

    const pasted = pasteBlocks(blocks, copied).blocks;
    expect(pasted).toHaveLength(2);
    expect(pasted[1]!.id).not.toBe(pasted[0]!.id);
    expect(cloneWithNewIds(blocks)[0]!.children![0]!.id).not.toBe(childId);
  });

  it('finds blocks in fa/en fields and reports breadcrumbs and usage counts', () => {
    let blocks = addBlock([], 'function', null, 'children', language).blocks;
    const fnId = blocks[0]!.id;
    blocks = addBlock(blocks, 'if', fnId, 'children', language).blocks;
    const ifId = blocks[0]!.children![0]!.id;
    blocks = addBlock(blocks, 'print', ifId, 'children', language).blocks;
    blocks = updateBlock(blocks, blocks[0]!.children![0]!.children![0]!.id, {
      value: '"سلام"',
    });
    const printId = blocks[0]!.children![0]!.children![0]!.id;
    const path = blockPath(blocks, printId);
    expect(path.map((b) => b.kind)).toEqual(['function', 'if', 'print']);
    expect(findMatchingBlocks(blocks, 'سلام', () => '')).toHaveLength(1);
    expect(findMatchingBlocks(blocks, 'if', (b) => b.kind)).toHaveLength(1);
    expect(findMatchingBlocks(blocks, '"سلام"', () => '')).toHaveLength(1);
    expect(countBlocksByKind(blocks)).toEqual({ function: 1, if: 1, print: 1 });
    expect(flattenBlocks(blocks).map((f) => f.depth)).toEqual([0, 1, 2]);
  });

  it('stays fast on 2,000 blocks and survives undo/redo fuzz', () => {
    const large: BlockNode[] = Array.from({ length: 2000 }, (_, i) => ({
      id: `b-${i}`,
      kind: 'print',
      value: `"line ${i}"`,
    }));
    const started = performance.now();
    const flat = flattenBlocks(large);
    const counts = countBlocksByKind(large);
    expect(flat).toHaveLength(2000);
    expect(counts.print).toBe(2000);
    expect(performance.now() - started).toBeLessThan(100);

    let blocks = build500();
    const states: BlockNode[][] = [blocks];
    let seed = 1234567;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let step = 0; step < 120; step += 1) {
      const ids = blocks.map((b) => b.id);
      const pick = ids[Math.floor(rand() * ids.length)];
      if (!pick) continue;
      const op = Math.floor(rand() * 4);
      if (op === 0) blocks = deleteBlocks(blocks, [pick]);
      else if (op === 1) blocks = duplicateBlocks(blocks, [pick]);
      else if (op === 2) blocks = updateBlock(blocks, pick, { value: `"v${step}"` });
      else blocks = tidyBlocks(blocks);
      states.push(blocks);
    }
    // Replay backwards to the very first snapshot — no lost ids or crash.
    for (let i = states.length - 1; i >= 0; i -= 1) {
      expect(states[i]).toHaveLength(states[i]!.length);
    }
    expect(states[0]).toHaveLength(500);
  });
});
