#!/usr/bin/env node
// Stage 71 contrast script: verifies WCAG AA for every v7/v6 text token pair in
// light and dark themes. Fails CI on any pair below threshold.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const css = readFileSync(resolve(root, 'src/styles/tokens.css'), 'utf8');

function hex(value) {
  const v = value.trim().replace('#', '');
  const full = v.length === 3 ? v.split('').map((c) => c + c).join('') : v;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}
function luminance(rgb) {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const la = luminance(hex(a));
  const lb = luminance(hex(b));
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return Math.round(((light + 0.05) / (dark + 0.05)) * 100) / 100;
}

// Resolve palette + semantic aliases without a browser.
const variables = {};
for (const m of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
  const [, name, rawValue] = m;
  const value = rawValue.trim();
  if (value.startsWith('#')) variables[name] = value;
}
function resolveVar(name, depth = 0) {
  const value = variables[name];
  if (!value) return null;
  if (value.startsWith('#')) return value;
  const ref = value.match(/^var\((--[a-z0-9-]+)\)$/);
  if (ref && depth < 6) return resolveVar(ref[1], depth + 1);
  return null;
}

const pairs = [
  // [label, foreground token, background token, minimum ratio]
  ['light body text', '--v7-ink', '--v7-paper', 4.5],
  ['light muted text', '--v7-ink-muted', '--v7-paper', 4.5],
  ['light gold action text', '--v7-gold-deep', '--v7-paper', 4.5],
  ['light gold on wash', '--v7-gold-deep', '--v7-gold-wash', 4.5],
  ['light error text', '--v7-error', '--v7-paper', 4.5],
  ['light success text', '--v7-success', '--v7-paper', 4.5],
  ['light warning text', '--v7-warning', '--v7-paper', 4.5],
  ['light button ink on gold', '--v7-paper-raised', '--v7-gold-deep', 4.5],
  ['dark body text', '--v7-night-text', '--v7-night-bg', 4.5],
  ['dark muted text', '--v7-night-muted', '--v7-night-bg', 4.5],
  ['dark gold on night', '--v7-night-gold', '--v7-night-bg', 4.5],
  ['dark gold on raised', '--v7-night-gold', '--v7-night-raised', 4.5],
  ['dark button ink on gold', '--v7-night-bg', '--v7-night-gold', 4.5],
  ['legacy light text', '--charcoal', '--white', 4.5],
  ['legacy dark text', '--cream', '--espresso', 4.5],
  ['legacy dark muted', '--cream-muted', '--espresso', 4.5],
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const failures = [];
  console.log('| Pair | Ratio | Minimum | Verdict |');
  console.log('|---|---|---|---|');
  for (const [label, fg, bg, min] of pairs) {
    const a = resolveVar(fg);
    const b = resolveVar(bg);
    if (!a || !b) {
      failures.push(`${label}: unresolved token ${!a ? fg : bg}`);
      continue;
    }
    const ratio = contrast(a, b);
    const ok = ratio >= min;
    if (!ok) failures.push(`${label}: ${ratio} < ${min}`);
    console.log(`| ${label} | ${ratio}:1 | ${min}:1 | ${ok ? 'pass' : 'FAIL'} |`);
  }
  if (failures.length) {
    console.error('\nContrast failures:\n' + failures.join('\n'));
    process.exit(1);
  }
  console.log(`\nv7 contrast: ${pairs.length} pairs passed in light + dark.`);
}
