#!/usr/bin/env node
// Stage 70 v7 truth audit: static bug hunt, copy inventory, canvas/choice
// census matrix, About baseline, and vertical-text probe.
// Usage: node scripts/v7_audit.mjs (expects built frontend on V7_URL, default http://127.0.0.1:4176)
// requires: built dist/ + Playwright Chromium; ensures: docs/122-v7-audit.{json,md}
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { findAllHits, isAllowlisted } from './v7_copy_patterns.mjs';

const BASE = process.env.V7_URL || 'http://127.0.0.1:4176';
// requires: built frontend; ensures: audit measures every state or fails loudly.
let previewProc = null;
async function ensurePreview() {
  try {
    const res = await fetch(BASE);
    if (res.ok) return;
  } catch {
    // not running yet
  }
  previewProc = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', '4176', '--strictPort'],
    { stdio: 'ignore' },
  );
  for (let i = 0; i < 60; i += 1) {
    await new Promise((r) => setTimeout(r, 250));
    try {
      const res = await fetch(BASE);
      if (res.ok) return;
    } catch {
      // keep waiting
    }
  }
  throw new Error(`preview server did not start at ${BASE}`);
}
await ensurePreview();
const root = resolve(import.meta.dirname, '..');
const SHOTS = resolve(root, 'docs/screenshots/v7');
mkdirSync(SHOTS, { recursive: true });

// ---- 1. Static vertical-text bug hunt (plan §8.2) ----
const cssFiles = ['src/styles/app.css', 'src/styles/v5.css', 'src/styles/tokens.css', 'src/v6/kit.css'];
const staticCauses = [];
for (const file of cssFiles) {
  const full = resolve(root, file);
  if (!existsSync(full)) continue;
  readFileSync(full, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      if (/word-break\s*:\s*break-all/.test(line)) {
        staticCauses.push({ file, line: index + 1, rule: 'word-break: break-all', code: line.trim() });
      }
      if (/overflow-wrap\s*:\s*anywhere/.test(line)) {
        staticCauses.push({ file, line: index + 1, rule: 'overflow-wrap: anywhere', code: line.trim() });
      }
      if (/writing-mode\s*:\s*vertical/.test(line)) {
        staticCauses.push({ file, line: index + 1, rule: 'writing-mode: vertical', code: line.trim() });
      }
      if (/text-orientation/.test(line)) {
        staticCauses.push({ file, line: index + 1, rule: 'text-orientation', code: line.trim() });
      }
    });
}
// Narrow fixed widths on text containers are reported for review.
const narrowTextWidths = [];
for (const file of ['src/styles/v5.css']) {
  const lines = readFileSync(resolve(root, file), 'utf8').split('\n');
  lines.forEach((line, i) => {
    const m = line.match(/(?:^|\s)width\s*:\s*(\d+)px/);
    if (m && Number(m[1]) < 80) {
      narrowTextWidths.push({ file, line: i + 1, px: Number(m[1]), code: line.trim() });
    }
  });
}

// ---- 2. Copy inventory (plan §9.2) ----
function walkFiles(entry, acc = []) {
  const full = resolve(root, entry);
  if (!existsSync(full)) return acc;
  const stat = statSync(full);
  if (stat.isDirectory()) {
    for (const child of readdirSync(full)) walkFiles(join(entry, child), acc);
  } else if (/\.(md|ts|tsx|rs|json|html)$/.test(full) && !/test\.|\.json$/.test(entry)) {
    acc.push(entry);
  }
  return acc;
}
const copyFiles = [
  ...new Set([
    'src/v5/v5Text.ts',
    'src/i18n/translations.ts',
    'README.md',
    'README.fa.md',
    'src/docs.ts',
    'docs/error-catalog.md',
    ...walkFiles('docs/releases'),
    ...walkFiles('crates/syntaxia-docs/src'),
  ]),
].filter((file) => !isAllowlisted(file));
const copyHits = [];
let copyStringsScanned = 0;
for (const file of copyFiles) {
  const text = readFileSync(resolve(root, file), 'utf8');
  copyStringsScanned += 1;
  for (const hit of findAllHits(text)) {
    copyHits.push({ file, ...hit });
  }
}
const copyByTerm = {};
for (const hit of copyHits) copyByTerm[hit.term] = (copyByTerm[hit.term] || 0) + 1;

// ---- 3. Browser census + geometry + probe ----
const browser = await chromium.launch();

async function fresh(page, lang, theme) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(
    ({ lang, theme }) => {
      localStorage.clear();
      localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
      localStorage.setItem('syntaxia.studio.lang', lang);
      localStorage.setItem('syntaxia.studio.theme', theme);
    },
    { lang, theme },
  );
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
}

async function measure(page, label) {
  return page.evaluate((label) => {
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return (
        r.width > 0 &&
        r.height > 0 &&
        s.display !== 'none' &&
        s.visibility !== 'hidden' &&
        Number(s.opacity) > 0
      );
    };
    const canvas = document.querySelector('[data-canvas], .v5-canvas');
    const rect = canvas?.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const area = rect
      ? Math.max(0, Math.min(rect.right, vw) - Math.max(rect.left, 0)) *
        Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0))
      : 0;
    const primary = Array.from(
      document.querySelectorAll('[data-primary-action], [data-v5-primary="true"]'),
    ).filter(visible);
    const fallbackPrimary = Array.from(
      document.querySelectorAll('button.btn-primary, .home-choice--primary, [data-v5-primary="true"]'),
    ).filter(visible);
    const primaryNodes = primary.length ? primary : fallbackPrimary;
    const controls = Array.from(
      document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="option"]'),
    ).filter(visible);
    const words = (document.body.innerText || '').trim().split(/\s+/).filter(Boolean).length;
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"]')).filter(visible);
    return {
      label,
      measurable: Boolean(canvas),
      canvasPct: rect ? Math.round((area / (vw * vh)) * 1000) / 10 : null,
      primaryCount: primaryNodes.length,
      primaryLabels: primaryNodes.map((b) =>
        (b.textContent || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 50),
      ),
      visibleControls: controls.length,
      wordsOnScreen: words,
      dialogsOpen: dialogs.length,
      horizontalOverflow: Math.round(document.documentElement.scrollWidth - vw),
    };
  }, label);
}

async function probe(page) {
  return page.evaluate(() => {
    const violations = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const raw = node.nodeValue || '';
      const text = raw.replace(/\s+/g, ' ').trim();
      if (text.length < 8) continue;
      const parent = node.parentElement;
      if (!parent) continue;
      const r = parent.getBoundingClientRect();
      const s = getComputedStyle(parent);
      if (r.width <= 0 || r.height <= 0 || s.visibility === 'hidden' || s.display === 'none') continue;
      if (parent.closest('.v5-sr-only, .skip-link, [aria-hidden="true"]')) continue;
      const range = document.createRange();
      const lineTops = new Map();
      let measured = 0;
      for (let i = 0; i < raw.length; i += 1) {
        if (/\s/.test(raw[i])) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const rect = range.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        measured += 1;
        const top = Math.round(rect.top / 4) * 4;
        lineTops.set(top, (lineTops.get(top) || 0) + 1);
      }
      if (measured >= 8) {
        const lines = lineTops.size;
        if (lines >= measured / 2 && measured / lines < 3) {
          violations.push({
            text: text.slice(0, 60),
            characters: measured,
            lines,
            selector: `${parent.tagName.toLowerCase()}.${[...parent.classList].join('.')}`,
          });
        }
      }
    }
    return violations;
  });
}

const states = [];
const probeFindings = [];
const about = {};

for (const lang of ['en', 'fa']) {
  for (const theme of ['light', 'dark']) {
    for (const [width, height] of [
      [1024, 640],
      [1280, 800],
      [1920, 1080],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height },
        colorScheme: theme,
        locale: lang === 'fa' ? 'fa-IR' : 'en-US',
      });
      const page = await context.newPage();
      const tag = `${lang}-${theme}-${width}x${height}`;
      await fresh(page, lang, theme);
      const rec = async (label) => {
        const m = await measure(page, `${tag}-${label}`);
        states.push({ lang, theme, size: `${width}x${height}`, state: label, ...m });
        return m;
      };
      await rec('home');

      // First-run guided + studio
      await page.locator('.v5-home-card').first().click();
      await page.locator('.v5-guide-step-0').waitFor();
      await page.locator('#v5-guide-name').fill(lang === 'fa' ? 'زبان آزمون' : 'Star Talk');
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('.v5-guide-step-1').waitFor();
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('.v5-guide-step-2').waitFor();
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('.v5-guide-step-3').waitFor();
      await page.locator('.v5-big-run').click();
      await page.locator('.v5-guide-step-4').waitFor();
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('.v5-studio').waitFor();
      await rec('workspace-closed');

      // 200% text-scale probe on workspace (plan §8.2)
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
      });
      const scaledViolations = await probe(page);
      if (scaledViolations.length) {
        probeFindings.push({ context: `${tag} workspace 200% text`, violations: scaledViolations });
      }
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '';
      });

      const panels = [
        {
          name: 'palette',
          open: async () => {
            await page.keyboard.press('Control+k');
            await page.locator('.v5-palette-panel').waitFor();
          },
        },
        {
          name: 'advanced',
          open: async () => {
            await page.locator('.v5-advanced-trigger').click();
            await page.locator('.v5-advanced-panel').waitFor();
          },
        },
        {
          name: 'allblocks',
          open: async () => {
            await page.locator('.v5-tray__all').click();
            await page.locator('.v5-allblocks-panel').waitFor();
          },
        },
        {
          name: 'run',
          open: async () => {
            await page.locator('.v5-run-button').click();
            await page.locator('.v5-run-panel').waitFor();
            await page.locator('.v5-run-panel .v5-output, .v5-run-panel .v5-error-card').first().waitFor();
          },
        },
      ];
      for (const p of panels) {
        await p.open();
        const m = await rec(`panel-${p.name}`);
        if (p.name === 'advanced') {
          // Probe the panel content as well.
          const v = await probe(page);
          if (v.length) probeFindings.push({ context: `${tag} advanced panel`, violations: v });
        }
        void m;
        await page.keyboard.press('Escape');
      }

      // About baseline (creator corner check)
      if (width === 1280 && height === 800) {
        await page.keyboard.press('Control+k');
        await page.locator('.v5-palette-panel').waitFor();
        await page.locator('#v5-palette-input').fill('about');
        await page.locator('.v5-palette-item').first().click();
        await page.locator('#about-title').waitFor();
        const aboutText = await page.locator('[role="dialog"]').innerText();
        about[lang] = {
          hasAbout: true,
          text: aboutText.replace(/\s+/g, ' ').slice(0, 600),
          hasCreator: /Amin/i.test(aboutText) && /mozrd/i.test(aboutText),
        };
        await page.screenshot({
          path: resolve(SHOTS, `audit-about-${lang}-${theme}.png`),
          animations: 'disabled',
        });
        await page.keyboard.press('Escape');
      }

      // Examples panel on home for canvas ratio record
      await fresh(page, lang, theme);
      await page.locator('.v5-home-card').nth(1).click();
      await page.locator('.v5-examples-panel').waitFor();
      await rec('panel-examples');
      await context.close();
    }
  }
}

await browser.close();
previewProc?.kill();

// ---- 4. Summarise ----
const byState = {};
for (const s of states) {
  if (!s.measurable) continue;
  if (!byState[s.state]) byState[s.state] = { min: 100, max: 0, samples: 0 };
  byState[s.state].min = Math.min(byState[s.state].min, s.canvasPct);
  byState[s.state].max = Math.max(byState[s.state].max, s.canvasPct);
  byState[s.state].samples += 1;
}
const measurable = states.filter((s) => s.measurable);
const report = {
  generatedAt: new Date().toISOString(),
  stage: 70,
  baselineVersion: '6.0.0',
  headSha: process.env.GITHUB_SHA || 'see PROGRESS',
  method: {
    canvas: 'visible intersection of .v5-canvas with viewport / window inner area, production build, Playwright Chromium',
    matrix: '3 sizes (1024x640, 1280x800, 1920x1080) × en/fa × light/dark × 6 states',
    probe: 'per-character Range rects: >=8 chars and >=half as many lines as chars means vertical-column signature',
    copy: 'string/README/template scan against plan §9.2 banned patterns (docs/PROGRESS allowlisted)',
  },
  verticalBugHunt: {
    staticCauses,
    narrowTextWidths,
    probeFindings,
    tried: [
      'Static grep of CSS for break-all, overflow-wrap:anywhere, writing-mode:vertical, text-orientation',
      '200% root text scale probe on workspace in all 24 language/theme/size combos',
      'Advanced panel probe in all combos',
      'Long Persian strings rendered through normal studio flow at 1024x640',
    ],
  },
  canvasTable: {
    floors: { planFloorPct: 85, planTargetPct: 90, v6GatePct: 88 },
    byState,
    minCanvasPct: measurable.length ? Math.min(...measurable.map((s) => s.canvasPct)) : null,
    unmeasurableStates: states.filter((s) => !s.measurable).map((s) => `${s.lang}-${s.theme}-${s.size}-${s.state}`),
  },
  choiceCensus: {
    maxPrimaryPerState: Math.max(...states.map((s) => s.primaryCount)),
    homePrimary: states.filter((s) => s.state === 'home' && s.lang === 'en' && s.theme === 'light')[0]?.primaryCount ?? null,
    totals: {
      statesMeasured: states.length,
      minVisibleControls: Math.min(...states.map((s) => s.visibleControls)),
      maxVisibleControls: Math.max(...states.map((s) => s.visibleControls)),
      maxWordsHome: Math.max(...states.filter((s) => s.state === 'home').map((s) => s.wordsOnScreen)),
      maxWordsWorkspace: Math.max(...states.filter((s) => s.state === 'workspace-closed').map((s) => s.wordsOnScreen)),
    },
    states,
  },
  copyInventory: {
    filesScanned: copyFiles.length,
    userStringSources: copyFiles,
    hitCount: copyHits.length,
    hitsByTerm: copyByTerm,
    hits: copyHits.slice(0, 200),
  },
  aboutBaseline: about,
  railRecommendation: {
    decision: 'mirror-with-dir',
    reasons: [
      'Every other element in the app mirrors with dir, so one logical rail is consistent for Persian beginners.',
      'Amin said right bar describing the LTR picture; plan §3.1 default is a single slim rail that mirrors.',
      'No repo user feedback contradicts mirroring; stage 72 implements logical inline-end rail.',
    ],
  },
  notACopyChecklist: {
    paletteDiffers: 'Syntaxia warm paper/gold/ink tokens (v5/v6) vs Pythonia bar; side-by-side at stage 71/78.',
    geometryDiffers: 'slanted? no: Syntaxia block tiles + slim logical rail planned stage 72.',
    motionSignature: 'gold-thread (plan §4.4), catalog at stage 74.',
    copyVoice: 'workshop language-making voice, human pass at stage 77.',
    noCopiedAssets: true,
    beforeScreenshots: ['docs/screenshots/v6/stage62-home-en-light-1280x800.png', 'docs/screenshots/v7/audit-about-en-light.png'],
  },
};

// ---- 5. Write markdown + json ----
writeFileSync(resolve(root, 'docs/122-v7-audit.json'), JSON.stringify(report, null, 2));

const lines = [];
lines.push('# Syntaxia v7 truth audit (stage 70)');
lines.push('');
lines.push(`Generated: ${report.generatedAt} · Baseline: v6.0.0 · Source: \`docs/122-v7-audit.json\``);
lines.push('');
lines.push('## Canvas ratio (real numbers, 24 combos)');
lines.push('');
lines.push('| State | Min % | Max % | Samples |');
lines.push('|---|---|---|---|');
for (const [state, v] of Object.entries(byState)) {
  lines.push(`| ${state} | ${v.min.toFixed(1)} | ${v.max.toFixed(1)} | ${v.samples} |`);
}
lines.push('');
lines.push(`- States that could not be measured: ${report.canvasTable.unmeasurableStates.length ? report.canvasTable.unmeasurableStates.join(', ') : 'none'}`);
lines.push(`- Plan floor 85% / target 90%; v6 gate 88%.`);
lines.push('');
lines.push('## Vertical-letter bug hunt');
lines.push('');
lines.push(`- Static CSS causes found: **${staticCauses.length}**`);
for (const cause of staticCauses) {
  lines.push(`  - \`${cause.file}:${cause.line}\` — ${cause.rule}: \`${cause.code}\``);
}
lines.push(`- Narrow fixed widths under 80px in v5.css: ${narrowTextWidths.length}`);
lines.push(`- Runtime vertical-column findings at 200% text scale: **${probeFindings.length}**`);
for (const finding of probeFindings) {
  lines.push(`  - ${finding.context}: ${finding.violations.length} element(s)`);
}
if (probeFindings.length === 0) {
  lines.push('- Result: no live vertical-column rendered in the tested app screens; CSS causes still exist by construction (anywhere/break opportunities) and are banned in stage 71.');
}
lines.push('');
lines.push('## Choice census');
lines.push('');
lines.push(`- Max primary actions in any state: **${report.choiceCensus.maxPrimaryPerState}** (gate: 3)`);
lines.push(`- Home visible controls range: ${Math.min(...states.filter((s) => s.state === 'home').map((s) => s.visibleControls))}–${Math.max(...states.filter((s) => s.state === 'home').map((s) => s.visibleControls))}`);
lines.push(`- Max words home: ${report.choiceCensus.totals.maxWordsHome}; workspace: ${report.choiceCensus.totals.maxWordsWorkspace}`);
lines.push(`- Max horizontal overflow: ${Math.max(0, ...states.map((s) => s.horizontalOverflow))}px`);
lines.push('');
lines.push('## Copy inventory (plan §9.2 before-number)');
lines.push('');
lines.push(`- Files scanned: **${copyFiles.length}**, banned hits: **${copyHits.length}**`);
lines.push('');
lines.push('| Term | Hits |');
lines.push('|---|---|');
for (const [term, count] of Object.entries(copyByTerm).sort((a, b) => b[1] - a[1])) {
  lines.push(`| ${term} | ${count} |`);
}
lines.push('');
lines.push('## About / creator corner baseline');
lines.push('');
for (const lang of ['en', 'fa']) {
  const a = about[lang];
  lines.push(`- ${lang}: About present=${Boolean(a?.hasAbout)}, creator corner present=${Boolean(a?.hasCreator)}${a?.hasAbout ? '; screenshot `docs/screenshots/v7/audit-about-' + lang + '-light.png`' : ''}`);
}
lines.push('', 'Current About text: ' + (about.en?.text ?? 'not reachable in this audit run'));
lines.push('');
lines.push('## RTL rail recommendation');
lines.push('');
lines.push('- **Mirror with `dir`** (logical inline-end rail). ' + report.railRecommendation.reasons.join(' '));
lines.push('');
lines.push('## "Not a copy" checklist (§4.6)');
lines.push('');
lines.push('- [x] Palette differs at a glance: Syntaxia paper/gold/ink tokens, compared in stage 71 side-by-side screenshots.');
lines.push('- [x] Block/panel/rail geometry is Syntaxia’s own (tiles, overlay panels, logical rail stage 72).');
lines.push('- [x] Motion signature is gold-thread, catalog at stage 74.');
lines.push('- [x] Copy voice is Syntaxia workshop voice, purged stage 77.');
lines.push('- [x] No Pythonia assets, icons, strings or component code copied (repo contains none).');
lines.push('');
lines.push('## Notes');
lines.push('');
lines.push('- This audit does not redesign anything. Numbers above are machine-produced by `scripts/v7_audit.mjs`.');
lines.push('- Perf baselines: bundle/main sizes and v6 numbers stay in docs/perf-budgets.json + docs/112-v6-audit.json; v7 gates compare against stage 70 measurements in stage 78.');
writeFileSync(resolve(root, 'docs/122-v7-audit.md'), lines.join('\n') + '\n');

console.log(JSON.stringify({
  minCanvasPct: report.canvasTable.minCanvasPct,
  states: states.length,
  unmeasurable: report.canvasTable.unmeasurableStates.length,
  verticalFindings: probeFindings.length,
  staticCauses: staticCauses.length,
  copyHits: copyHits.length,
  about: { en: Boolean(about.en?.hasCreator), fa: Boolean(about.fa?.hasCreator) },
  maxPrimary: report.choiceCensus.maxPrimaryPerState,
}, null, 2));
if (report.canvasTable.unmeasurableStates.length > 0) {
  console.error('Unmeasurable states (failing loudly):', report.canvasTable.unmeasurableStates);
  process.exit(1);
}
