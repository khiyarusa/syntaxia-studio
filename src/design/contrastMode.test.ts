import { describe, expect, it } from 'vitest';
import {
  CONTRAST_STORAGE_KEY,
  applyHighContrast,
  readHighContrast,
  saveHighContrast,
} from './contrastMode';

describe('high-contrast display preference', () => {
  it('reads, saves and applies the data-contrast attribute safely', () => {
    window.localStorage.removeItem(CONTRAST_STORAGE_KEY);
    expect(readHighContrast()).toBe(false);
    saveHighContrast(true);
    expect(window.localStorage.getItem(CONTRAST_STORAGE_KEY)).toBe('true');
    expect(readHighContrast()).toBe(true);
    const root = document.createElement('div');
    applyHighContrast(true, root);
    expect(root.dataset.contrast).toBe('high');
    applyHighContrast(false, root);
    expect(root.dataset.contrast).toBeUndefined();
    saveHighContrast(false);
    expect(readHighContrast()).toBe(false);
  });
});
