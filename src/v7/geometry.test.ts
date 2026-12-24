import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';

// Stage 70 property seed: canvas geometry arithmetic must never produce
// NaN, negative, or out-of-range ratios for plausible window/bar sizes.
export function canvasRatio(
  viewport: { width: number; height: number },
  topBarHeight: number,
  railWidth: number,
): number {
  const area = Math.max(0, viewport.width - railWidth) * Math.max(0, viewport.height - topBarHeight);
  const total = viewport.width * viewport.height;
  if (total <= 0) return 0;
  return area / total;
}

describe('v7 geometry invariants (property seed)', () => {
  it('random window sizes yield a finite ratio in [0, 1]', () => {
    fc.assert(
      fc.property(
        fc.record({
          width: fc.integer({ min: 320, max: 3840 }),
          height: fc.integer({ min: 240, max: 2160 }),
          topBar: fc.integer({ min: 0, max: 90 }),
          rail: fc.integer({ min: 0, max: 120 }),
        }),
        ({ width, height, topBar, rail }: { width: number; height: number; topBar: number; rail: number }) => {
          const ratio = canvasRatio({ width, height }, topBar, rail);
          expect(Number.isFinite(ratio)).toBe(true);
          expect(ratio).toBeGreaterThanOrEqual(0);
          expect(ratio).toBeLessThanOrEqual(1);
        },
      ),
      { numRuns: 200, seed: 70 },
    );
  });

  it('slim bars keep the canvas above 85% at the reference sizes', () => {
    for (const [width, height] of [
      [1024, 640],
      [1280, 800],
      [1920, 1080],
    ]) {
      const ratio = canvasRatio({ width, height }, 44, 56);
      expect(ratio).toBeGreaterThanOrEqual(0.85);
    }
  });
});
