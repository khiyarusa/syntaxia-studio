import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { PANEL_FLOOR_PX, clampPanelSize } from './panelState';

describe('v7 panel size memory', () => {
  it('never clamps below the 22rem floor or above the viewport', () => {
    expect(clampPanelSize({ width: 10, height: 10 }, 1024)).toEqual({
      width: PANEL_FLOOR_PX,
      height: 180,
    });
    expect(clampPanelSize({ width: 5000, height: 5000 }, 1024).width).toBeLessThanOrEqual(1024 - 64);
  });

  it('property: random sizes stay finite and within floor/ceiling', () => {
    fc.assert(
      fc.property(
        fc.record({
          width: fc.integer({ min: -500, max: 5000 }),
          height: fc.integer({ min: -500, max: 5000 }),
          viewport: fc.integer({ min: 900, max: 2560 }),
        }),
        ({ width, height, viewport }) => {
          const size = clampPanelSize({ width, height }, viewport);
          expect(size.width).toBeGreaterThanOrEqual(PANEL_FLOOR_PX);
          expect(size.width).toBeLessThanOrEqual(Math.min(1100, Math.max(PANEL_FLOOR_PX, viewport - 64)));
          expect(size.height).toBeGreaterThanOrEqual(180);
          expect(size.height).toBeLessThanOrEqual(900);
        },
      ),
      { numRuns: 150, seed: 72 },
    );
  });
});
