import { describe, expect, it } from 'vitest';
import {
  ALL_BLOCK_ITEMS,
  PALETTE_ITEMS,
  matchIntent,
  searchAllBlocks,
  searchPalette,
} from './v5/model';

function averageMs(run: () => void, iterations = 200): number {
  // Warm up once, then time the loop.
  run();
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) run();
  return (performance.now() - started) / iterations;
}

describe('stage 60 v6 search latency budget', () => {
  it('searches the full palette, block catalog and intent synonyms in under 16ms per keystroke', () => {
    expect(PALETTE_ITEMS.length).toBeGreaterThan(10);
    expect(ALL_BLOCK_ITEMS.length).toBeGreaterThanOrEqual(10);
    const palette = averageMs(() => searchPalette('lang', 'en'));
    const paletteFa = averageMs(() => searchPalette('پیشرفته', 'fa'));
    const blocks = averageMs(() => searchAllBlocks('repeat', 'en'));
    const intent = averageMs(() => matchIntent('say hello', 'en'));
    const intentFa = averageMs(() => matchIntent('تکرار', 'fa'));
    for (const [name, value] of [
      ['palette', palette],
      ['paletteFa', paletteFa],
      ['blocks', blocks],
      ['intent', intent],
      ['intentFa', intentFa],
    ] as const) {
      expect(value, `${name} ${value.toFixed(3)}ms`).toBeLessThan(16);
    }
  });
});
