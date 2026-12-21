import { describe, expect, it } from 'vitest';
import { createBrowserBridge, type StorageLike } from './bridge/browser';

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
import {
  buildEmbedSnippet,
  buildEmbedUrl,
  buildShareUrl,
  decodeSharePayload,
  encodeSharePayload,
  MAX_SHARE_ENCODED_LENGTH,
  readShareHash,
} from './share';

async function sampleProject() {
  const bridge = createBrowserBridge(new MemoryStorage());
  const project = await bridge.createProject('salam');
  return {
    ...project,
    workspace: {
      ...project.workspace,
      playgroundCode: 'چاپ("سلام دنیا 😀")\n',
      playgroundOutput: ['سلام دنیا 😀'],
      selectedBlockId: 'block-1',
    },
  };
}

describe('stage 07 share links', () => {
  it('round-trips a Persian project with emoji and drops derived output', async () => {
    const project = await sampleProject();
    const encoded = encodeSharePayload(project);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    const decoded = decodeSharePayload(encoded);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.project.language.name).toBe(project.language.name);
    expect(decoded.project.workspace.playgroundCode).toBe('چاپ("سلام دنیا 😀")\n');
    expect(decoded.project.workspace.playgroundOutput).toEqual([]);
    expect(decoded.project.workspace.selectedBlockId).toBeNull();
  });

  it('builds share and embed urls with the stateless #share hash', async () => {
    const project = await sampleProject();
    const shareUrl = buildShareUrl(project, 'https://example.test/index.html?x=1#old');
    expect(shareUrl.startsWith('https://example.test/index.html#share=')).toBe(true);
    const embedUrl = buildEmbedUrl(project, 'https://example.test/');
    expect(embedUrl.startsWith('https://example.test/embed.html#share=')).toBe(true);
    expect(readShareHash('#share=abc')).toBe('abc');
    expect(readShareHash('#other=abc')).toBeNull();
    expect(readShareHash('')).toBeNull();
    const snippet = buildEmbedSnippet(project, 'https://example.test/');
    expect(snippet).toContain('<iframe');
    expect(snippet).toContain('embed.html#share=');
    expect(snippet).toContain('loading="lazy"');
  });

  it('returns friendly bilingual errors for damaged, empty and oversized payloads', () => {
    for (const bad of [
      '',
      'not valid base64!',
      '%%%',
      'e30', // "{}" — valid base64url but not a project
      'A'.repeat(MAX_SHARE_ENCODED_LENGTH + 1),
    ]) {
      const result = decodeSharePayload(bad);
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.error.messageEn.length).toBeGreaterThan(10);
      expect(result.error.messageFa.length).toBeGreaterThan(10);
      expect(result.error.code).toMatch(/^E801[1-4]$/);
    }
  });

  it('treats non-UTF8 bytes as damaged', () => {
    const result = decodeSharePayload('_w'); // 0xFF
    expect(result.ok).toBe(false);
  });
});
