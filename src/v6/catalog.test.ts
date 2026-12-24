import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('stage 63 animation catalog regression guard', () => {
  const v5 = readFileSync(resolve(process.cwd(), 'src/styles/v5.css'), 'utf8');
  const kit = readFileSync(resolve(process.cwd(), 'src/v6/kit.css'), 'utf8');
  const all = `${v5}\n${kit}`;

  it('ships every catalog motion family with transform/opacity keyframes', () => {
    const requiredKeyframes = [
      'v5-rise-in',
      'v5-ring-pulse',
      'v5-run-breathe',
      'v5-tray-in',
      'v5-tray-block-in',
      'v5-snap-flash',
      'v5-guilty-ring',
      'v5-dot-pulse',
      'v5-check-pop',
      'v5-row-in',
      'v5-line-in',
      'v5-toast-in',
      'v5-step-in',
      'v5-step-in-rtl',
      'v5-panel-spring',
      'v5-focus-in',
      'v5-ui-fade',
      'v5-skeleton-shimmer',
      'v5-block-flash',
      'v5-shake',
      'v5-squash',
      'v5-nudge',
      'v6-panel-in',
      'v6-toast-in',
      'v6-confetti-burst',
      'v6-blink',
      'v6-jump',
      'v6-shimmer',
      'v6-shake',
    ];
    for (const name of requiredKeyframes) {
      expect(all, `missing @keyframes ${name}`).toContain(`@keyframes ${name}`);
    }
  });

  it('wires catalog selectors for every interactive family', () => {
    for (const selector of [
      '.v5-home-card',
      '.v5-app .btn-primary',
      '.v5-app .btn-secondary',
      '.v5-run-button',
      '.v5-floating',
      '.v5-tray',
      '.v5-tray-block',
      '.v5-block.is-dropping',
      '.v5-block.is-guilty',
      '.v5-board.is-dragover',
      '.v5-toast',
      '.v5-save-whisper--saving',
      '.v5-save-whisper--saved',
      '.v5-guided',
      '.v5-guide-body',
      '.v5-block.is-flashing',
      '.v5-home-skeleton__card',
      '.v5-studio.is-focus',
      '.v5-app.is-crossfade',
      '.v6-toggle__thumb',
      '.v6-segmented__thumb',
      '.v6-slider__bubble',
      '.v6-mascot--idle .v6-mascot__eyes',
      '.v6-mascot--celebrate .v6-mascot__body',
      '.v6-confetti__piece',
    ]) {
      expect(all, `missing selector ${selector}`).toContain(selector);
    }
  });

  it('honours prefers-reduced-motion and in-app reduce in both default stylesheets', () => {
    expect(v5).toContain('@media (prefers-reduced-motion: reduce)');
    expect(kit).toContain('@media (prefers-reduced-motion: reduce)');
    const tokens = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');
    expect(tokens).toContain(":root[data-motion='reduce']");
    expect(tokens).toContain(":root[data-motion='lite']");
    expect(tokens).toContain(":root[data-hidden='true']");
  });
});
