import { describe, expect, it } from 'vitest';
import {
  createBrowserBridge,
  BROWSER_STORAGE_KEYS,
  type StorageLike,
} from './bridge/browser';
import { parseProjectJson } from './projectFile';
import { parseBlockList, countBlocks, serializeBlocks } from './blocks';
import { TEMPLATES, cloneTemplate } from './templates';
import { parseProgramLocal } from './parser';
import { runProgramLocal } from './interpreter';
import { validateLanguage } from './validation';
import { initialProjectHistory, projectReducer } from './state/projectReducer';
import { parseTemplateFile } from './templateFile';
import { decodeSharePayload, encodeSharePayload } from './share';
import { emptyGalleryState, flushGalleryQueue, queueGalleryChange } from './gallery';
import { parseGalleryBundle } from './gallery';

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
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

const salam = TEMPLATES.find((item) => item.id === 'salam')!;

describe('Stage 48 adversarial QA', () => {
  it('handles huge projects (5,000 blocks) and rapid undo/redo without losing state', () => {
    const blocks = Array.from({ length: 5000 }, (_, index) => ({
      id: `huge-${index}`,
      kind: 'print' as const,
      value: `"${index}"`,
    }));
    const started = performance.now();
    const parsed = parseBlockList(JSON.stringify(blocks));
    expect(countBlocks(parsed)).toBe(5000);
    expect(parseProgramLocal(salam, serializeBlocks(salam, blocks.slice(0, 50))).ok).toBe(true);
    expect(performance.now() - started).toBeLessThan(1500);

    const project = {
      formatVersion: 1,
      revision: 1,
      language: cloneTemplate(salam),
      workspace: {
        selectedBlockId: null,
        playgroundCode: '',
        playgroundOutput: [],
        rtlCode: false,
      },
    };
    let state = initialProjectHistory;
    state = projectReducer(state, { type: 'load', project });
    let seed = 42;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const ops: Array<'undo' | 'redo' | 'edit' | 'code'> = [];
    for (let index = 0; index < 300; index += 1) {
      const op = Math.floor(rand() * 4);
      ops.push(op === 0 ? 'undo' : op === 1 ? 'redo' : op === 2 ? 'edit' : 'code');
    }
    ops.push('edit');
    for (const op of ops) {
      if (op === 'undo') state = projectReducer(state, { type: 'undo' });
      else if (op === 'redo') state = projectReducer(state, { type: 'redo' });
      else if (op === 'edit') {
        state = projectReducer(state, { type: 'setName', value: `Name ${Math.random()}` });
      } else {
        state = projectReducer(state, { type: 'setPlaygroundCode', value: 'print(1)' });
      }
      expect(state.project).not.toBeNull();
      expect(state.past.length).toBeLessThanOrEqual(100);
      expect(state.future.length).toBeLessThanOrEqual(100);
    }
    expect(state.project?.workspace.playgroundCode).toBe('print(1)');
  });

  it('recovers an interrupted save (journal newer than project) and preserves corrupt bytes', async () => {
    const storage = new MemoryStorage();
    const bridge = createBrowserBridge(storage);
    const project = await bridge.createProject('salam');
    await bridge.saveProject(project);
    const newer = {
      ...project,
      revision: 2,
      workspace: { ...project.workspace, playgroundCode: 'چاپ("draft")' },
    };
    // Simulate a crash after journal write, before project replace.
    storage.setItem(BROWSER_STORAGE_KEYS.journal, JSON.stringify(newer));
    const loaded = await bridge.loadProject();
    expect(loaded?.recovered).toBe(true);
    expect(loaded?.source).toBe('journal');
    expect(loaded?.project.workspace.playgroundCode).toBe('چاپ("draft")');
    expect(loaded?.warnings.some((warning) => warning.code === 'W3002')).toBe(true);
    expect(loaded?.warnings[0]?.message.en).toMatch(/restored|recover|could not/i);

    // Corrupt project bytes are kept safe when the next good save happens.
    storage.setItem(BROWSER_STORAGE_KEYS.project, '{broken bytes');
    storage.removeItem(BROWSER_STORAGE_KEYS.journal);
    await bridge.saveProject(project);
    expect(storage.getItem(BROWSER_STORAGE_KEYS.corruptProject)).toBe('{broken bytes');
    expect((await bridge.loadProject())?.project.language.id).toBe('salam');
  });

  it('handles interrupted exports and damaged share/gallery bundles with friendly errors', () => {
    const project = JSON.parse(
      JSON.stringify({
        formatVersion: 1,
        revision: 1,
        language: cloneTemplate(salam),
        workspace: { selectedBlockId: null, playgroundCode: '', playgroundOutput: [], rtlCode: false },
      }),
    );
    const raw = JSON.stringify(project);
    for (const cut of [1, Math.floor(raw.length / 2), raw.length - 3]) {
      const truncated = parseTemplateFile(raw.slice(0, cut));
      expect(truncated.ok).toBe(false);
      if (!truncated.ok) {
        expect(truncated.error.messageEn.length).toBeGreaterThan(10);
        expect(truncated.error.messageFa).toMatch(/[\u0600-\u06FF]/);
      }
    }
    const encoded = encodeSharePayload(project);
    const brokenShare = decodeSharePayload(encoded.slice(0, 10));
    expect(brokenShare.ok).toBe(false);
    if (!brokenShare.ok) expect(brokenShare.error.code).toMatch(/^E8/);
    for (const bad of ['', '{', '{"formatVersion":1,"kind":"syntaxia-language"', 'null']) {
      const gallery = parseGalleryBundle(bad);
      expect(gallery.ok).toBe(false);
      if (!gallery.ok) expect(gallery.error.fa).toMatch(/[\u0600-\u06FF]/);
    }
    expect(parseProjectJson('{"formatVersion": 1').ok).toBe(false);
  });

  it('keeps offline gallery actions queued when the mocked network is down', async () => {
    const state = queueGalleryChange(emptyGalleryState(), {
      kind: 'rating',
      entryId: 'nava',
      value: 4,
    });
    const offline = await flushGalleryQueue(state, async () => false);
    expect(offline.sent).toBe(0);
    expect(offline.remaining).toBe(1);
    expect(offline.state.queue).toHaveLength(1);
  });

  it('handles RTL/LTR mixing, emoji strings, long Persian identifiers and emoji in keywords', () => {
    const longName = 'نام_بسیار_طولانی_'.repeat(30);
    const source = `// English comment mixed with فارسی\nبگذار ${longName} = "سلام 😀 hello"\nچاپ(${longName})\n`;
    const parsed = parseProgramLocal(salam, source);
    expect(parsed.ok, JSON.stringify(parsed.diagnostics)).toBe(true);
    const run = runProgramLocal(salam, source);
    expect(run.ok).toBe(true);
    expect(run.output).toEqual(['سلام 😀 hello']);

    const emojiLanguage = cloneTemplate(salam);
    emojiLanguage.keywords = {
      ...emojiLanguage.keywords,
      print: { en: 'say😀', fa: 'بگو😀' },
    };
    const errors = validateLanguage(emojiLanguage).filter((item) => item.severity === 'error');
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((item) => item.code === 'E1004' || item.code === 'E1001')).toBe(true);
    expect(errors[0]?.message.fa).toMatch(/[\u0600-\u06FF]/);
    expect(parseProgramLocal(emojiLanguage, 'بگو😀("x")\n').ok).toBe(false);
  });
});
