import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  MAX_PAN,
  MAX_ZOOM,
  MIN_ZOOM,
  fitViewport,
  makeViewport,
  minimapPan,
  panViewport,
  viewportTransform,
  zoomViewport,
} from './viewport';

describe('v7 viewport invariants', () => {
  it('clamps zoom to 25–400% and pan to finite bounds', () => {
    expect(makeViewport(0.01).zoom).toBe(MIN_ZOOM);
    expect(makeViewport(99).zoom).toBe(MAX_ZOOM);
    expect(makeViewport(1, NaN, Infinity).panX).toBe(0);
    expect(makeViewport(1, 99999, -99999)).toEqual({ zoom: 1, panX: MAX_PAN, panY: -MAX_PAN });
  });

  it('fit recovers all content at 100% with zero pan', () => {
    const fit = fitViewport();
    expect(fit).toEqual({ zoom: 1, panX: 0, panY: 0 });
    expect(viewportTransform(fit)).toContain('scale(1)');
  });

  it('property: random pan/zoom sequences stay clamped and fit always recovers', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.record({ kind: fc.constant('zoom' as const), dir: fc.constantFrom(1 as const, -1 as const) }),
            fc.record({
              kind: fc.constant('pan' as const),
              dx: fc.integer({ min: -2000, max: 2000 }),
              dy: fc.integer({ min: -2000, max: 2000 }),
            }),
            fc.record({ kind: fc.constant('fit' as const) }),
            fc.record({
              kind: fc.constant('map' as const),
              x: fc.double({ min: -1, max: 2, noNaN: true }),
              y: fc.double({ min: -1, max: 2, noNaN: true }),
            }),
          ),
          { minLength: 1, maxLength: 50 },
        ),
        (ops) => {
          let vp = makeViewport();
          for (const op of ops) {
            if (op.kind === 'zoom') vp = zoomViewport(vp, op.dir);
            else if (op.kind === 'pan') vp = panViewport(vp, op.dx, op.dy);
            else if (op.kind === 'fit') vp = fitViewport();
            else vp = makeViewport(vp.zoom, ...Object.values(minimapPan(op.x, op.y, 4000)) as [number, number]);
            expect(Number.isFinite(vp.zoom)).toBe(true);
            expect(vp.zoom).toBeGreaterThanOrEqual(MIN_ZOOM);
            expect(vp.zoom).toBeLessThanOrEqual(MAX_ZOOM);
            expect(Math.abs(vp.panX)).toBeLessThanOrEqual(MAX_PAN);
            expect(Math.abs(vp.panY)).toBeLessThanOrEqual(MAX_PAN);
          }
          expect(fitViewport()).toEqual({ zoom: 1, panX: 0, panY: 0 });
        },
      ),
      { numRuns: 120, seed: 73 },
    );
  });
});
