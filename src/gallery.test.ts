import { describe, expect, it } from 'vitest';
import {
  BUILTIN_GALLERY,
  addImportedEntry,
  allGalleryEntries,
  buildProjectFromGalleryEntry,
  displayedRating,
  emptyGalleryState,
  exportGalleryBundle,
  normalizeGalleryState,
  parseGalleryBundle,
  type GalleryEntry,
} from './gallery';
import { runProgramLocal } from './interpreter';
import { checkTypesLocal } from './typeChecker';
import { validateLanguage } from './validation';
import { createBrowserBridge, BROWSER_STORAGE_KEYS, type StorageLike } from './bridge/browser';

class MemoryStorage implements StorageLike {
  private data = new Map<string, string>();
  getItem(key: string) {
    return this.data.has(key) ? this.data.get(key)! : null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

function cloneNava(id: string, name: string): GalleryEntry {
  const base = BUILTIN_GALLERY.find((entry) => entry.id === 'nava') as GalleryEntry;
  const copy = JSON.parse(JSON.stringify(base)) as GalleryEntry;
  copy.id = id;
  copy.language.id = id;
  copy.language.name = name;
  copy.author = 'Friend';
  copy.rating = { average: 0, count: 0 };
  return copy;
}

describe('stage 12 community gallery', () => {
  it('every bundled language is valid and every example runs with documented output', () => {
    expect(BUILTIN_GALLERY.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(BUILTIN_GALLERY.map((entry) => entry.id));
    expect(ids.size).toBe(BUILTIN_GALLERY.length);
    for (const entry of BUILTIN_GALLERY) {
      expect(entry.examples.length).toBeGreaterThan(0);
      expect(entry.author.length).toBeGreaterThan(0);
      expect(entry.rating.average).toBeGreaterThanOrEqual(0);
      expect(entry.rating.average).toBeLessThanOrEqual(5);
      const errors = validateLanguage(entry.language).filter(
        (diagnostic) => diagnostic.severity === 'error',
      );
      expect(errors, entry.id).toEqual([]);
      for (const example of entry.examples) {
        if (entry.language.typing !== 'dynamic') {
          const checked = checkTypesLocal(entry.language, example.source);
          expect(checked.ok, `${entry.id}/${example.id} types`).toBe(true);
        }
        const result = runProgramLocal(entry.language, example.source);
        expect(result.ok, `${entry.id}/${example.id}: ${JSON.stringify(result.diagnostics)}`).toBe(
          true,
        );
        expect(result.output, `${entry.id}/${example.id}`).toEqual(example.expectedOutput);
      }
    }
  });

  it('round-trips bundles, validates bad bundles with bilingual errors and rejects duplicate ids', () => {
    const nava = BUILTIN_GALLERY.find((entry) => entry.id === 'nava') as GalleryEntry;
    const bundle = exportGalleryBundle(nava);
    const parsed = parseGalleryBundle(bundle);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.entry.id).toBe('nava');
      expect(parsed.entry.language.name).toBe('Nava');
    }

    const badInputs = [
      'not json',
      JSON.stringify({ formatVersion: 2, kind: 'syntaxia-language', entry: nava }),
      JSON.stringify({ formatVersion: 1, kind: 'syntaxia-language', entry: { ...nava, id: 'Bad Id!' } }),
      JSON.stringify({ formatVersion: 1, kind: 'syntaxia-language', entry: { ...nava, examples: [] } }),
      JSON.stringify({ formatVersion: 1, kind: 'syntaxia-language', entry: { ...nava, rating: { average: 9, count: -1 } } }),
      JSON.stringify({
        formatVersion: 1,
        kind: 'syntaxia-language',
        entry: {
          ...nava,
          language: {
            ...nava.language,
            keywords: { ...nava.language.keywords, if: { en: 'let', fa: 'بگذار' } },
          },
        },
      }),
      JSON.stringify({
        formatVersion: 1,
        kind: 'syntaxia-language',
        entry: {
          ...nava,
          examples: [
            { ...nava.examples[0], source: 'print("hi")\n// \u202ereversed' },
          ],
        },
      }),
    ];
    for (const input of badInputs) {
      const result = parseGalleryBundle(input);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.en.length).toBeGreaterThan(10);
        expect(result.error.fa.length).toBeGreaterThan(10);
      }
    }

    const collision = addImportedEntry(emptyGalleryState(), nava);
    expect(collision.ok).toBe(false);
    expect(collision.error?.fa.length).toBeGreaterThan(5);
    const fresh = cloneNava('nava-friend', 'Nava Friend');
    const added = addImportedEntry(emptyGalleryState(), fresh);
    expect(added.ok).toBe(true);
    expect(allGalleryEntries(added.state).some((entry) => entry.id === 'nava-friend')).toBe(true);
    expect(addImportedEntry(added.state, fresh).ok).toBe(false);
  });

  it('normalizes state, computes ratings and builds installable projects', () => {
    const nava = BUILTIN_GALLERY.find((entry) => entry.id === 'nava') as GalleryEntry;
    expect(displayedRating(nava, undefined)).toBe(4.5);
    expect(displayedRating(nava, 5)).toBe(4.6);
    expect(displayedRating(nava, 1)).toBe(4.1);
    const state = normalizeGalleryState({
      ratings: { nava: 5, bad: 9, text: 'x' },
      imported: [cloneNava('nava-friend', 'Nava Friend'), { broken: true }],
    });
    expect(state.ratings).toEqual({ nava: 5 });
    expect(state.imported.length).toBe(1);
    expect(normalizeGalleryState('nonsense')).toEqual(emptyGalleryState());

    const project = buildProjectFromGalleryEntry(nava);
    expect(project.language.id).toBe('nava');
    expect(project.workspace.playgroundCode).toContain('Hello from Nava!');
    expect(project.workspace.rtlCode).toBe(false);
    const salam = BUILTIN_GALLERY.find((entry) => entry.id === 'salam') as GalleryEntry;
    expect(buildProjectFromGalleryEntry(salam).workspace.rtlCode).toBe(true);
  });

  it('persists ratings and imported languages through the browser bridge', async () => {
    const storage = new MemoryStorage();
    const bridge = createBrowserBridge(storage);
    expect(await bridge.loadGalleryState()).toEqual(emptyGalleryState());
    const imported = cloneNava('nava-friend', 'Nava Friend');
    await bridge.saveGalleryState({ ratings: { nava: 4 }, imported: [imported] });
    const raw = storage.getItem(BROWSER_STORAGE_KEYS.gallery);
    expect(raw).toContain('nava-friend');
    const secondBridge = createBrowserBridge(storage);
    const loaded = await secondBridge.loadGalleryState();
    expect(loaded.ratings).toEqual({ nava: 4 });
    expect(loaded.imported[0]?.language.name).toBe('Nava Friend');

    storage.setItem(BROWSER_STORAGE_KEYS.gallery, '{broken');
    expect(await secondBridge.loadGalleryState()).toEqual(emptyGalleryState());
  });
});
