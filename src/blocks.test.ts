import { describe, expect, it } from 'vitest';
import {
  addBlock,
  createBlock,
  deleteBlocks,
  duplicateBlocks,
  findBlock,
  moveBlocks,
  moveInsidePrevious,
  moveOut,
  moveSibling,
  parseBlockHistory,
  parseBlockList,
  serializeBlocks,
  tidyBlocks,
  updateBlock,
  type BlockNode,
} from './blocks';
import { TEMPLATES } from './templates';
import { parseProgramLocal } from './parser';
import { runProgramLocal } from './interpreter';

const salam = TEMPLATES.find((item) => item.id === 'salam')!;
const core = TEMPLATES.find((item) => item.id === 'core')!;

function tree(): BlockNode[] {
  let blocks = addBlock([], 'let').blocks;
  blocks = addBlock(blocks, 'print').blocks;
  blocks = addBlock(blocks, 'if').blocks;
  const ifBlock = blocks[2]!;
  blocks = addBlock(blocks, 'print', ifBlock.id).blocks;
  return blocks;
}

describe('block studio pure model (stage 22)', () => {
  it('serializes indentation and brace styles into parseable, runnable code', () => {
    const blocks: BlockNode[] = [
      { id: 'a', kind: 'comment', comment: 'start here' },
      { id: 'b', kind: 'let', name: 'msg', value: '"Hi"' },
      { id: 'c', kind: 'print', value: 'msg' },
      {
        id: 'd',
        kind: 'if',
        condition: '1 < 2',
        children: [{ id: 'e', kind: 'print', value: '"yes"' }],
        elseChildren: [{ id: 'f', kind: 'print', value: '"no"' }],
      },
      {
        id: 'g',
        kind: 'while',
        condition: '1 > 2',
        children: [{ id: 'h', kind: 'print', value: '"never"' }],
      },
      {
        id: 'i',
        kind: 'function',
        name: 'greet',
        params: 'who',
        children: [{ id: 'j', kind: 'return', value: 'who' }],
      },
    ];
    const indentationSource = serializeBlocks(salam, blocks);
    expect(indentationSource).toContain('# start here');
    expect(indentationSource).toContain('بگذار msg = "Hi"');
    expect(indentationSource).toContain('چاپ(msg)');
    const parsedIndent = parseProgramLocal(salam, indentationSource);
    expect(parsedIndent.ok).toBe(true);
    const run = runProgramLocal(salam, indentationSource);
    expect(run.ok, JSON.stringify(run.diagnostics)).toBe(true);
    expect(run.output).toEqual(['Hi', 'yes']);

    const bracesSource = serializeBlocks(core, blocks);
    expect(bracesSource).toContain('if 1 < 2 {');
    expect(bracesSource).toContain('let msg: any = "Hi"');
    const parsedBraces = parseProgramLocal(core, bracesSource);
    expect(parsedBraces.ok, JSON.stringify(parsedBraces.diagnostics)).toBe(true);
  });

  it('parses workspace JSON safely and rejects malformed history', () => {
    const blocks = tree();
    const raw = JSON.stringify(blocks);
    expect(parseBlockList(raw)).toEqual(blocks);
    expect(parseBlockList('{bad')).toEqual([]);
    expect(parseBlockList(JSON.stringify([{ id: 'x', kind: 'nope' }]))).toEqual([]);

    const history = parseBlockHistory(JSON.stringify([blocks, [createBlock('print')]]));
    expect(history).toHaveLength(2);
    expect(parseBlockHistory(JSON.stringify([[{ id: 1 }]]))).toEqual([]);
    expect(parseBlockHistory('nope')).toEqual([]);
  });

  it('adds, updates, duplicates and deletes blocks including nested trees', () => {
    const blocks = tree();
    expect(blocks).toHaveLength(3);
    const ifBlock = blocks[2]!;
    expect(ifBlock.children).toHaveLength(1);

    const updated = updateBlock(blocks, ifBlock.id, { condition: '2 > 1' });
    expect(findBlock(updated, ifBlock.id)?.condition).toBe('2 > 1');
    expect(findBlock(blocks, ifBlock.id)?.condition).toBe('true');

    const duplicated = duplicateBlocks(blocks, [ifBlock.id]);
    expect(duplicated).toHaveLength(4);
    expect(duplicated[3]?.id).not.toBe(ifBlock.id);
    expect(duplicated[3]?.children?.[0]?.id).not.toBe(ifBlock.children?.[0]?.id);

    const deleted = deleteBlocks(blocks, [ifBlock.id]);
    expect(deleted).toHaveLength(2);
  });

  it('moves blocks safely and rejects invalid drops (self, descendant, non-container)', () => {
    const blocks = tree();
    const [letBlock, printBlock, ifBlock] = blocks as [BlockNode, BlockNode, BlockNode];
    const child = ifBlock.children![0]!;

    const movedBefore = moveBlocks(blocks, [printBlock.id], letBlock.id, 'before');
    expect(movedBefore.ok).toBe(true);
    expect(movedBefore.blocks[0]?.id).toBe(printBlock.id);

    const movedInside = moveBlocks(blocks, [printBlock.id], ifBlock.id, 'inside');
    expect(movedInside.ok).toBe(true);
    expect(findBlock(movedInside.blocks, ifBlock.id)?.children?.map((b) => b.id)).toContain(
      printBlock.id,
    );

    expect(moveBlocks(blocks, [ifBlock.id], ifBlock.id, 'before').ok).toBe(false);
    expect(moveBlocks(blocks, [ifBlock.id], child.id, 'inside').ok).toBe(false);
    expect(moveBlocks(blocks, [printBlock.id], letBlock.id, 'inside').ok).toBe(false);

    const multi = moveBlocks(blocks, [letBlock.id, printBlock.id], ifBlock.id, 'inside');
    expect(multi.ok).toBe(true);
    expect(findBlock(multi.blocks, ifBlock.id)?.children?.length).toBe(3);

    expect(moveBlocks(blocks, [printBlock.id], null, 'root-end').blocks.at(-1)?.id).toBe(
      printBlock.id,
    );
  });

  it('supports keyboard moves, tidy-up sorting and redo history data', () => {
    const source: BlockNode[] = [
      { id: 'print1', kind: 'print', value: '1' },
      { id: 'let1', kind: 'let', name: 'x', value: '1', children: [] },
      { id: 'while1', kind: 'while', condition: 'false', children: [] },
      { id: 'if1', kind: 'if', condition: 'true', children: [] },
    ];
    expect(tidyBlocks(source).map((b) => b.kind)).toEqual([
      'let',
      'print',
      'if',
      'while',
    ]);
    expect(moveSibling(source, 'print1', 1)[1]?.id).toBe('print1');
    expect(moveSibling(source, 'print1', -1)).toBe(source);

    const containerTree: BlockNode[] = [
      { id: 'if0', kind: 'if', condition: 'true', children: [] },
      { id: 'p0', kind: 'print', value: '1' },
    ];
    const inside = moveInsidePrevious(containerTree, 'p0');
    expect(inside.ok).toBe(true);
    expect(findBlock(inside.blocks, 'if0')?.children?.[0]?.id).toBe('p0');
    const out = moveOut(inside.blocks, 'p0');
    expect(out.ok).toBe(true);
    expect(out.blocks[1]?.id).toBe('p0');
  });
});
