import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { measureTextGeometry } from './helpers/textGeometry';

mkdirSync(resolve(process.cwd(), 'docs/screenshots/v7/stage78'), { recursive: true });

const SIZES = [
  { width: 1024, height: 640 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
] as const;
const LONG_NAME = 'زبان برنامه‌نویسی آماری خودم mixed with English words 2026';
const STATES = [
  'home',
  'workspace-tip',
  'workspace-blocks',
  'workspace-empty',
  'panel-blocks',
  'panel-words',
  'panel-try',
  'panel-export',
  'panel-more',
  'about',
  'settings',
  'gallery',
  'error',
  'long-string',
] as const;

const MESSAGES = {
  en: {
    next: 'Next',
    addBlock: 'Add this block',
    run: '▶ Run',
    done: 'You did it!',
    finish: 'Open my language',
    skip: 'Skip guide',
    shortName: 'Star Talk',
  },
  fa: {
    next: 'بعدی',
    addBlock: 'این بلاک را اضافه کن',
    run: '▶ اجرا',
    done: 'تو موفق شدی!',
    finish: 'زبانم را باز کن',
    skip: 'رد کردن راهنما',
    shortName: 'زبان آزمون',
  },
} as const;

async function fresh(page: Page, lang: 'en' | 'fa', theme: 'light' | 'dark') {
  await page.goto('/');
  await page.evaluate(
    ({ lang, theme }) => {
      window.localStorage.clear();
      window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
      window.localStorage.setItem('syntaxia.studio.lang', lang);
      window.localStorage.setItem('syntaxia.studio.theme', theme);
    },
    { lang, theme },
  );
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
}

async function dismissTips(page: Page) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const tip = page.locator('[data-v7-tip]');
    if ((await tip.count()) === 0) return;
    const close = tip.first().locator('.v7-context-tip__dismiss');
    if ((await close.count()) === 0) return;
    await close.click();
    await page.waitForTimeout(30);
  }
}

async function axeClean(page: Page, label: string) {
  await page.evaluate(() => {
    if (document.getElementById('axe-no-motion')) return;
    const style = document.createElement('style');
    style.id = 'axe-no-motion';
    style.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
    document.head.appendChild(style);
  });
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations
    .filter((item) => ['critical', 'serious'].includes(item.impact ?? ''))
    .map((item) => ({
      id: item.id,
      impact: item.impact,
      nodes: item.nodes.map((node) => node.target.join(' ')),
    }));
  expect(serious, `${label} axe critical/serious`).toEqual([]);
}

async function record(page: Page, combo: string, state: string, options: { canvas?: boolean } = {}) {
  const label = `${combo} ${state}`;
  await page.evaluate(() => document.fonts.ready);
  const geometry = await measureTextGeometry(page);
  expect(geometry, `${label} text geometry`).toEqual([]);
  const metrics = await page.evaluate(() => {
    const visible = (el: Element) => {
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
    const canvas = document.querySelector('[data-canvas]')?.getBoundingClientRect();
    const top = document.querySelector('.v5-topbar')?.getBoundingClientRect();
    const rail = document.querySelector('[data-v7-rail]')?.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const area = canvas
      ? Math.max(0, Math.min(canvas.right, vw) - Math.max(canvas.left, 0)) *
        Math.max(0, Math.min(canvas.bottom, vh) - Math.max(canvas.top, 0))
      : 0;
    const primaries = Array.from(document.querySelectorAll('[data-primary-action]')).filter(visible);
    const dialogs = Array.from(
      document.querySelectorAll('.v5-floating, [role="dialog"]'),
    ).filter(visible);
    return {
      hasCanvas: Boolean(canvas),
      canvasPct: canvas ? Math.round((area / (vw * vh)) * 1000) / 10 : null,
      topH: top?.height ?? null,
      railW: rail?.width ?? null,
      primary: primaries.length,
      dialogs: dialogs.length,
      overflow: document.documentElement.scrollWidth - vw,
    };
  });
  expect(metrics.overflow, `${label} horizontal overflow`).toBeLessThanOrEqual(1);
  expect(metrics.primary, `${label} primary choices <= 3`).toBeLessThanOrEqual(3);
  expect(metrics.dialogs, `${label} one panel/dialog`).toBeLessThanOrEqual(1);
  if (options.canvas || metrics.hasCanvas) {
    expect(metrics.canvasPct, `${label} canvas >= 85%`).toBeGreaterThanOrEqual(85);
    if (metrics.topH !== null) {
      expect(metrics.topH, `${label} top bar <= 44px`).toBeLessThanOrEqual(44.5);
    }
    if (metrics.railW !== null) {
      expect(metrics.railW, `${label} rail <= 56px`).toBeLessThanOrEqual(56.5);
    }
  }
  await axeClean(page, label);
  await page.screenshot({
    path: resolve(process.cwd(), 'docs/screenshots/v7/stage78', `${combo}-${state}.png`),
    animations: 'disabled',
  });
}

async function openStudio(page: Page, lang: 'en' | 'fa') {
  await page.locator('.v5-home-card').first().click();
  await page.getByRole('button', { name: MESSAGES[lang].skip }).click();
  await page.locator('.v5-studio').waitFor();
}

async function openFeature(page: Page, feature: string) {
  await page.locator('[data-rail="more"]').click();
  await page.locator('.v5-advanced-panel').waitFor();
  await page.locator(`[data-v5-feature="${feature}"]`).click();
}

async function closeTop(page: Page) {
  await page.keyboard.press('Escape');
  await expect(page.locator('.v5-panel-layer')).toHaveCount(0);
}

test.describe('v7 stage 78 full screenshot/geometry/a11y matrix', () => {
  for (const lang of ['en', 'fa'] as const) {
    for (const theme of ['light', 'dark'] as const) {
      for (const { width, height } of SIZES) {
        for (const scale of ['100', '200'] as const) {
          const combo = `${lang}-${theme}-${width}x${height}-text${scale}`;
          test(`matrix ${combo}: ${STATES.length} screens geometry, axe, screenshots`, async ({
            browser,
          }) => {
            test.setTimeout(240_000);
            const context = await browser.newContext({
              viewport: { width, height },
              colorScheme: theme,
              locale: lang === 'fa' ? 'fa-IR' : 'en-US',
            });
            const page = await context.newPage();
            await fresh(page, lang, theme);
            if (scale === '200') {
              await page.evaluate(() => {
                document.documentElement.style.fontSize = '200%';
              });
            }
            await page.evaluate(() => document.fonts.ready);

            await record(page, combo, 'home');

            await openStudio(page, lang);
            await expect(page.locator('[data-v7-tip]').first()).toBeVisible();
            await record(page, combo, 'workspace-tip');
            await dismissTips(page);

            const beforeBlocks = await page.locator('.v5-block').count();
            await page.locator('.v5-tray-block').first().click();
            await expect(page.locator('.v5-block')).toHaveCount(beforeBlocks + 1);
            await dismissTips(page);
            await record(page, combo, 'workspace-blocks');

            // Long mixed fa/en project name in the top bar (dir=auto, no vertical text).
            const nameInput = page.locator('#v5-project-name-input');
            await nameInput.fill(LONG_NAME);
            await expect(nameInput).toHaveValue(LONG_NAME);
            await expect(nameInput).toHaveAttribute('dir', 'auto');
            await record(page, combo, 'long-string');
            await nameInput.fill(MESSAGES[lang].shortName);

            await page.locator('[data-rail="blocks"]').click();
            await page.locator('.v5-allblocks-panel').waitFor();
            await record(page, combo, 'panel-blocks');
            await closeTop(page);

            await page.locator('[data-rail="words"]').click();
            await page.locator('.v5-advanced-panel').waitFor();
            await record(page, combo, 'panel-words');
            await closeTop(page);

            await page.locator('[data-rail="try"]').click();
            await page.locator('.v5-run-panel').waitFor();
            await record(page, combo, 'panel-try');
            await closeTop(page);

            await page.locator('[data-rail="share"]').click();
            await page.locator('.v5-advanced-panel').waitFor();
            await record(page, combo, 'panel-export');
            await closeTop(page);
            await dismissTips(page);

            await page.locator('[data-rail="more"]').click();
            await page.locator('.v5-advanced-panel').waitFor();
            await record(page, combo, 'panel-more');

            await page.locator('[data-v5-feature="about"]').click();
            await page.locator('#about-title').waitFor();
            await record(page, combo, 'about');
            await closeTop(page);

            await openFeature(page, 'settings');
            await page.locator('#preferences-title').waitFor();
            await record(page, combo, 'settings');
            await closeTop(page);

            await openFeature(page, 'gallery');
            await page.locator('#gallery-title').waitFor();
            await record(page, combo, 'gallery');
            await closeTop(page);

            // Error state: break the first block's value, run, verify plain-words fix.
            await page.locator('.v5-block').first().click();
            const inspector = page.locator('.v5-block-editor');
            await inspector.waitFor();
            const valueInput = inspector.locator('input').last();
            await valueInput.fill('1 +');
            await page.keyboard.press('Escape');
            await expect(page.locator('.v5-block-editor')).toHaveCount(0);
            await page.locator('.v5-run-button').click();
            const errorCard = page.locator('.v5-error-card');
            await errorCard.waitFor();
            await expect(errorCard.locator('h3')).not.toBeEmpty();
            await expect(errorCard.locator('.v5-error-fix')).not.toBeEmpty();
            // The error card and any contextual tip are captured together.
            await record(page, combo, 'error');
            await closeTop(page);

            // Empty workspace: clear blocks in the saved project and reopen.
            await page.evaluate(() => {
              const raw = window.localStorage.getItem('syntaxia.studio.v1.project');
              if (!raw) throw new Error('project missing');
              const project = JSON.parse(raw);
              project.workspace.blocksJson = '[]';
              window.localStorage.setItem('syntaxia.studio.v1.project', JSON.stringify(project));
            });
            await page.reload({ waitUntil: 'networkidle' });
            if (scale === '200') {
              await page.evaluate(() => {
                document.documentElement.style.fontSize = '200%';
              });
            }
            await page.locator('.v5-home-card').nth(2).click();
            await page.locator('.v5-studio').waitFor();
            await dismissTips(page);
            await record(page, combo, 'workspace-empty');

            await context.close();
          });
        }
      }
    }
  }

  test('matrix covers every required screen across all 24 combos', async () => {
    const matrixScreens = [
      'home',
      'workspace-empty',
      'workspace-blocks',
      'workspace-tip',
      'panel-blocks',
      'panel-words',
      'panel-try',
      'panel-export',
      'panel-more',
      'about',
      'settings',
      'gallery',
      'error',
      'long-string',
    ];
    expect(new Set(matrixScreens)).toEqual(new Set(STATES));
  });
});

test.describe('v7 stage 78 beginner acceptance', () => {
  for (const lang of ['en', 'fa'] as const) {
    test(`beginner first success with mouse (${lang}) finishes under 3 minutes`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      await fresh(page, lang, 'light');
      const text = MESSAGES[lang];
      const started = Date.now();
      await page.locator('.v5-home-card').first().click();
      await page.locator('#v5-guide-name').fill(text.shortName);
      await page.getByRole('button', { name: text.next }).click();
      await page.locator('#v5-guide-word').fill(lang === 'fa' ? 'بگو' : 'speak');
      await page.getByRole('button', { name: text.next }).click();
      await page.getByRole('button', { name: text.addBlock }).click();
      await page.getByRole('button', { name: text.next }).click();
      await page.getByRole('button', { name: text.run }).click();
      await expect(page.getByText(text.done)).toBeVisible();
      const output = page.locator('.v5-output--guide');
      await expect(output).not.toBeEmpty();
      const elapsed = Date.now() - started;
      test.info().annotations.push({ type: 'beginner-mouse-ms', description: `${lang}=${elapsed}` });
      console.log(`v7 stage78 beginner mouse ${lang}: ${elapsed}ms`);
      expect(elapsed).toBeLessThan(180_000);
      await page.screenshot({
        path: resolve(
          process.cwd(),
          'docs/screenshots/v7/stage78',
          `beginner-mouse-${lang}-done.png`,
        ),
        animations: 'disabled',
      });
      await page.getByRole('button', { name: text.finish }).click();
      await expect(page.locator('.v5-studio')).toBeVisible();
      expect(await measureTextGeometry(page)).toEqual([]);
    });

    test(`beginner first success keyboard-only (${lang}) finishes under 3 minutes`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      await fresh(page, lang, 'light');
      const text = MESSAGES[lang];
      const started = Date.now();
      await page.locator('.v5-home-card').first().focus();
      await page.keyboard.press('Enter');
      await page.locator('#v5-guide-name').fill(text.shortName);
      const primary = page.locator('.v5-guided .v5-guide-actions__right .btn-primary').first();
      await primary.focus();
      await page.keyboard.press('Enter');
      await page.locator('#v5-guide-word').waitFor();
      await page.keyboard.press('Tab');
      await page.locator('#v5-guide-word').focus();
      await page.keyboard.type(lang === 'fa' ? 'بگو' : 'speak');
      await primary.focus();
      await page.keyboard.press('Enter');
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').first().focus();
      await page.keyboard.press('Enter');
      await page.locator('.v5-big-run').focus();
      await page.keyboard.press('Enter');
      await expect(page.getByText(text.done)).toBeVisible();
      await expect(page.locator('.v5-output--guide')).not.toBeEmpty();
      const elapsed = Date.now() - started;
      test.info().annotations.push({
        type: 'beginner-keyboard-ms',
        description: `${lang}=${elapsed}`,
      });
      console.log(`v7 stage78 beginner keyboard ${lang}: ${elapsed}ms`);
      expect(elapsed).toBeLessThan(180_000);
      await page.screenshot({
        path: resolve(
          process.cwd(),
          'docs/screenshots/v7/stage78',
          `beginner-keyboard-${lang}-done.png`,
        ),
        animations: 'disabled',
      });
      await page.getByRole('button', { name: text.finish }).click();
      await expect(page.locator('.v5-studio')).toBeVisible();
    });
  }
});

test.describe('v7 stage 78 weak-system budgets and latency', () => {
  test('typing keyword -> parse diagnostics <= 150ms median on small language', async ({ page }) => {
    test.setTimeout(60_000);
    await fresh(page, 'en', 'light');
    await openStudio(page, 'en');
    await openFeature(page, 'parser');
    await page.locator('#parser-source').waitFor();
    const sources = [
      'say "hi"',
      'say "hi"\nsay "there"',
      'say "hi"\nsay (',
      'say "hi"\nsay (1 + 2)',
      'box count = 1\nsay count',
      'say "hi"\nsay (',
    ];
    const timings: number[] = [];
    for (let index = 0; index < sources.length; index += 1) {
      const source = sources[index];
      const expectSuccess = index !== 2 && index !== 5;
      const started = Date.now();
      await page.locator('#parser-source').fill(source);
      if (expectSuccess) {
        await expect(page.locator('.parser-results .parser-success')).toBeVisible();
      } else {
        await expect(page.locator('.parser-results .parser-feedback')).toBeVisible();
      }
      timings.push(Date.now() - started);
    }
    const sorted = [...timings].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    console.log(`v7 stage78 typing->diagnostics ms: median=${median} p95=${p95} samples=${timings.join(',')}`);
    test.info().annotations.push({
      type: 'typing-latency-ms',
      description: JSON.stringify({ median, p95, samples: timings }),
    });
    expect(median).toBeLessThanOrEqual(150);
    expect(p95).toBeLessThanOrEqual(150);
  });

  test('cold start, idle heap, simple run and 200-block 4x trace are recorded against budgets', async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000);
    // Cold start to home interactive (median of 3 navigations on this host).
    const cold: number[] = [];
    for (let index = 0; index < 3; index += 1) {
      const started = Date.now();
      await page.goto('/');
      await page.locator('.v5-home-card').first().waitFor();
      cold.push(Date.now() - started);
    }
    cold.sort((a, b) => a - b);
    const coldMedian = cold[1];
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    const heapMb = async () => {
      const metrics = (await cdp.send('Performance.getMetrics')).metrics as Array<{
        name: string;
        value: number;
      }>;
      return (metrics.find((metric) => metric.name === 'JSHeapUsedSize')?.value ?? 0) / 1048576;
    };
    await fresh(page, 'en', 'light');
    const idleHeap = await heapMb();
    await openStudio(page, 'en');
    await dismissTips(page);
    const runStarted = Date.now();
    await page.locator('.v5-run-button').click();
    await page
      .locator('.v5-run-panel .v5-output, .v5-run-panel .v5-error-card')
      .first()
      .waitFor();
    const runMs = Date.now() - runStarted;
    await closeTop(page);

    // 200 blocks, 4x CPU throttle transform trace.
    await page.evaluate(() => {
      const raw = window.localStorage.getItem('syntaxia.studio.v1.project');
      if (!raw) throw new Error('project missing');
      const project = JSON.parse(raw);
      project.workspace.blocksJson = JSON.stringify(
        Array.from({ length: 200 }, (_, index) => ({
          id: `accept-${index}`,
          kind: 'print',
          value: `"line ${index}"`,
        })),
      );
      window.localStorage.setItem('syntaxia.studio.v1.project', JSON.stringify(project));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('.v5-home-card').nth(2).click();
    await page.locator('.v5-studio').waitFor();
    await dismissTips(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await page.waitForTimeout(600);
    const trace = await page.evaluate(async () => {
      const frames: number[] = [];
      const longTasks: number[] = [];
      let last = performance.now();
      let running = true;
      const loop = (now: number) => {
        frames.push(now - last);
        last = now;
        if (running) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      let observer: PerformanceObserver | null = null;
      try {
        observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) longTasks.push(entry.duration);
        });
        observer.observe({ type: 'longtask', buffered: false });
      } catch {
        observer = null;
      }
      const stage = document.querySelector('[data-v7-stage]') as HTMLElement;
      for (let step = 0; step < 30; step += 1) {
        stage.style.transform = `translate3d(${step * 4}px, 0px, 0) scale(${1 + (step % 5) * 0.05})`;
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      running = false;
      observer?.disconnect();
      const sorted = [...frames].sort((a, b) => a - b);
      return {
        p50: sorted.length ? Math.round(sorted[Math.floor(sorted.length * 0.5)] * 10) / 10 : 0,
        p95: sorted.length ? Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10 : 0,
        maxLongTask: longTasks.length ? Math.round(Math.max(...longTasks) * 10) / 10 : 0,
      };
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    console.log(
      `v7 stage78 weak budgets: coldMedian=${coldMedian}ms idleHeap=${idleHeap.toFixed(1)}MB run=${runMs}ms trace=${JSON.stringify(trace)}`,
    );
    test.info().annotations.push({
      type: 'stage78-weak-budgets',
      description: JSON.stringify({ coldMedian, idleHeap, runMs, trace }),
    });
    expect(coldMedian).toBeLessThanOrEqual(1500);
    expect(idleHeap).toBeLessThanOrEqual(16);
    expect(runMs).toBeLessThanOrEqual(300);
    expect(trace.p95).toBeLessThan(100);
    expect(trace.maxLongTask).toBeLessThan(200);
  });
});
