#!/usr/bin/env node
// Stage 57: real measurements of the v5 production build on this machine.
import { chromium } from '@playwright/test';
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const URL = process.env.V5_URL || 'http://127.0.0.1:4176';
const root = resolve(import.meta.dirname, '..');

function memoryTree(rootPid) {
  const out = execSync('ps -eo pid,ppid,comm', { encoding: 'utf8' });
  const rows = out
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => {
      const match = line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/);
      return match
        ? { pid: Number(match[1]), ppid: Number(match[2]), comm: match[3] }
        : null;
    })
    .filter(Boolean);
  const descendants = new Set([rootPid]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const row of rows) {
      if (descendants.has(row.ppid) && !descendants.has(row.pid)) {
        descendants.add(row.pid);
        changed = true;
      }
    }
  }
  let rssKb = 0;
  let pssKb = 0;
  for (const row of rows) {
    if (!descendants.has(row.pid) || !/chrom/i.test(row.comm)) continue;
    try {
      const rollup = readFileSync(`/proc/${row.pid}/smaps_rollup`, 'utf8');
      rssKb += Number(rollup.match(/^Rss:\s+(\d+)/m)?.[1] ?? 0);
      pssKb += Number(rollup.match(/^Pss:\s+(\d+)/m)?.[1] ?? 0);
    } catch {
      // A short-lived browser helper may exit between ps and reading smaps.
    }
  }
  return { rssKb, pssKb };
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
const page = await context.newPage();
const coldStarts = [];
for (let i = 0; i < 5; i += 1) {
  await page.goto('about:blank');
  const started = Date.now();
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.locator('.v5-home-card').first().waitFor({ state: 'visible' });
  coldStarts.push(Date.now() - started);
}

const client = await context.newCDPSession(page);
await client.send('Performance.enable');
const perfMetrics = async () =>
  Object.fromEntries((await client.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
const idle = await perfMetrics();
const idleMemory = memoryTree(process.pid);
const dom = await client.send('Memory.getDOMCounters');

// Studio interaction metrics
await page.locator('.v5-home-card').first().click();
await page.getByRole('button', { name: 'Skip guide' }).click();
await page.locator('.v5-studio').waitFor();
const interactionSamples = [];
for (let i = 0; i < 5; i += 1) {
  const ms = await page.evaluate(async () => {
    const before = document.querySelectorAll('.v5-block').length;
    const button = document.querySelector('.v5-tray-block');
    const started = performance.now();
    let updated = 0;
    const observer = new MutationObserver(() => {
      if (!updated && document.querySelectorAll('.v5-block').length > before) {
        updated = performance.now() - started;
        observer.disconnect();
      }
    });
    observer.observe(document.querySelector('.v5-board'), { childList: true, subtree: true });
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    observer.disconnect();
    return updated || performance.now() - started;
  });
  interactionSamples.push(ms);
}
const paletteSamples = [];
for (let i = 0; i < 3; i += 1) {
  const ms = await page.evaluate(async () => {
    const started = performance.now();
    let updated = 0;
    const observer = new MutationObserver(() => {
      if (!updated && document.querySelector('.v5-palette-panel')) {
        updated = performance.now() - started;
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    observer.disconnect();
    const elapsed = updated || performance.now() - started;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    return elapsed;
  });
  paletteSamples.push(ms);
  await page.waitForTimeout(50);
}
const runSamples = [];
for (let i = 0; i < 3; i += 1) {
  const started = Date.now();
  await page.getByRole('button', { name: '▶ Run' }).click();
  await page.locator('.v5-output, .v5-error-card').first().waitFor();
  runSamples.push(Date.now() - started);
  await page.keyboard.press('Escape');
}
const loaded = await perfMetrics();

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};
const html = readFileSync(resolve(root, 'dist/index.html'), 'utf8');
const mainMatch = html.match(/assets\/(main-[^"']+\.js)/);
const main = mainMatch ? readFileSync(resolve(root, 'dist/assets', mainMatch[1])) : Buffer.alloc(0);
const cssMatch = html.match(/assets\/(main-[^"']+\.css)/);
const css = cssMatch ? readFileSync(resolve(root, 'dist/assets', cssMatch[1])) : Buffer.alloc(0);
const assets = readdirSync(resolve(root, 'dist/assets'));
const jsChunks = assets.filter((name) => name.endsWith('.js'));

const report = {
  generatedAt: new Date().toISOString(),
  method: {
    url: URL,
    browser: 'Playwright Chromium headless, 1280x800, no throttling',
    coldStart: 'about:blank -> goto production preview -> .v5-home-card visible (interactive canvas), 5 runs',
    idleHeap: 'CDP Performance.getMetrics JSHeapUsedSize after cold load (renderer heap, not full OS RAM)',
    processMemory: 'Chromium process-tree PSS (proportional unique physical memory) and summed RSS at idle; PSS is the RAM budget number',
    interaction: 'tray block click -> block committed to DOM (MutationObserver + next task), median of 5',
    palette: 'Ctrl+K -> palette panel committed to DOM (MutationObserver + next task), median of 3',
    run: 'click top-bar Run -> output/error panel visible, median of 3',
    bundle: 'main JS/CSS entry from dist/index.html',
  },
  coldStartMs: { samples: coldStarts, median: median(coldStarts), max: Math.max(...coldStarts), budget: 1500 },
  idleHeapMb: Math.round((idle.JSHeapUsedSize / 1048576) * 10) / 10,
  idleHeapBudgetMb: 250,
  loadedHeapMb: Math.round((loaded.JSHeapUsedSize / 1048576) * 10) / 10,
  idleChromiumTreePssMb: Math.round((idleMemory.pssKb / 1024) * 10) / 10,
  idleChromiumTreeRssSummedMb: Math.round((idleMemory.rssKb / 1024) * 10) / 10,
  dom: { nodes: dom.nodes, documents: dom.documents, jsEventListeners: dom.jsEventListeners },
  interactionMs: { samples: interactionSamples, median: median(interactionSamples), budget: 50 },
  paletteMs: { samples: paletteSamples, median: median(paletteSamples), budget: 50 },
  runToOutputMs: { samples: runSamples, median: median(runSamples), budget: 900 },
  bundle: {
    mainJsRawBytes: main.length,
    mainJsGzipBytes: gzipSync(main).length,
    mainCssRawBytes: css.length,
    mainCssGzipBytes: gzipSync(css).length,
    jsChunks: jsChunks.length,
  },
};
console.log(JSON.stringify(report, null, 2));
await browser.close();
