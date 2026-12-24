#!/usr/bin/env node
// Stage 67 v6 lightness gates: bundle budgets, lazy chunks, offline-only HTML.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const budgets = JSON.parse(readFileSync(join(root, 'docs/perf-budgets.json'), 'utf8')).v6;
const failures = [];
const check = (ok, message) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${message}`);
  if (!ok) failures.push(message);
};
const dist = join(root, 'dist');
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const assets = readdirSync(join(dist, 'assets'));
const mainMatch = html.match(/assets\/(main-[^"']+\.js)/);
check(Boolean(mainMatch), 'dist/index.html references a main JS bundle');
if (mainMatch) {
  const main = readFileSync(join(dist, 'assets', mainMatch[1]));
  const gzip = gzipSync(main).length;
  check(main.length <= budgets.mainJsRawBytes, `main JS raw ${main.length} B <= ${budgets.mainJsRawBytes} B`);
  check(gzip <= budgets.mainJsGzipBytes, `main JS gzip ${gzip} B <= ${budgets.mainJsGzipBytes} B`);
}
const cssMatch = html.match(/assets\/(main-[^"']+\.css)/);
if (cssMatch) {
  const css = readFileSync(join(dist, 'assets', cssMatch[1]));
  const gzip = gzipSync(css).length;
  check(css.length <= budgets.mainCssRawBytes, `main CSS raw ${css.length} B <= ${budgets.mainCssRawBytes} B`);
  check(gzip <= budgets.mainCssGzipBytes, `main CSS gzip ${gzip} B <= ${budgets.mainCssGzipBytes} B`);
}
const jsChunks = assets.filter((name) => name.endsWith('.js'));
check(jsChunks.length >= budgets.minJsChunks, `JS chunks ${jsChunks.length} >= ${budgets.minJsChunks}`);
check(jsChunks.some((name) => name.startsWith('KitPage')), 'KitPage is a lazy chunk');
check(jsChunks.some((name) => name.startsWith('DebuggerPanel')), 'DebuggerPanel is a lazy chunk');
check(/assets\/KitPage-[^"']+\.js/.test(html) === false, 'lazy KitPage is not preloaded in first HTML');
check(!/(?:src|href)=["']https?:\/\//.test(html), 'no remote scripts/styles in built HTML');
check(!/sk-[A-Za-z0-9]{20,}/.test(html), 'no secret-like tokens in built HTML');
if (failures.length) {
  console.error(`\nv6 perf gate failures: ${failures.length}`);
  process.exit(1);
}
console.log('v6 performance and lightness gates passed.');
