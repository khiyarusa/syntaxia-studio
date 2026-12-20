import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastPairs, palette } from './tokens';
import { contrastRatio, hexToRgb, meetsWcagAA } from './contrast';

describe('white & gold design tokens', () => {
  it('parses hex colors and computes known contrast ratios', () => {
    expect(hexToRgb('#FFFFFF')).toEqual({ r: 255, g: 255, b: 255 });
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 1);
    expect(contrastRatio('#2B2620', '#FFFDF7')).toBeGreaterThan(14);
    expect(meetsWcagAA('#2B2620', '#FFFDF7')).toBe(true);
    expect(meetsWcagAA('#D4A017', '#FFFDF7')).toBe(false); // decorative gold, not body text
  });

  it('every semantic text pair meets WCAG AA (>= 4.5:1)', () => {
    for (const pair of contrastPairs) {
      const ratio = contrastRatio(pair.foreground, pair.background);
      expect(ratio, `${pair.name}: ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(
        pair.minimum,
      );
    }
  });

  it('keeps tokens.css in sync with the TypeScript palette', () => {
    const cssPath = resolve(process.cwd(), 'src/styles/tokens.css');
    const css = readFileSync(cssPath, 'utf8').toLowerCase();
    for (const [name, value] of Object.entries(palette)) {
      expect(css, `missing palette value ${name}=${value}`).toContain(
        value.toLowerCase(),
      );
    }
  });

  it('defines the documented radii and motion spring', () => {
    const cssPath = resolve(process.cwd(), 'src/styles/tokens.css');
    const css = readFileSync(cssPath, 'utf8');
    expect(css).toContain('--radius-card: 20px');
    expect(css).toContain('--radius-button: 999px');
    expect(css).toContain('--radius-block: 14px');
    expect(css).toContain('220ms cubic-bezier(0.34, 1.56, 0.64, 1)');
  });
});
