import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  QUALITY_STORAGE_KEY,
  applyQuality,
  computeTier,
  currentQuality,
  readQualityPreference,
  saveQualityPreference,
} from './quality';

describe('v7 quality tiers', () => {
  it('auto picks tiers from frame timing and manual override wins', () => {
    expect(computeTier('auto', 16)).toBe('full');
    expect(computeTier('auto', 26)).toBe('light');
    expect(computeTier('auto', 50)).toBe('minimal');
    expect(computeTier('auto', null)).toBe('full');
    expect(computeTier('full', 90)).toBe('full');
    expect(computeTier('light', 10)).toBe('light');
    expect(computeTier('minimal', 10)).toBe('minimal');
  });

  it('persists and applies preference with an honest announced tier', () => {
    window.localStorage.clear();
    expect(readQualityPreference()).toBe('auto');
    saveQualityPreference('light');
    expect(window.localStorage.getItem(QUALITY_STORAGE_KEY)).toBe('light');
    expect(readQualityPreference()).toBe('light');
    const root = document.createElement('div');
    expect(applyQuality('auto', 42, root)).toBe('minimal');
    expect(root.dataset.v7Quality).toBe('minimal');
    expect(currentQuality(root)).toBe('minimal');
    expect(applyQuality('full', 42, root)).toBe('full');
    window.localStorage.setItem(QUALITY_STORAGE_KEY, 'bogus');
    expect(readQualityPreference()).toBe('auto');
  });

  it('property: any frame sample resolves to a valid tier, always finite', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('auto', 'full', 'light', 'minimal'),
        fc.option(fc.double({ min: -100, max: 1000, noNaN: false }), { nil: null }),
        (pref, sample) => {
          const tier = computeTier(pref, sample);
          expect(['full', 'light', 'minimal']).toContain(tier);
          if (pref !== 'auto') expect(tier).toBe(pref);
        },
      ),
      { numRuns: 120, seed: 74 },
    );
  });
});
