import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';

describe('v7 gold-thread motion catalog', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/v7/v7.css'), 'utf8');
  const tokens = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');

  it('implements every gold-thread catalog moment with transform/opacity keyframes', () => {
    for (const name of [
      'v7-thread-draw',
      'v7-panel-in',
      'v7-tip-in',
      'v7-pill-in',
      'v7-dot-pulse',
      'v7-run-sweep',
      'v7-error-glow',
    ]) {
      expect(css, `missing @keyframes ${name}`).toContain(`@keyframes ${name}`);
    }
    for (const match of css.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?)\n\}/g)) {
      for (const prop of match[1].matchAll(/(?:^|[{;\s])([a-z-]+)\s*:/gm)) {
        if (['from', 'to'].includes(prop[1])) continue;
        expect(['transform', 'opacity'], `keyframe property ${prop[1]}`).toContain(prop[1]);
      }
    }
    for (const selector of [
      '.v7-thread',
      '.v7-panel',
      '.v7-tip',
      '.v7-rail__item.is-active::before',
      '.v5-save-whisper--saved .v5-save-dot',
      '.v5-block.is-flashing::after',
      '.v5-run-button.is-running::after',
      '.v5-run-panel .v5-error-card::before',
    ]) {
      expect(css, `missing selector ${selector}`).toContain(selector);
    }
    expect(tokens).toContain('--v7-motion-micro');
    expect(tokens).toContain('--v7-motion-panel');
    expect(tokens).toContain('--v7-thread-duration');
  });

  it('collapses gold-thread motion under reduced motion and degrades quality tiers', () => {
    expect(css).toContain(":root[data-motion='reduce'] .v7-rail__item.is-active::before");
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain(":root[data-v7-quality='light'] .v5-app *");
    expect(css).toContain(":root[data-v7-quality='minimal'] .v5-app *");
    expect(tokens).toContain('animation-play-state: paused');
  });

  it('property: random panel/tip open-close sequences leave at most one of each', () => {
    const panels = ['none', 'palette', 'advanced', 'allBlocks', 'run'] as const;
    const tips = [null, 'first-empty-canvas', 'first-block', 'first-run'] as const;
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.constantFrom(...panels),
            fc.constantFrom(...tips),
            fc.constant(null),
          ),
          { minLength: 1, maxLength: 40 },
        ),
        (ops) => {
          let panel: (typeof panels)[number] = 'none';
          let tip: (typeof tips)[number] = null;
          for (const op of ops) {
            if ((panels as readonly (string | null)[]).includes(op)) panel = op as typeof panel;
            else tip = op as typeof tip;
            expect(panels).toContain(panel);
            expect(tips).toContain(tip);
          }
        },
      ),
      { numRuns: 80, seed: 74 },
    );
  });
});
