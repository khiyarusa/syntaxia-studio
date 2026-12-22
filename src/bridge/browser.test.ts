import { describe, expect, it } from 'vitest';
import {
  BROWSER_STORAGE_KEYS,
  createBrowserBridge,
  type StorageLike,
} from './browser';
import type { ProjectFile } from './types';

class MemoryStorage implements StorageLike {
  private values = new Map<string, string>();
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
  removeItem(key: string): void {
    this.values.delete(key);
  }
  raw(key: string): string | null {
    return this.getItem(key);
  }
  setRaw(key: string, value: string): void {
    this.setItem(key, value);
  }
}

async function savedProject(
  bridge: ReturnType<typeof createBrowserBridge>,
  name: string,
  revision: number,
): Promise<ProjectFile> {
  const project = await bridge.createProject('salam');
  project.language.name = name;
  project.revision = revision;
  await bridge.saveProject(project);
  return project;
}

describe('browser bridge storage (mirrors Rust crash-safe protocol)', () => {
  it('reports app info and all eleven starter templates', async () => {
    const bridge = createBrowserBridge(new MemoryStorage());
    expect(bridge.mode).toBe('browser');
    const info = await bridge.appInfo();
    expect(info.irVersion).toBe(1);
    expect(info.projectFormatVersion).toBe(1);
    const templates = await bridge.listTemplates();
    expect(templates.map((template) => template.id)).toEqual([
      'salam',
      'bolt',
      'pixel',
      'dataflow',
      'core',
      'webby',
      'calc',
      'chatty',
      'quest',
      'parsi',
      'kiddo',
    ]);
  });

  it('creates an independent copy of a template and rejects unknown ids', async () => {
    const bridge = createBrowserBridge(new MemoryStorage());
    const first = await bridge.createProject('salam');
    const second = await bridge.createProject('salam');
    first.language.name = 'Changed';
    expect(second.language.name).toBe('Salam');
    expect(first.revision).toBe(1);
    expect(first.workspace.playgroundCode).toBe('');
    await expect(bridge.createProject('unknown')).rejects.toMatchObject({
      code: 'E4002',
    });
  });

  it('returns null before anything is saved and roundtrips after saving', async () => {
    const storage = new MemoryStorage();
    const bridge = createBrowserBridge(storage);
    expect(await bridge.loadProject()).toBeNull();
    const project = await savedProject(bridge, 'Salam One', 1);
    const outcome = await bridge.loadProject();
    expect(outcome?.project).toEqual(project);
    expect(outcome?.source).toBe('project');
    expect(outcome?.recovered).toBe(false);
    expect(storage.raw(BROWSER_STORAGE_KEYS.journal)).toBeNull();
  });

  it('recovers a newer journal draft after an interrupted save', async () => {
    const storage = new MemoryStorage();
    const bridge = createBrowserBridge(storage);
    await savedProject(bridge, 'Old Name', 1);
    const draft = await bridge.createProject('salam');
    draft.language.name = 'Rescued Draft';
    draft.revision = 2;
    storage.setRaw(BROWSER_STORAGE_KEYS.journal, JSON.stringify(draft, null, 2));

    const outcome = await bridge.loadProject();
    expect(outcome?.project.language.name).toBe('Rescued Draft');
    expect(outcome?.source).toBe('journal');
    expect(outcome?.recovered).toBe(true);
    expect(outcome?.warnings.some((warning) => warning.code === 'W3002')).toBe(true);
  });

  it('recovers from backup when project and journal are damaged', async () => {
    const storage = new MemoryStorage();
    const bridge = createBrowserBridge(storage);
    await savedProject(bridge, 'First', 1);
    await savedProject(bridge, 'Second', 2);
    storage.setRaw(BROWSER_STORAGE_KEYS.project, '{ broken');
    storage.setRaw(BROWSER_STORAGE_KEYS.journal, 'also broken');

    const outcome = await bridge.loadProject();
    expect(outcome?.source).toBe('backup');
    expect(outcome?.recovered).toBe(true);
    expect(outcome?.project.language.name).toBe('First');
  });

  it('preserves damaged project bytes before overwriting with new work', async () => {
    const storage = new MemoryStorage();
    const bridge = createBrowserBridge(storage);
    await savedProject(bridge, 'Old', 1);
    storage.setRaw(BROWSER_STORAGE_KEYS.project, '{ broken');
    storage.setRaw(BROWSER_STORAGE_KEYS.journal, 'not json');
    await savedProject(bridge, 'Fresh', 2);
    expect(storage.raw(BROWSER_STORAGE_KEYS.corruptProject)).toBe('{ broken');
    expect(storage.raw(BROWSER_STORAGE_KEYS.corruptJournal)).toBe('not json');
  });

  it('throws a friendly error when every copy is damaged but keeps data', async () => {
    const storage = new MemoryStorage();
    const bridge = createBrowserBridge(storage);
    await savedProject(bridge, 'Old', 1);
    storage.setRaw(BROWSER_STORAGE_KEYS.project, 'broken');
    storage.setRaw(BROWSER_STORAGE_KEYS.journal, 'broken');
    storage.setRaw(BROWSER_STORAGE_KEYS.backup, 'broken');
    await expect(bridge.loadProject()).rejects.toMatchObject({ code: 'E3003' });
    expect(storage.raw(BROWSER_STORAGE_KEYS.project)).toBe('broken');
    expect(storage.raw(BROWSER_STORAGE_KEYS.journal)).toBe('broken');
    expect(storage.raw(BROWSER_STORAGE_KEYS.backup)).toBe('broken');
  });

  it('rejects saving a mismatched format version', async () => {
    const bridge = createBrowserBridge(new MemoryStorage());
    const project = await bridge.createProject('bolt');
    project.formatVersion = 99;
    await expect(bridge.saveProject(project)).rejects.toMatchObject({ code: 'E3004' });
  });

  it('ignores a stale identical journal without claiming recovery', async () => {
    const storage = new MemoryStorage();
    const bridge = createBrowserBridge(storage);
    const project = await savedProject(bridge, 'Same', 1);
    storage.setRaw(BROWSER_STORAGE_KEYS.journal, JSON.stringify(project));
    const outcome = await bridge.loadProject();
    expect(outcome?.source).toBe('project');
    expect(outcome?.recovered).toBe(false);
  });
});
