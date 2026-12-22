import { describe, expect, it } from 'vitest';
import { TEMPLATES, cloneTemplate } from './templates';
import { runProgramLocal } from './interpreter';
import { checkTypesLocal } from './typeChecker';
import { PACKS } from './packs';
import { STDLIB_DOCS } from './stdlibDocs';
import { addBlock, serializeBlocks, parseBlockList } from './blocks';
import { parseProgramLocal } from './parser';

const pixelBase = cloneTemplate(TEMPLATES.find((t) => t.id === 'webby')!);
pixelBase.typing = 'dynamic';
const pixel = pixelBase;
const core = TEMPLATES.find((t) => t.id === 'core')!;

describe('stage 26 completeness — lists/maps, randomness, error handling and docs', () => {
  it('runs lists and map helpers deterministically in the browser interpreter', () => {
    const source = [
      'print(push([1, 2], 3))',
      'print(reverse([1, 2, 3]))',
      'print(sort([3, 1, 2]))',
      'print(sort(["pear", "apple"]))',
      'print(slice([1, 2, 3, 4], 1, 3))',
      'print(indexOf(["a", "b"], "b"))',
      'print(indexOf(["a", "b"], "z"))',
      'let m = {"b": 2, "a": 1}',
      'print(keys(m))',
      'print(values(m))',
      'print(hasKey(m, "a"))',
      'print(get(m, "missing", 0))',
      'print(get(m, "b", 0))',
    ].join('\n');
    const result = runProgramLocal(pixel, source);
    expect(result.ok, JSON.stringify(result.diagnostics)).toBe(true);
    expect(result.output).toEqual([
      '[1, 2, 3]',
      '[3, 2, 1]',
      '[1, 2, 3]',
      '["apple", "pear"]',
      '[2, 3]',
      '1',
      '-1',
      '["a", "b"]',
      '[1, 2]',
      'true',
      '0',
      '2',
    ]);
    // Original list is not mutated by push/sort.
    const immutable = runProgramLocal(pixel, 'let a = [2, 1]\nprint(push(a, 3))\nprint(a)\n');
    expect(immutable.output).toEqual(['[2, 1, 3]', '[2, 1]']);
  });

  it('offers seeded randomness and friendly E6022 validation', () => {
    const ok = runProgramLocal(
      pixel,
      'print(random(7))\nprint(randomInt(7, 1, 6))\nprint(random(0))\nprint(randomInt(42, -2, 2))\n',
    );
    expect(ok.ok).toBe(true);
    expect(ok.output).toEqual(['0.00044065131805837154', '4', '0.25266689783893526', '0']);
    expect(runProgramLocal(pixel, 'print(random(7))').output).toEqual(
      runProgramLocal(pixel, 'print(random(7))').output,
    );
    const badSeed = runProgramLocal(pixel, 'print(random(-1))');
    expect(badSeed.ok).toBe(false);
    expect(badSeed.diagnostics[0]?.code).toBe('E6022');
    const badRange = runProgramLocal(pixel, 'print(randomInt(1, 5, 2))');
    expect(badRange.ok).toBe(false);
    expect(badRange.diagnostics[0]?.code).toBe('E6022');
    const badSort = runProgramLocal(pixel, 'print(sort([1, "a"]))');
    expect(badSort.ok).toBe(false);
    expect(badSort.diagnostics[0]?.code).toBe('E6002');
    const badSlice = runProgramLocal(pixel, 'print(slice([1], 2, 1))');
    expect(badSlice.ok).toBe(false);
    expect(badSlice.diagnostics[0]?.code).toBe('E6022');
  });

  it('stops with friendly E6026 on failed assert or error, and passes when true', () => {
    const passed = runProgramLocal(pixel, 'let ok = assert(2 > 1, "math works")\nprint(ok)\n');
    expect(passed.ok).toBe(true);
    expect(passed.output).toEqual(['true']);
    const failed = runProgramLocal(pixel, 'let ok = assert(1 > 2, "one is not bigger")\nprint(ok)\n');
    expect(failed.ok).toBe(false);
    expect(failed.diagnostics[0]?.code).toBe('E6026');
    expect(failed.diagnostics[0]?.message.en).toContain('one is not bigger');
    expect(failed.diagnostics[0]?.message.fa).toContain('one is not bigger');
    const stopped = runProgramLocal(pixel, 'let stop = error("stop now")\n');
    expect(stopped.ok).toBe(false);
    expect(stopped.diagnostics[0]?.code).toBe('E6026');
    expect(stopped.diagnostics[0]?.message.fa.length).toBeGreaterThan(5);
  });

  it('keeps gradual typing optional and reports type errors only in typed modes', () => {
    const src = 'print(sort(push([2, 1], 3)))\nprint(randomInt(7, 1, 6))\nlet ok = assert(1 < 2, "yes")\n';
    expect(runProgramLocal(pixel, src).ok).toBe(true);
    const inferred = cloneTemplate(pixel);
    inferred.typing = 'inferred';
    const checked = checkTypesLocal(inferred, src);
    expect(checked.ok, JSON.stringify(checked.diagnostics)).toBe(true);
    const mismatch = checkTypesLocal(inferred, 'print(sort(1))\n');
    expect(mismatch.ok).toBe(false);
    expect(mismatch.diagnostics[0]?.code).toBe('E7007');
  });

  it('turns the lists pack off with a friendly bilingual E6020', () => {
    const off = cloneTemplate(pixel);
    off.packs.lists = false;
    const result = runProgramLocal(off, 'print(sort([2, 1]))\n');
    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.code).toBe('E6020');
    expect(result.diagnostics[0]?.message.en).toContain('Lists & maps');
    expect(result.diagnostics[0]?.message.fa.length).toBeGreaterThan(5);
  });

  it('documents every ready helper in plain EN/FA with an example', () => {
    const functions = PACKS.filter((pack) => pack.status === 'stable').flatMap(
      (pack) => pack.functions,
    );
    expect(functions.length).toBeGreaterThanOrEqual(50);
    for (const fn of functions) {
      const help = STDLIB_DOCS[fn];
      expect(help, `missing docs for ${fn}`).toBeDefined();
      expect(help!.summary.en.length).toBeGreaterThan(8);
      expect(help!.summary.fa.length).toBeGreaterThan(5);
      expect(/[\u0600-\u06FF]/.test(help!.summary.fa)).toBe(true);
      expect(help!.example.trim().length).toBeGreaterThan(2);
    }
    expect(PACKS.some((pack) => pack.id === 'lists' && pack.status === 'stable')).toBe(true);
  });

  it('serializes the new Check something block to runnable code in indentation and braces', () => {
    const blocks = addBlock([], 'assert', null, 'children', pixel).blocks;
    expect(blocks[0]?.kind).toBe('assert');
    const indent = serializeBlocks(pixel, blocks);
    expect(indent).toContain('let __checked = assert(true, "Everything is okay")');
    const parsed = parseProgramLocal(pixel, indent);
    expect(parsed.ok, JSON.stringify(parsed.diagnostics)).toBe(true);
    expect(runProgramLocal(pixel, indent).ok).toBe(true);
    const coreBlocks = addBlock([], 'assert', null, 'children', core).blocks;
    const coreSource = serializeBlocks(core, coreBlocks);
    expect(coreSource).toContain('let __checked: boolean = assert(true, "Everything is okay")');
    expect(parseProgramLocal(core, coreSource).ok).toBe(true);
    expect(parseBlockList(JSON.stringify(blocks))[0]?.kind).toBe('assert');
  });
});
