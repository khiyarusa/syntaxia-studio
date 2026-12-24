import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  blockCategories,
  contrastPairs,
  elevation,
  focusRing,
  iconSizes,
  motion,
  palette,
  radius,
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

  it('defines the documented v6 radii, elevations and motion tokens', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');
    const v6 = css.slice(css.indexOf('v6 Design System 4.0'));
    for (const value of Object.values(radius)) {
      expect(v6, `radius ${value}`).toContain(value);
    }
    expect(v6).toContain('--radius-card: 20px');
    expect(v6).toContain('--radius-block: 20px');
    expect(v6).toContain('--radius-input: 16px');
    expect(v6).toContain('--radius-card-lg: 28px');
    expect(v6).toContain('--radius-button: 999px');
    for (const value of Object.values(elevation)) expect(v6).toContain(value);
    expect(v6).toContain(`--motion-micro: ${motion.micro}`);
    expect(v6).toContain(`--motion-standard: ${motion.standard}`);
    expect(v6).toContain(`--motion-expressive: ${motion.expressive}`);
    expect(v6).toContain(`--motion-spring: ${motion.spring}`);
    expect(v6).toContain(`--motion-celebrate: ${motion.celebrate}`);
    expect(v6).toContain(`--motion-nudge: ${motion.nudge}`);
    expect(v6).toContain(`--motion-idle: ${motion.idle}`);
    expect(v6).toContain(`--motion-shimmer: ${motion.shimmer}`);
  });

  it('publishes the v6 spacing scale, typography scale, icon set and focus ring', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');
    const v6 = css.slice(css.indexOf('v6 Design System 4.0'));
    const allowedSpace = new Set(['4px', '8px', '12px', '16px', '24px', '32px', '48px']);
    for (const [key, value] of Object.entries(spacing)) {
      expect(v6, `--space-${key}`).toContain(`--space-${key}: ${value}`);
      expect(allowedSpace.has(value), `space ${key}=${value} on v6 scale`).toBe(true);
    }
    for (const [key, value] of Object.entries(typography)) {
      expect(v6, `--text-${key}`).toContain(`--text-${key}: ${value}`);
    }
    expect(new Set(Object.values(typography))).toEqual(
      new Set(['0.75rem', '0.875rem', '1rem', '1.25rem', '1.75rem', '2.5rem']),
    );
    for (const [key, value] of Object.entries(iconSizes)) {
      expect(css, `--icon-${key}`).toContain(`--icon-${key}: ${value}px`);
    }
    expect(css).toContain(`--focus-ring: ${focusRing.width} solid var(--color-focus)`);
    expect(css).toContain(`--focus-offset: ${focusRing.offset}`);
  });

  it('keeps the 8 block category colours distinguishable pairwise under simulated colour blindness', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');
    const entries = Object.entries(blockCategories);
    expect(entries).toHaveLength(8);
    const matrices: Record<string, number[][]> = {
      normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
      protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
      deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
      tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
    };
    const simulate = (hex: string, matrix: number[][]) => {
      const { r, g, b } = hexToRgb(hex);
      return matrix.map((row) =>
        Math.max(0, Math.min(255, row[0] * r + row[1] * g + row[2] * b)),
      );
    };
    for (const [kind, matrix] of Object.entries(matrices)) {
      for (let i = 0; i < entries.length; i += 1) {
        for (let j = i + 1; j < entries.length; j += 1) {
          const a = simulate(entries[i][1], matrix);
          const b = simulate(entries[j][1], matrix);
          const distance = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
          expect(
            distance,
            `${kind}: ${entries[i][0]} vs ${entries[j][0]} distance ${distance.toFixed(1)}`,
          ).toBeGreaterThanOrEqual(30);
        }
      }
    }
    for (const [kind, value] of entries) {
      expect(css, `token for block ${kind}`).toContain(value.toLowerCase());
    }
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
