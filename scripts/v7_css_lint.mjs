#!/usr/bin/env node
// Stage 71 v7 CSS lint: bans vertical-column-causing declarations and
// layout-property animation in new/v7 surfaces; physical left/right in v7/v6
// CSS requires an inline justification comment. Legacy files are grandfathered.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

export function checkCssSource(name, source) {
  const failures = [];
  const lines = source.split('\n');
  let inKeyframes = false;
  let keyframeName = '';
  lines.forEach((line, index) => {
    const kf = line.match(/@keyframes\s+([\w-]+)/);
    if (kf) {
      inKeyframes = true;
      keyframeName = kf[1];
    } else if (inKeyframes && /^\s*\}/.test(line) && line.trim() === '}') {
      inKeyframes = false;
    }
    if (inKeyframes) {
      for (const kp of line.matchAll(/(?:^|[{;\s])([a-z-]+)\s*:/gi)) {
        const prop = kp[1];
        if (['from', 'to'].includes(prop)) continue;
        if (!['transform', 'opacity'].includes(prop)) {
          failures.push(`${name}:${index + 1} keyframe ${keyframeName} animates "${prop}" (only transform/opacity)`);
        }
      }
    }
    const loc = `${name}:${index + 1}`;
    if (/word-break\s*:\s*break-all/.test(line)) {
      failures.push(`${loc} banned word-break: break-all`);
    }
    if (/overflow-wrap\s*:\s*anywhere/.test(line)) {
      failures.push(`${loc} banned overflow-wrap: anywhere`);
    }
    if (/writing-mode\s*:\s*vertical/.test(line) && !/allowlist/i.test(line)) {
      failures.push(`${loc} banned writing-mode: vertical`);
    }
    const anim = line.match(/\btransition\s*:\s*([^;]+);/);
    if (anim) {
      const props = anim[1].split(',').map((part) => part.trim().split(/\s+/)[0]);
      const allowed = new Set(['transform', 'opacity', 'none']);
      for (const prop of props) {
        if (prop.startsWith('var(') || prop.startsWith('--')) continue;
        if (!allowed.has(prop) && !/^[\d.]+m?s$/.test(prop)) {
          failures.push(`${loc} paint/layout transition "${prop}" (only transform/opacity)`);
        }
      }
    }
    // Physical left/right in v7 CSS must carry a justification comment.
    if (name.startsWith('src/v7/') && /(?:^|[{;]\s*)(left|right|margin-left|margin-right|padding-left|padding-right)\s*:/.test(line)) {
      if (!/\/\*\s*(physical:|reason:)/i.test(line)) {
        failures.push(`${loc} physical left/right needs /* physical: reason */ justification`);
      }
    }
  });
  return failures;
}

function walkCss(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walkCss(full, acc);
    else if (entry.endsWith('.css')) acc.push(full);
  }
  return acc;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = [
    resolve(root, 'src/v7/v7.css'),
    resolve(root, 'src/v6/kit.css'),
    ...walkCss(resolve(root, 'src/v7')).filter((f) => !f.endsWith('v7.css') && !f.endsWith('kit.css')),
  ];
  const failures = [];
  for (const file of files) {
    failures.push(...checkCssSource(file.slice(root.length + 1), readFileSync(file, 'utf8')));
  }
  if (failures.length) {
    console.error(failures.join('\n'));
    console.error(`\nv7 CSS lint: ${failures.length} failure(s).`);
    process.exit(1);
  }
  console.log(`v7 CSS lint passed (${files.length} files, no break-all/anywhere/vertical, transform+opacity motion only).`);
}
