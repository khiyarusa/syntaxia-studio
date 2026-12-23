import { describe, expect, it, beforeEach } from 'vitest';
import {
  DENSITY_STORAGE_KEY,
  applyDensity,
  isDensityMode,
  readDensity,
  saveDensity,
} from './density';

describe('stage 41 density modes', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.density;
  });

  it('defaults to comfortable and validates values', () => {
    expect(readDensity()).toBe('comfortable');
    expect(isDensityMode('compact')).toBe(true);
    expect(isDensityMode('huge')).toBe(false);
    expect(isDensityMode(null)).toBe(false);
  });

  it('persists and applies compact in one switch, restoring comfortable', () => {
    saveDensity('compact');
    expect(window.localStorage.getItem(DENSITY_STORAGE_KEY)).toBe('compact');
    expect(readDensity()).toBe('compact');
    applyDensity('compact');
    expect(document.documentElement.dataset.density).toBe('compact');
    applyDensity('comfortable');
    expect(document.documentElement.dataset.density).toBeUndefined();
  });

  it('falls back safely when storage contains junk or throws', () => {
    window.localStorage.setItem(DENSITY_STORAGE_KEY, 'giant');
    expect(readDensity()).toBe('comfortable');
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error('blocked');
    };
    try {
      expect(readDensity()).toBe('comfortable');
    } finally {
      Storage.prototype.getItem = original;
    }
  });
});
