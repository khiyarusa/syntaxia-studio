#!/usr/bin/env node
// Stage 41 design-token lint: screens may only use palette tokens.
// - app.css must not contain raw hex/rgb/hsl colors (must use semantic tokens).
// - TSX/TS UI files may only use exact palette hex values from design/tokens.ts.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const failures = [];
const allowIllustration = new Set(['Confetti.tsx', 'Mascot.tsx', 'BrandMark.tsx']);

function fail(message) {
  failures.push(message);
  console.error(`FAIL ${message}`);
}

const tokensSource = readFileSync(join(root, 'src/design/tokens.ts'), 'utf8');
const paletteBlock = tokensSource.slice(
  tokensSource.indexOf('export const palette'),
  tokensSource.indexOf('} as const;', tokensSource.indexOf('export const palette')),
);
const palette = new Set(
  [...paletteBlock.matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0].toUpperCase()),
);

const tokensCss = readFileSync(join(root, 'src/styles/tokens.css'), 'utf8');
const localProps = new Set(['--confetti-color', '--duration', '--delay', '--drift', '--rotate', '--v5-topbar-h', '--seg-index', '--piece']);
const css = readFileSync(join(root, 'src/styles/app.css'), 'utf8');
for (const cssFile of ['src/styles/app.css', 'src/styles/v5.css', 'src/v6/kit.css', 'src/v7/v7.css']) {
  const cssSource = readFileSync(join(root, cssFile), 'utf8');
  const cssColors = cssSource.match(/(?:#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\))/g) ?? [];
  if (cssColors.length > 0) {
    fail(`${cssFile} uses raw colors: ${cssColors.slice(0, 8).join(', ')}`);
  }
  const offVars = [...cssSource.matchAll(/var\((--[a-z0-9-]+)\)/g)]
    .map((m) => m[1])
    .filter((name) => !tokensSource.includes(name.slice(2)) && !tokensCss.includes(name) && !localProps.has(name));
  if (offVars.length > 0) {
    fail(`${cssFile} references undefined tokens: ${[...new Set(offVars)].slice(0, 8).join(', ')}`);
  }
}
const offTokenVars = [...css.matchAll(/var\((--[a-z0-9-]+)\)/g)]
  .map((m) => m[1])
  .filter((name) => !tokensSource.includes(name.slice(2)) && !tokensCss.includes(name) && !localProps.has(name));
if (offTokenVars.length > 0) {
  fail(`src/styles/app.css references undefined tokens: ${[...new Set(offTokenVars)].slice(0, 8).join(', ')}`);
}

// Stage 61 v6 design-system 4.0 guard: v5/v6 default surfaces may not use
// magic spacing/radius/font-size values outside the token scale.
for (const cssFile of ['src/styles/v5.css', 'src/v6/kit.css']) {
  const cssSource = readFileSync(join(root, cssFile), 'utf8');
  const lines = cssSource.split('\n');
  lines.forEach((line, index) => {
    if (line.trim().startsWith('--') || line.trim().startsWith('/*')) return;
    if (line.includes('sr-only') || line.includes('clip:')) return;
    const prop = line.match(/^\s*(gap|row-gap|column-gap|border-radius|font-size|font-family|padding|padding-[a-z]+|margin|margin-[a-z]+)\s*:\s*([^;]+);/);
    if (!prop) return;
    const value = prop[2];
    if (prop[1].startsWith('margin') && /^-1px$/.test(value.trim())) return;
    if (/\d+(?:\.\d+)?px/.test(value) && !/var\(--/.test(value) && !/^0$/.test(value.trim())) {
      fail(`${cssFile}:${index + 1} magic ${prop[1]} value: ${value}`);
    }
  });
}

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full);
    else if (/\.(tsx|ts)$/.test(entry) && !/\.test\./.test(entry)) {
      if (allowIllustration.has(entry)) continue;
      const source = readFileSync(full, 'utf8');
      for (const match of source.matchAll(/#[0-9a-fA-F]{6}\b/g)) {
        if (!palette.has(match[0].toUpperCase())) {
          fail(`${full.slice(root.length + 1)} uses off-token color ${match[0]}`);
        }
      }
    }
  }
}
walk(join(root, 'src'));

if (failures.length > 0) {
  console.error(`\n${failures.length} design-token lint failure(s).`);
  process.exit(1);
}
console.log(`Design-token lint passed (${palette.size} palette colors, app.css token-only).`);
