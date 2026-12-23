#!/usr/bin/env node
// Stage 60 v6 truth audit: full surface/state census, screenshot baseline,
// animation classification, frame traces and performance baseline.
// Usage: node scripts/v6_audit.mjs   (expects `npm run preview` on port 4176)
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const BASE = process.env.V6_URL || 'http://127.0.0.1:4176';
const SHOTS = resolve('docs/screenshots/v6-baseline');
mkdirSync(SHOTS, { recursive: true });
const root = resolve(import.meta.dirname, '..');

const BANNED =
  /\\b(AST|IR|codegen|transpil(?:er|e|es|ed|ing)|lexer|parser|tokens?|WASM|stdlib|grammar|runtime|bytecode|opcodes?|compil(?:e|er|ers|ing|ed)|stack ?trace|TypeError|SyntaxError|ReferenceError|RangeError)\\b|پارسر|کامپایل(?:ر|گر)?|ترنسپایلر|توکن(‌ها|ها)?|درخت نحو|زمان اجرا|گرامر|استاندارد ?لایبرری|بایت[\s\u200c]?کد|آپ[\s\u200c]?کد|ردپای پشته/i;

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

async function measure(page) {
  return page.evaluate((bannedSource) => {
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return (
        r.width > 0 && r.height > 0 && s.display !== 'none' &&
        s.visibility !== 'hidden' && Number(s.opacity) > 0
      );
    };
    const canvas = document.querySelector('.v5-canvas');
    const rect = canvas?.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const area = rect
      ? Math.max(0, Math.min(rect.right, vw) - Math.max(rect.left, 0)) *
        Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0))
      : 0;
    const primaryNodes = Array.from(
      document.querySelectorAll('button.btn-primary, .home-choice--primary, [data-v5-primary="true"]'),
    ).filter(visible);
    const interactive = Array.from(
      document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="option"]'),
    ).filter(visible);
    const regex = new RegExp(bannedSource, 'gi');
    const jargon = new Set();
    const scanRules = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const textParts = [];
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || !visible(parent)) continue;
      if (parent.closest('.v5-advanced-panel')) continue;
      textParts.push(node.nodeValue || '');
    }
    for (const el of Array.from(document.querySelectorAll('*'))) {
      if (!visible(el)) continue;
      if (el.closest('.v5-advanced-panel')) continue;
      for (const attr of ['aria-label', 'title', 'placeholder', 'alt']) {
        const value = el.getAttribute(attr);
        if (value) textParts.push(value);
      }
    }
    const text = textParts.join(' \n ');
    for (const match of text.matchAll(regex)) {
      const hit = match[0].toLowerCase();
      if (!jargon.has(hit)) {
        jargon.add(hit);
        scanRules.push({ hit, source: match[0] });
      }
    }
    const advancedText = (() => {
      const panel = document.querySelector('.v5-advanced-panel');
      if (!panel) return [];
      const parts = [panel.textContent || ''];
      for (const el of Array.from(panel.querySelectorAll('[aria-label],[title],[placeholder]'))) {
        for (const attr of ['aria-label', 'title', 'placeholder']) {
          const value = el.getAttribute(attr);
          if (value) parts.push(value);
        }
      }
      return [...new Set(((parts.join(' ').match(new RegExp(bannedSource, 'gi')) || [])).map((x) => x.toLowerCase()))];
    })();
    const animated = [];
    const staticControls = [];
    const controls = [];
    for (const el of interactive) {
      const s = getComputedStyle(el);
      const hasTransition = s.transitionDuration.split(',').some((d) => parseFloat(d) > 0.001);
      const hasAnimation = s.animationName !== 'none';
      const label = (
        el.getAttribute('aria-label') ||
        el.getAttribute('title') ||
        el.textContent ||
        el.getAttribute('placeholder') ||
        ''
      )
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 60);
      const isAnimated = hasTransition || hasAnimation;
      if (isAnimated) animated.push(label);
      else staticControls.push(`${el.tagName.toLowerCase()}:${label}`);
      controls.push({ tag: el.tagName.toLowerCase(), label, animated: isAnimated });
    }
    const iconOnly = Array.from(document.querySelectorAll('button'))
      .filter(visible)
      .filter((el) => {
        const hasText = (el.textContent || '').trim().length > 0;
        const hasLabel = Boolean(el.getAttribute('aria-label') || el.getAttribute('title'));
        return !hasText || !hasLabel;
      })
      .map((el) => ({
        text: (el.textContent || '').trim(),
        aria: el.getAttribute('aria-label'),
        title: el.getAttribute('title'),
        className: el.className,
      }))
      .filter((item) => item.text === '' && !item.title);
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"]')).filter(visible);
    return {
      canvasPct: Math.round((area / (vw * vh)) * 1000) / 10,
      primaryActions: primaryNodes.map((b) =>
        (b.textContent || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60),
      ),
      primaryCount: primaryNodes.length,
      visibleButtons: Array.from(document.querySelectorAll('button')).filter(visible).length,
      interactiveCount: interactive.length,
      visibleDialogs: dialogs.length,
      dialogLabels: dialogs.map((d) => d.getAttribute('aria-labelledby') || d.getAttribute('aria-label') || ''),
      jargonHits: [...jargon],
      advancedAllowedJargon: advancedText,
      animatedCount: animated.length,
      staticControlCount: staticControls.length,
      staticControlSamples: staticControls.slice(0, 40),
      iconOnlyWithoutPlainLabel: iconOnly,
      horizontalOverflow: Math.round(document.documentElement.scrollWidth - vw),
      bodyScrollHeight: document.body.scrollHeight,
    };
  }, BANNED.source);
}

const states = [];
const failures = [];
const baseline = [];

async function capture(page, ctx, state) {
  await page.evaluate(() => document.fonts.ready);
  const slug = `${ctx.lang}-${ctx.theme}-${ctx.size}-${state}`;
  await page.screenshot({ path: resolve(SHOTS, `${slug}.png`), animations: 'disabled' });
  const m = await measure(page);
  const rec = { lang: ctx.lang, theme: ctx.theme, size: ctx.size, state, screenshot: `docs/screenshots/v6-baseline/${slug}.png`, ...m };
  states.push(rec);
  if (m.primaryCount > 3) failures.push(`${slug}: primary actions ${m.primaryCount} > 3`);
  if (m.canvasPct < 80) failures.push(`${slug}: canvas ${m.canvasPct}% < 80%`);
  if (m.jargonHits.length > 0) failures.push(`${slug}: jargon ${m.jargonHits.join(', ')}`);
  if (m.horizontalOverflow > 1) failures.push(`${slug}: horizontal overflow ${m.horizontalOverflow}px`);
  if (m.visibleDialogs > 1) failures.push(`${slug}: dialogs open ${m.visibleDialogs} > 1`);
  return m;
}

// ---- 1. Deterministic screenshot + census matrix (8 combos × 13 states) ----
for (const lang of ['en', 'fa']) {
  for (const theme of ['light', 'dark']) {
    for (const [width, height] of [[1280, 800], [1024, 640]]) {
      const context = await browser.newContext({
        viewport: { width, height },
        colorScheme: theme,
        locale: lang === 'fa' ? 'fa-IR' : 'en-US',
      });
      const page = await context.newPage();
      const ctx = { lang, theme, size: `${width}x${height}` };
      await fresh(page, lang, theme);
      await capture(page, ctx, 'home');

      await page.locator('.v5-home-card').nth(1).click();
      await page.locator('.v5-examples-panel').waitFor();
      await capture(page, ctx, 'examples');
      await page.keyboard.press('Escape');

      await page.locator('.v5-home-card').first().click();
      await page.locator('.v5-guide-step-0').waitFor();
      await capture(page, ctx, 'guided-1');
      const next = () => page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('#v5-guide-name').fill(lang === 'fa' ? 'زبان آزمون' : 'Star Talk');
      await next();
      await page.locator('.v5-guide-step-1').waitFor();
      await capture(page, ctx, 'guided-2');
      await next();
      await page.locator('.v5-guide-step-2').waitFor();
      await capture(page, ctx, 'guided-3');
      await page.locator('.v5-guide-body .btn-secondary').click();
      await next();
      await page.locator('.v5-guide-step-3').waitFor();
      await capture(page, ctx, 'guided-4');
      await page.locator('.v5-big-run').click();
      await page.locator('.v5-guide-step-4').waitFor();
      await capture(page, ctx, 'guided-5');
      await next();
      await page.locator('.v5-studio').waitFor();
      await capture(page, ctx, 'studio');

      await page.locator('#v5-intent-input').fill(lang === 'fa' ? 'تکرار' : 'say hello');
      await page.locator('.v5-intent__results').waitFor();
      await capture(page, ctx, 'intent');
      await page.locator('#v5-intent-input').fill('');

      await page.keyboard.press('Control+k');
      await page.locator('.v5-palette-panel').waitFor();
      await capture(page, ctx, 'palette');
      await page.keyboard.press('Escape');

      await page.locator('.v5-advanced-trigger').click();
      await page.locator('.v5-advanced-panel').waitFor();
      await capture(page, ctx, 'advanced');
      await page.keyboard.press('Escape');

      await page.locator('.v5-tray__all').click();
      await page.locator('.v5-allblocks-panel').waitFor();
      await capture(page, ctx, 'allblocks');
      await page.keyboard.press('Escape');

      await page.locator('.v5-run-button').click();
      await page.locator('.v5-run-panel').waitFor();
      await page.locator('.v5-run-panel .v5-output, .v5-run-panel .v5-error-card').first().waitFor();
      await capture(page, ctx, 'run');
      await page.keyboard.press('Escape');

      await context.close();
    }
  }
}

// ---- 2. Reduced-motion coverage check ----
const reducedContext = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  reducedMotion: 'reduce',
});
const reducedPage = await reducedContext.newPage();
await fresh(reducedPage, 'en', 'light');
const reducedMotion = await reducedPage.evaluate(() => {
  const card = document.querySelector('.v5-home-card');
  const cs = card ? getComputedStyle(card) : null;
  return {
    contextMatches: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    cardTransitionDuration: cs?.transitionDuration ?? null,
    cardAnimationDuration: cs?.animationDuration ?? null,
  };
});
await reducedContext.close();

// ---- 3. CSS animation census (static, file + line) ----
const css = readFileSync(resolve(root, 'src/styles/v5.css'), 'utf8');
const cssLines = css.split('\n');
const layoutProps = new Set(['width', 'height', 'top', 'left', 'right', 'bottom', 'margin', 'margin-top', 'margin-left', 'margin-right', 'margin-bottom', 'padding', 'padding-top', 'padding-left', 'padding-right', 'padding-bottom', 'font-size', 'line-height', 'flex-basis', 'inset', 'gap']);
const declarations = [];
const keyframes = [];
let currentKeyframe = null;
let keyframeStart = 0;
cssLines.forEach((line, index) => {
  const kf = line.match(/@keyframes\s+([\w-]+)/);
  if (kf) {
    currentKeyframe = { name: kf[1], line: index + 1, properties: new Set() };
    keyframeStart = index + 1;
    keyframes.push(currentKeyframe);
  }
  if (currentKeyframe) {
    const prop = line.match(/^\s*([\w-]+)\s*:/);
    if (prop) currentKeyframe.properties.add(prop[1]);
    if (line.includes('}') && index + 1 > keyframeStart + 1 && line.trim() === '}') currentKeyframe = null;
  }
  const decl = line.match(/(transition|animation)\s*:\s*([^;]+);/);
  if (decl) {
    const raw = decl[2].trim();
    let properties = [];
    if (decl[1] === 'transition') {
      properties = raw.split(',').map((part) => part.trim().split(/\s+/)[0]);
    } else {
      properties = ['animation:' + raw.split(/\s+/)[0]];
    }
    const classes = new Set();
    for (const prop of properties) {
      if (layoutProps.has(prop)) classes.add('layout');
      else if (prop === 'transform' || prop === 'opacity') classes.add('motion-safe');
      else if (prop.startsWith('animation:')) classes.add('keyframes');
      else if (['background', 'background-color', 'box-shadow', 'border-color', 'color', 'outline', 'filter'].includes(prop)) classes.add('paint-heavy');
      else classes.add('other');
    }
    declarations.push({ line: index + 1, property: decl[1], value: raw, classified: [...classes], layoutAffecting: classes.has('layout') });
  }
});
const animationCensus = {
  declaredAnimations: declarations.length,
  layoutAffectingDeclarations: declarations.filter((d) => d.layoutAffecting),
  paintHeavyDeclarations: declarations.filter((d) => d.classified.includes('paint-heavy')),
  motionSafeDeclarations: declarations.filter((d) => d.classified.every((c) => c === 'motion-safe')),
  keyframes: keyframes.map((k) => ({
    name: k.name,
    line: k.line,
    properties: [...k.properties],
    layoutAffecting: [...k.properties].some((p) => layoutProps.has(p)),
    motionSafe: [...k.properties].every((p) => p === 'transform' || p === 'opacity'),
  })),
  reducedMotionRulePresent: /@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(css),
  declared: declarations,
};

// Hidden-window timer audit (static): timers in default v5 surface vs legacy.
const v5Sources = ['src/v5/V5App.tsx', 'src/v5/V5Editor.tsx', 'src/v5/V5Guided.tsx', 'src/v5/V5Advanced.tsx'];
const timerAudit = {
  files: v5Sources.map((file) => {
    const text = readFileSync(resolve(root, file), 'utf8');
    return {
      file,
      setTimeoutCalls: (text.match(/setTimeout\(/g) || []).length,
      setIntervalCalls: (text.match(/setInterval\(/g) || []).length,
      visibilityPause: /visibilitychange|document\.hidden/.test(text),
    };
  }),
  legacyMascotHasTimer: existsSync(resolve(root, 'src/components/Mascot.tsx'))
    ? /setInterval|setTimeout/.test(readFileSync(resolve(root, 'src/components/Mascot.tsx'), 'utf8'))
    : false,
};

// ---- 4. Frame traces under 4x CPU throttle ----
const traceContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const tracePage = await traceContext.newPage();
await fresh(tracePage, 'en', 'light');
const cdp = await traceContext.newCDPSession(tracePage);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

async function startTrace(page) {
  await page.evaluate(() => {
    const trace = { frames: [], longTasks: [] };
    window.__v6Trace = trace;
    let last = performance.now();
    let active = true;
    trace.stop = () => { active = false; };
    const loop = (now) => {
      trace.frames.push(now - last);
      last = now;
      if (active) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    try {
      trace.observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) trace.longTasks.push(entry.duration);
      });
      trace.observer.observe({ type: 'longtask', buffered: false });
    } catch {
      trace.observer = null;
    }
  });
}
async function stopTrace(page) {
  return page.evaluate(() => {
    const trace = window.__v6Trace;
    trace.stop();
    trace.observer?.disconnect();
    const sorted = [...trace.frames].sort((a, b) => a - b);
    return {
      frames: trace.frames.length,
      p95FrameMs: sorted.length ? Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10 : 0,
      maxFrameMs: sorted.length ? Math.round(Math.max(...sorted) * 10) / 10 : 0,
      longTasks: trace.longTasks.length,
      maxLongTaskMs: trace.longTasks.length ? Math.round(Math.max(...trace.longTasks) * 10) / 10 : 0,
    };
  });
}

const traces = {};
// Guided transition trace: home -> guide step 0 -> next (throttled)
await startTrace(tracePage);
await tracePage.locator('.v5-home-card').first().click();
await tracePage.locator('.v5-guide-step-0').waitFor();
traces.guidedTransition = await stopTrace(tracePage);
await tracePage.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
await tracePage.locator('.v5-guide-step-1').waitFor();
await tracePage.getByRole('button', { name: 'Skip guide' }).click();
await tracePage.locator('.v5-studio').waitFor();

// Panel open trace
await startTrace(tracePage);
await tracePage.keyboard.press('Control+k');
await tracePage.locator('.v5-palette-panel').waitFor();
traces.panelOpen = await stopTrace(tracePage);
await tracePage.keyboard.press('Escape');

// Drag trace: pointer drag first tray block across board
await startTrace(tracePage);
const tray = tracePage.locator('.v5-tray-block').first();
const tb = await tray.boundingBox();
const board = await tracePage.locator('.v5-board').boundingBox();
if (tb && board) {
  await tracePage.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
  await tracePage.mouse.down();
  for (let i = 1; i <= 12; i += 1) {
    await tracePage.mouse.move(
      tb.x + tb.width / 2 + ((board.x + board.width / 2 - tb.x - tb.width / 2) * i) / 12,
      tb.y + tb.height / 2 + ((board.y + board.height / 2 - tb.y - tb.height / 2) * i) / 12,
    );
  }
  await tracePage.mouse.up();
}
traces.drag = await stopTrace(tracePage);
await tracePage.locator('.v5-block').first().waitFor().catch(() => {});

// Run trace
await startTrace(tracePage);
await tracePage.locator('.v5-run-button').click();
await tracePage.locator('.v5-run-panel .v5-output, .v5-run-panel .v5-error-card').first().waitFor();
traces.run = await stopTrace(tracePage);
await traceContext.close();

// ---- 5. Performance baseline (unthrottled) ----
const perfContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const perfPage = await perfContext.newPage();
const coldStarts = [];
for (let i = 0; i < 5; i += 1) {
  await perfPage.goto('about:blank');
  const started = Date.now();
  await perfPage.goto(BASE, { waitUntil: 'domcontentloaded' });
  await perfPage.locator('.v5-home-card').first().waitFor({ state: 'visible' });
  coldStarts.push(Date.now() - started);
}
await fresh(perfPage, 'en', 'light');
const homeToStudio = [];
for (let i = 0; i < 3; i += 1) {
  if (i > 0) await fresh(perfPage, 'en', 'light');
  const started = Date.now();
  await perfPage.locator('.v5-home-card').first().click();
  await perfPage.getByRole('button', { name: 'Skip guide' }).click();
  await perfPage.locator('.v5-studio').waitFor();
  homeToStudio.push(Date.now() - started);
}
const runStart = [];
for (let i = 0; i < 3; i += 1) {
  const started = Date.now();
  await perfPage.locator('.v5-run-button').click();
  await perfPage.locator('.v5-run-panel .v5-output, .v5-run-panel .v5-error-card').first().waitFor();
  runStart.push(Date.now() - started);
  await perfPage.keyboard.press('Escape');
}
const searchSamples = { palette: [], intent: [] };
for (let i = 0; i < 5; i += 1) {
  await perfPage.keyboard.press('Control+k');
  await perfPage.locator('.v5-palette-panel').waitFor();
  const ms = await perfPage.evaluate(async () => {
    const input = document.querySelector('#v5-palette-input');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const started = performance.now();
    const observer = new MutationObserver(() => {});
    observer.observe(document.querySelector('.v5-palette-list, .v5-palette-panel'), { childList: true, subtree: true, characterData: true });
    setter.call(input, 're' + Math.random().toString(36).slice(2, 5));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    observer.disconnect();
    return performance.now() - started;
  });
  searchSamples.palette.push(Math.round(ms * 100) / 100);
  await perfPage.keyboard.press('Escape');
}
for (let i = 0; i < 5; i += 1) {
  const value = i % 2 === 0 ? 'say' : 'repeat';
  const ms = await perfPage.evaluate(async (v) => {
    const input = document.querySelector('#v5-intent-input');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const started = performance.now();
    setter.call(input, v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    return performance.now() - started;
  }, value);
  searchSamples.intent.push(Math.round(ms * 100) / 100);
  await perfPage.evaluate(() => {
    const input = document.querySelector('#v5-intent-input');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, '');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const cdpPerf = await perfContext.newCDPSession(perfPage);
await cdpPerf.send('Performance.enable');
const perfMetrics = Object.fromEntries((await cdpPerf.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
// Large-language run proxy: run every bundled example template's sample through the UI bridge.
await perfContext.close();

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};
const html = readFileSync(resolve(root, 'dist/index.html'), 'utf8');
const mainMatch = html.match(/assets\/(main-[^"']+\.js)/);
const cssMatch = html.match(/assets\/(main-[^"']+\.css)/);
const main = mainMatch ? readFileSync(resolve(root, 'dist/assets', mainMatch[1])) : Buffer.alloc(0);
const cssFile = cssMatch ? readFileSync(resolve(root, 'dist/assets', cssMatch[1])) : Buffer.alloc(0);
const assets = readdirSync(resolve(root, 'dist/assets'));
const jsChunks = assets.filter((name) => name.endsWith('.js'));

const report = {
  generatedAt: new Date().toISOString(),
  version: '5.0.0 baseline',
  url: BASE,
  method: {
    matrix: '8 combos (en/fa × light/dark × 1280x800/1024x640) × 13 default/panel states, production preview build, Playwright Chromium headless',
    canvas: 'visible intersection of .v5-canvas with viewport / viewport area',
    jargon: 'visible text + aria-label/title/placeholder/alt, extended plan §7.3 word list; Advanced panel scanned separately as allowed',
    frameTrace: 'requestAnimationFrame intervals + PerformanceObserver longtask under CDP Emulation.setCPUThrottlingRate=4 (4× throttle), 1280x800 en light',
    search: 'input event dispatch -> React DOM commit + next task tick, 5 samples (DOM commit proxy)',
    coldStart: 'about:blank -> goto production preview -> .v5-home-card visible, 5 runs',
  },
  summary: {
    stateCount: states.length,
    failures,
    minCanvasPct: Math.min(...states.map((s) => s.canvasPct)),
    maxPrimaryCount: Math.max(...states.map((s) => s.primaryCount)),
    totalJargonHits: states.reduce((sum, s) => sum + s.jargonHits.length, 0),
    maxDialogsOpen: Math.max(...states.map((s) => s.visibleDialogs)),
    totalOverflowStates: states.filter((s) => s.horizontalOverflow > 1).length,
    measuredAt: new Date().toISOString(),
  },
  states,
  reducedMotion,
  animationCensus,
  timerAudit,
  frameTraces: traces,
  performance: {
    coldStartMs: { samples: coldStarts, median: median(coldStarts), max: Math.max(...coldStarts), budget: 1500 },
    homeToStudioMs: { samples: homeToStudio, median: median(homeToStudio), budget: 300 },
    runToOutputMs: { samples: runStart, median: median(runStart), budget: 900 },
    searchMs: {
      palette: { samples: searchSamples.palette, median: median(searchSamples.palette), budget: 16 },
      intent: { samples: searchSamples.intent, median: median(searchSamples.intent), budget: 16 },
    },
    idleHeapMb: Math.round((perfMetrics.JSHeapUsedSize / 1048576) * 10) / 10,
    bundle: {
      mainJsRawBytes: main.length,
      mainJsGzipBytes: gzipSync(main).length,
      mainCssRawBytes: cssFile.length,
      mainCssGzipBytes: gzipSync(cssFile).length,
      jsChunks: jsChunks.length,
      lazyJsChunks: jsChunks.length - 1,
    },
    installerBaselineBytes: 3944068,
    installerBaselineSource: 'v5.0.0 NSIS installer from PROGRESS stage 59',
  },
};

writeFileSync(resolve(root, 'docs/112-v6-audit.json'), JSON.stringify(report, null, 2));
await browser.close();
console.log(JSON.stringify(report.summary, null, 2));
console.log('canvas min:', report.summary.minCanvasPct, 'primary max:', report.summary.maxPrimaryCount);
console.log('cold start median:', report.performance.coldStartMs.median, 'home->studio:', report.performance.homeToStudioMs.median, 'run:', report.performance.runToOutputMs.median);
console.log('traces:', JSON.stringify(traces));
if (failures.length) {
  console.error('FAILURES:\n' + failures.join('\n'));
  process.exit(1);
}
