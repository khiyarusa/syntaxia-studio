import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MOTION_STORAGE_KEY,
  applyMotionPreference,
  readMotionPreference,
  saveMotionPreference,
  shouldDegradeMotion,
} from './motion';
import { createVisibilityTimer } from './timers';

describe('stage 63 motion foundation', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('persists and applies the in-app reduced-motion preference safely', () => {
    expect(readMotionPreference()).toBe('system');
    saveMotionPreference('reduce');
    expect(window.localStorage.getItem(MOTION_STORAGE_KEY)).toBe('reduce');
    expect(readMotionPreference()).toBe('reduce');
    const root = document.createElement('div');
    expect(applyMotionPreference('reduce', root)).toBe(true);
    expect(root.dataset.motion).toBe('reduce');
    expect(applyMotionPreference('system', root)).toBe(false);
    expect(root.dataset.motion).toBeUndefined();
    window.localStorage.setItem(MOTION_STORAGE_KEY, 'bogus');
    expect(readMotionPreference()).toBe('system');
  });

  it('degrades to fade-only motion only when recent frames repeatedly blow the budget', () => {
    expect(shouldDegradeMotion([16, 16, 16, 16, 16, 16, 16, 16])).toBe(false);
    expect(shouldDegradeMotion([50, 50])).toBe(false);
    expect(shouldDegradeMotion([16, 16, 40, 16, 16, 16, 16, 16])).toBe(false);
    expect(shouldDegradeMotion([16, 40, 40, 40, 40, 40, 16, 16])).toBe(true);
  });

  it('keeps transform/opacity-only motion with token durations in default CSS', () => {
    for (const file of ['src/styles/v5.css', 'src/v6/kit.css']) {
      const css = readFileSync(resolve(process.cwd(), file), 'utf8');
      const reducedStart = css.indexOf('@media (prefers-reduced-motion: reduce)');
      const main = reducedStart > 0 ? css.slice(0, reducedStart) : css;
      for (const match of main.matchAll(/transition\s*:\s*([^;]+);/g)) {
        const value = match[1].trim();
        expect(value, `${file}: ${value}`).toMatch(/^(transform|opacity)(\s+var\(--motion-[a-z-]+\))?(,?\s*(transform|opacity)\s+var\(--motion-[a-z-]+\))*$/);
      }
      for (const match of main.matchAll(/animation\s*:\s*([^;]+);/g)) {
        const value = match[1].trim();
        if (value === 'none') continue;
        expect(value, `${file} animation ${value}`).toMatch(/^[\w-]+\s+var\(--motion-[a-z-]+\)/);
      }
      for (const match of main.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?)\n\}/g)) {
        for (const prop of match[1].matchAll(/^\s*([a-z-]+)\s*:/gm)) {
          expect(['transform', 'opacity'], `${file} keyframe ${prop[1]}`).toContain(prop[1]);
        }
      }
    }
    const tokens = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');
    const v5css = readFileSync(resolve(process.cwd(), 'src/styles/v5.css'), 'utf8');
    expect(v5css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(tokens).toContain(":root[data-motion='reduce']");
    expect(tokens).toContain(":root[data-motion='lite']");
    expect(tokens).toContain(":root[data-hidden='true']");
    expect(tokens).toContain('animation-play-state: paused');
  });

  it('pauses autosave-style toast timers while the window is hidden and resumes after', () => {
    vi.useFakeTimers();
    let hidden = false;
    const fakeDoc = {
      get hidden() {
        return hidden;
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as Document;
    const callback = vi.fn();
    const timer = createVisibilityTimer(callback, 1000, fakeDoc);
    vi.advanceTimersByTime(400);
    hidden = true;
    (fakeDoc.addEventListener as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1]();
    vi.advanceTimersByTime(5000);
    expect(callback).not.toHaveBeenCalled();
    hidden = false;
    (fakeDoc.addEventListener as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1]();
    vi.advanceTimersByTime(599);
    expect(callback).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(callback).toHaveBeenCalledOnce();
    timer.cancel();
    vi.useRealTimers();
  });
});
