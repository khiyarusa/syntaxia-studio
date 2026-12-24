import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  TIP_CATALOGUE,
  createTipsState,
  dismissTip,
  offerTip,
  readTips,
  saveTips,
  tipText,
  type TipTrigger,
} from './tips';

const TRIGGERS: TipTrigger[] = [
  'first-empty-canvas',
  'first-block',
  'first-keyword',
  'first-error',
  'first-run',
  'first-export',
];

describe('v7 contextual tips engine', () => {
  it('catalogue has fa/en parity and every string <= 90 chars', () => {
    for (const tip of TIP_CATALOGUE) {
      expect(tip.en.trim().length).toBeGreaterThan(0);
      expect(tip.fa.trim().length).toBeGreaterThan(0);
      expect(tip.en.length, `${tip.id} en`).toBeLessThanOrEqual(90);
      expect(tip.fa.length, `${tip.id} fa`).toBeLessThanOrEqual(90);
      expect(tipText(tip, 'en')).toBe(tip.en);
      expect(tipText(tip, 'fa')).toBe(tip.fa);
    }
  });

  it('one dismiss hides; second dismiss is permanent and persists across reload', () => {
    let state = createTipsState();
    state = offerTip(state, 'first-empty-canvas');
    expect(state.active).toBe('first-empty-canvas');
    state = dismissTip(state);
    expect(state.active).toBeNull();
    expect(state.seen).toEqual([]);
    state = offerTip(state, 'first-empty-canvas');
    expect(state.active).toBe('first-empty-canvas');
    state = dismissTip(state);
    expect(state.seen).toContain('first-empty-canvas');
    state = offerTip(state, 'first-empty-canvas');
    expect(state.active).toBeNull();

    window.localStorage.clear();
    saveTips('test.tips', state);
    const reloaded = readTips('test.tips');
    expect(reloaded.seen).toContain('first-empty-canvas');
    expect(offerTip(reloaded, 'first-empty-canvas').active).toBeNull();
  });

  it('property: random trigger/dismiss sequences keep <=1 active tip and never refire seen tips', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.record({ kind: fc.constant('offer' as const), id: fc.constantFrom(...TRIGGERS) }),
            fc.record({ kind: fc.constant('dismiss' as const), permanent: fc.boolean() }),
          ),
          { minLength: 1, maxLength: 40 },
        ),
        (actions) => {
          let state = createTipsState();
          for (const action of actions) {
            if (action.kind === 'offer') {
              const wasSeen = state.seen.includes(action.id);
              const before = state.active;
              state = offerTip(state, action.id);
              if (wasSeen) expect(state.active).toBe(before);
              else if (before === null) expect(state.active).toBe(action.id);
              else expect(state.active).toBe(before);
            } else {
              state = dismissTip(state, action.permanent);
            }
            expect(state.active === null || typeof state.active === 'string').toBe(true);
            expect(new Set(state.seen).size).toBe(state.seen.length);
          }
          // Dismissed-permanent / seen tips never become active again.
          for (const id of state.seen) {
            expect(offerTip({ ...state, active: null }, id).active).toBeNull();
          }
        },
      ),
      { numRuns: 120, seed: 72 },
    );
  });
});
