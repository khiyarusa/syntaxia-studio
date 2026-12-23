import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from './i18n/I18nProvider';
import { GrammarImportPanel } from './components/GrammarImportPanel';
import { parseGrammarImport, grammarImportLines } from './grammarImport';
import { parseBlockList, serializeBlocks, BLOCK_KINDS } from './blocks';
import { TEMPLATES } from './templates';
import {
  applyRating,
  emptyGalleryState,
  flushGalleryQueue,
  galleryVersions,
  queueGalleryChange,
  recordGalleryVersion,
  BUILTIN_GALLERY,
  type GalleryEntry,
  type GalleryQueueItem,
} from './gallery';
import { applyPackageUpdates, planPackageUpdates, BUILTIN_PACKAGES } from './packages';
import { dictionaries } from './i18n/translations';
import { findJargon } from './plainLanguage';

const CORPUS = [
  'print = "print" expr ;',
  'if = "if" expr block [ "else" block ] ;',
  '// a comment line',
  'expr = term { ("+" | "-") term } ;',
  'weird = <unsupported & nested (construct)> ;',
  'let = "let" name "=" expr ;',
];

describe('Stage 46 sharing ecosystem', () => {
  it('imports BNF-like text into blocks with raw blocks kept safe and lossless round-trip', () => {
    const text = CORPUS.join('\n');
    const result = parseGrammarImport(text);
    expect(result.lines).toEqual(CORPUS);
    expect(result.rawCount).toBeGreaterThanOrEqual(1);
    expect(result.mappedCount).toBeGreaterThanOrEqual(3);
    const rawBlocks = result.blocks.filter((block) => block.kind === 'raw');
    expect(rawBlocks.length).toBe(result.rawCount);
    for (const raw of rawBlocks) {
      expect(raw.comment).toContain('=');
      expect(serializeBlocks(TEMPLATES[0]!, [raw])).toContain('# raw:');
    }
    // Every input line survives in a block comment / raw block.
    expect(grammarImportLines(result.blocks)).toEqual(CORPUS);
    // Blocks parse as valid block nodes and raw is part of the block family.
    expect(parseBlockList(JSON.stringify(result.blocks))).toHaveLength(result.blocks.length);
    expect(BLOCK_KINDS.some((info) => info.kind === 'raw')).toBe(true);
    // Importing the preserved lines again produces the same block kinds.
    const second = parseGrammarImport(grammarImportLines(result.blocks).join('\n'));
    expect(second.blocks.map((block) => block.kind)).toEqual(
      result.blocks.map((block) => block.kind),
    );
  });

  it('shows a review screen and applies imported blocks', () => {
    const onImport = vi.fn();
    render(
      <I18nProvider initialLang="en">
        <GrammarImportPanel onImport={onImport} />
      </I18nProvider>,
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Bring grammar from text' }), {
      target: { value: 'print = "print" expr ;\nraw line = <x> ;' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Read lines' }));
    expect(screen.getByText(/blocks ready/)).toBeInTheDocument();
    expect(screen.getByText(/raw lines kept safe/)).toBeInTheDocument();
    expect(screen.getByText('Raw line (kept safe)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add blocks' }));
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(onImport.mock.calls[0]![0]).toHaveLength(2);
  });

  it('enforces anti-spam rating cooldown and queues offline changes with mocked network', async () => {
    let state = emptyGalleryState();
    const entry = BUILTIN_GALLERY[0]!;
    const first = applyRating(state, entry.id, 5, 1000);
    expect(first.ok).toBe(true);
    state = first.state;
    expect(state.queue?.length).toBe(1);
    const spam = applyRating(state, entry.id, 4, 1500);
    expect(spam.ok).toBe(false);
    expect(spam.error?.en).toMatch(/wait a moment/i);
    expect(spam.error?.fa).toMatch(/[\u0600-\u06FF]/);
    const later = applyRating(state, entry.id, 4, 3000);
    expect(later.ok).toBe(true);
    state = later.state;

    const queued = queueGalleryChange(state, { kind: 'import', entryId: 'nava' }, 4000);
    expect(queued.queue?.length).toBe(3);

    // Mocked network: first flush fails (offline), second succeeds.
    const failing = await flushGalleryQueue(queued, async () => {
      throw new Error('offline');
    });
    expect(failing.sent).toBe(0);
    expect(failing.remaining).toBe(3);
    const seen: GalleryQueueItem[] = [];
    const succeeding = await flushGalleryQueue(failing.state, async (item) => {
      seen.push(item);
      return true;
    });
    expect(succeededCount(succeeding.sent)).toBe(3);
    expect(succeeding.state.queue).toBeUndefined();
    expect(seen).toHaveLength(3);
  });

  it('records gallery version history and plans one-click package updates with a diff', () => {
    const entry = BUILTIN_GALLERY[0]!;
    const state = recordGalleryVersion(emptyGalleryState(), entry);
    expect(galleryVersions(state, entry)).toEqual([entry.language.version]);
    const bumped: GalleryEntry = {
      ...entry,
      language: { ...entry.language, version: '9.9.9' },
    };
    const next = recordGalleryVersion(state, bumped);
    expect(galleryVersions(next, entry)).toEqual([entry.language.version, '9.9.9']);

    const base = BUILTIN_PACKAGES.find((pkg) => pkg.dependencies.length === 0) ?? BUILTIN_PACKAGES[0]!;
    const installed = [{ id: base.id, version: base.version }];
    const firstFunction = base.functions[0] ?? {
      name: 'oldHelper',
      summary: base.name,
      example: '1',
    };
    const newer = {
      ...base,
      version: '9.0.0',
      functions: [...base.functions, { ...firstFunction, name: 'newHelper' }],
    };
    const catalog = [base, newer];
    const updates = planPackageUpdates(catalog, installed);
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ id: base.id, from: base.version, to: '9.0.0' });
    expect(updates[0]!.changes.join(' ')).toContain('+ newHelper');
    expect(updates[0]!.summary.fa).toMatch(/[\u0600-\u06FF]/);
    const applied = applyPackageUpdates(catalog, installed);
    expect(applied.ok).toBe(true);
    expect(applied.installed).toEqual([{ id: base.id, version: '9.0.0' }]);
  });

  it('documents every export target with plain-language explanations and a CI matrix', () => {
    const matrix = readFileSync(resolve(process.cwd(), 'docs/export-matrix.md'), 'utf8');
    for (const target of ['Native executable', 'WASM widget', 'VS Code extension', 'Docs site', 'Example pack']) {
      expect(matrix).toContain(target);
    }
    for (const key of ['nativeExecutableHint', 'webWidgetHint', 'vscodeInstallHint'] as const) {
      for (const lang of ['en', 'fa'] as const) {
        expect(dictionaries[lang][key].trim().length).toBeGreaterThan(10);
        expect(findJargon(dictionaries[lang][key])).toEqual([]);
      }
    }
  });
});

function succeededCount(n: number): number {
  return n;
}
