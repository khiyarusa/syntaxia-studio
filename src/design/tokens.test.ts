import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  contrastPairs,
  focusRing,
  iconSizes,
  palette,
  spacing,
  typography,
} from './tokens';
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

  it('publishes one 8px spacing grid, typography scale, icon set and focus ring', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');
    for (const [key, value] of Object.entries(spacing)) {
      expect(css, `--space-${key}`).toContain(`--space-${key}: ${value}`);
      if (key !== 'half') {
        expect(Number.parseInt(value, 10) % 8, `space ${key} on 8px grid`).toBe(0);
      }
    }
    for (const [key, value] of Object.entries(typography)) {
      expect(css, `--text-${key}`).toContain(`--text-${key}: ${value}`);
    }
    for (const [key, value] of Object.entries(iconSizes)) {
      expect(css, `--icon-${key}`).toContain(`--icon-${key}: ${value}px`);
    }
    expect(css).toContain(`--focus-ring: ${focusRing.width} solid var(--color-focus)`);
    expect(css).toContain(`--focus-offset: ${focusRing.offset}`);
  });

  it('keeps app.css on tokens only (no raw palette colors, font sizes or off-grid gaps)', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    expect(css.match(/#[0-9a-fA-F]{6}\b/g) ?? []).toEqual([]);
    expect(css.match(/rgba?\([^)]*\)/g) ?? []).toEqual([]);
    const fontSizes = [...css.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1]!.trim());
    expect(fontSizes.length).toBeGreaterThan(150);
    for (const value of fontSizes) {
      expect(value, `font-size: ${value}`).toContain('var(--text-');
    }
    const gaps = [...css.matchAll(/(?:row-|column-)?gap:\s*([^;]+);/g)].map((m) => m[1]!.trim());
    expect(gaps.length).toBeGreaterThan(100);
    for (const value of gaps) {
      expect(value, `gap: ${value}`).toMatch(/var\(--space-|^0$/);
    }
    const pads = [
      ...css.matchAll(/(?:padding|margin)(?:-[a-z]+)?:\s*([^;]+);/g),
    ].map((m) => m[1]!.trim());
    for (const value of pads) {
      const withoutNegative = value.replace(/-\d+(?:\.\d+)?px/g, '');
      expect(withoutNegative, `spacing: ${value}`).not.toMatch(/(?<![-\w.])\d+(?:\.\d+)?px/);
    }
    expect(css).toContain('outline: var(--focus-ring)');
    expect(css).toContain('outline-offset: var(--focus-offset)');
  });
});
