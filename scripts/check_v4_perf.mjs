#!/usr/bin/env node
// Stage 47 CI performance/size budgets for the built frontend.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const budgets = JSON.parse(readFileSync(join(root, 'docs/perf-budgets.json'), 'utf8'));
const failures = [];
const check = (ok, message) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${message}`);
  if (!ok) failures.push(message);
};

const dist = join(root, 'dist');
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const mainMatch = html.match(/assets\/(main-[^"']+\.js)/);
check(Boolean(mainMatch), 'dist/index.html references a main JS bundle');
if (mainMatch) {
  const main = readFileSync(join(dist, 'assets', mainMatch[1]));
  const gzip = gzipSync(main).length;
  check(main.length <= budgets.mainJsRawBytes, `main JS raw ${main.length} B <= ${budgets.mainJsRawBytes} B`);
  check(gzip <= budgets.mainJsGzipBytes, `main JS gzip ${gzip} B <= ${budgets.mainJsGzipBytes} B`);
}
const assets = readdirSync(join(dist, 'assets'));
const chunks = assets.filter((name) => name.endsWith('.js'));
check(chunks.length >= 15, `lazy chunks split (${chunks.length} JS chunks, need >= 15)`);
const htmlBytes = statSync(join(dist, 'index.html')).size;
check(htmlBytes < 8192, `index.html ${htmlBytes} B < 8 KB`);
const remote = /(?:src|href)=["']https?:\/\//.test(html);
check(!remote, 'no remote scripts or styles in built HTML');

if (failures.length > 0) {
  console.error(`\nv4 perf budget failures: ${failures.length}`);
  process.exit(1);
}
console.log('v4 perf/size budgets passed.');
