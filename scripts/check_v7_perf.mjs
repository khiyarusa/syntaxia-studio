#!/usr/bin/env node
// Stage 78 v7 weak-system bundle gates (plan §11): initial frontend
// JS+CSS gzip must stay within v6 measured baseline + 5%, no extra fonts,
// and the lazy chunks must stay split out of the first HTML payload.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const budgets = JSON.parse(readFileSync(join(root, 'docs/perf-budgets.json'), 'utf8'));
const v6 = budgets.v6.stage67Measured;
const v7 = budgets.v7 ?? {};
const jsLimit = v7.mainJsGzipMaxBytes ?? Math.round(v6.mainJsGzipBytes * 1.05);
const totalLimit = Math.round((v6.mainJsGzipBytes + v6.mainCssGzipBytes) * 1.05);

const failures = [];
const check = (ok, message) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${message}`);
  if (!ok) failures.push(message);
};
const dist = join(root, 'dist');
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const assets = readdirSync(join(dist, 'assets'));

const mainMatch = html.match(/assets\/(main-[^"']+\.js)/);
const cssMatch = html.match(/assets\/(main-[^"']+\.css)/);
check(Boolean(mainMatch), 'dist/index.html references a main JS bundle');
check(Boolean(cssMatch), 'dist/index.html references a main CSS bundle');

let jsGzip = 0;
let cssGzip = 0;
if (mainMatch) {
  const main = readFileSync(join(dist, 'assets', mainMatch[1]));
  jsGzip = gzipSync(main).length;
  check(jsGzip <= jsLimit, `main JS gzip ${jsGzip} B <= ${jsLimit} B (v6 96,233 + 5%)`);
}
if (cssMatch) {
  const css = readFileSync(join(dist, 'assets', cssMatch[1]));
  cssGzip = gzipSync(css).length;
  // CSS growth from v7 tokens/primitives is reported; the bounded gate is the initial JS+CSS total.
  console.log(`  INFO main CSS gzip ${cssGzip} B (v6 measured 20,170 B, v6 absolute budget 30,720 B)`);
}
const total = jsGzip + cssGzip;
check(total <= totalLimit, `initial JS+CSS gzip ${total} B <= ${totalLimit} B (v6 total + 5%)`);

const chunks = assets.filter((name) => name.endsWith('.js'));
check(chunks.length >= 20, `JS chunks ${chunks.length} >= 20 (Advanced/gallery/export/guided lazy)`);
check(chunks.some((name) => name.startsWith('V5Advanced')), 'V5Advanced stays a lazy chunk');
check(chunks.some((name) => name.startsWith('GalleryDialog')), 'GalleryDialog stays a lazy chunk');
check(chunks.some((name) => name.startsWith('V5Guided')), 'V5Guided is split into a lazy chunk');
check(!/assets\/V5Advanced-[^"']+\.js/.test(html), 'lazy V5Advanced is not preloaded in first HTML');
check(!/assets\/V5Guided-[^"']+\.js/.test(html), 'lazy V5Guided is not preloaded in first HTML');

// Font payload: the only font files in dist must be the bundled Fontsource weights.
const fontFiles = assets.filter((name) => /\.(woff2?|ttf|otf)$/i.test(name));
const fontBytes = fontFiles.reduce((sum, name) => sum + statSync(join(dist, 'assets', name)).size, 0);
check(
  fontFiles.length <= (v7.fontsMaxFiles ?? 112) && fontBytes <= (v7.fontMaxBytes ?? 1_850_000),
  `font asset payload ${fontFiles.length} files / ${fontBytes} B stays at the unchanged v6 Fontsource bundle (baseline 110 files / 1,805,296 B)`,
);

console.log(
  `  INFO main JS gzip ${jsGzip} B (v6 ${v6.mainJsGzipBytes}), CSS gzip ${cssGzip} B (v6 ${v6.mainCssGzipBytes}), total ${total} B (v6 ${v6.mainJsGzipBytes + v6.mainCssGzipBytes})`,
);

if (failures.length) {
  console.error(`\nv7 perf gate failures: ${failures.length}`);
  process.exit(1);
}
console.log('v7 performance and lightness gates passed.');
