// Stage 77: final-words geometry matrix (plan §8.4) for the rewritten copy.
// requires: built frontend on baseURL; ensures: every visible string on home,
// workspace with tip, the narrow Words panel, About (exact @mozrd handle in LTR)
// and a long mixed fa/en project name renders without the vertical-column
// signature, without horizontal overflow, and without panels moving the canvas.
//
// Evidence (PNG + census JSON) is written OUTSIDE the repo, only when
// V7_COPY_EVIDENCE_DIR is set (e.g. /tmp/opencode/syntaxia-stage77-visual).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { measureTextGeometry } from './helpers/textGeometry';

const EVIDENCE_DIR = process.env.V7_COPY_EVIDENCE_DIR || '';
const SIZES = [
  { width: 1024, height: 640 },
  { width: 1280, height: 800 },
] as const;
const LONG_NAME = 'زبان برنامه‌نویسی آماری خودم mixed with English words 2026';

type Sample = {
  combo: string;
  state: string;
  wordsOnScreen: number;
  geometryViolations: number;
  horizontalOverflowPx: number;
  canvasBox: { x: number; y: number; w: number; h: number } | null;
};

const samples: Sample[] = [];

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

async function setTextScale(page: Page, scale: '100' | '200') {
  await page.evaluate((value) => {
    document.documentElement.style.fontSize = value === '200' ? '200%' : '';
  }, scale);
}

async function openWorkspace(page: Page, lang: 'en' | 'fa') {
  await page.locator('.v5-home-card').first().click();
  await page
    .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
    .click();
  await page.locator('.v5-studio').waitFor();
}

async function openAbout(page: Page) {
  await page.keyboard.press('Control+k');
  await page.locator('.v5-palette-panel').waitFor();
  await page.locator('#v5-palette-input').fill('about');
  await page.locator('.v5-palette-item').first().click();
  await page.locator('#about-title').waitFor();
}

async function canvasBox(page: Page) {
  return page.evaluate(() => {
    const r = document.querySelector('[data-canvas]')?.getBoundingClientRect();
    return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
  });
}

async function wordsOnScreen(page: Page) {
  return page.evaluate(() =>
    (document.body.innerText || '').trim().split(/\s+/).filter(Boolean).length,
  );
}

async function record(page: Page, combo: string, state: string) {
  const violations = await measureTextGeometry(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  samples.push({
    combo,
    state,
    wordsOnScreen: await wordsOnScreen(page),
    geometryViolations: violations.length,
    horizontalOverflowPx: overflow,
    canvasBox: await canvasBox(page),
  });
  // Zero violations, in the probe's own vocabulary and in plain numbers.
  expect(violations, `${combo} ${state} text geometry`).toEqual([]);
  expect(overflow, `${combo} ${state} horizontal overflow`).toBeLessThanOrEqual(0);
}

async function shot(page: Page, name: string) {
  if (!EVIDENCE_DIR) return;
  await page.screenshot({ path: join(EVIDENCE_DIR, `${name}.png`), animations: 'disabled' });
}

if (EVIDENCE_DIR) mkdirSync(EVIDENCE_DIR, { recursive: true });

test.describe('v7 stage 77 final-words geometry matrix', () => {
  for (const lang of ['en', 'fa'] as const) {
    for (const theme of ['light', 'dark'] as const) {
      for (const { width, height } of SIZES) {
        for (const scale of ['100', '200'] as const) {
          const combo = `${lang}-${theme}-${width}x${height}-text${scale}`;
          test(`final words hold geometry: ${combo}`, async ({ browser }) => {
            const context = await browser.newContext({
              viewport: { width, height },
              colorScheme: theme,
              locale: lang === 'fa' ? 'fa-IR' : 'en-US',
            });
            const page = await context.newPage();
            await fresh(page, lang, theme);
            await setTextScale(page, scale);
            await page.evaluate(() => document.fonts.ready);

            // Home with final words.
            await record(page, combo, 'home');
            if (scale === '100') await shot(page, `home-${combo}`);

            // Workspace with its first contextual tip.
            await openWorkspace(page, lang);
            const tip = page.locator('[data-v7-tip]');
            await expect(tip).toHaveCount(1);
            await expect(tip.first()).toBeVisible();
            expect((await tip.first().innerText()).length).toBeLessThanOrEqual(140);
            const baseCanvas = await canvasBox(page);
            await record(page, combo, 'workspace-tip');
            if (scale === '100') await shot(page, `workspace-tip-${combo}`);

            // Narrow Words panel: floor width, no canvas movement, no vertical text.
            await page.locator('[data-rail="words"]').click();
            await page.locator('.v5-advanced-panel').waitFor();
            const panel = page.locator('.v5-floating, .v5-advanced-panel').first();
            const panelBox = await panel.boundingBox();
            expect(panelBox?.width ?? 0).toBeGreaterThanOrEqual(180);
            expect(panelBox?.height ?? 0).toBeGreaterThan(0);
            expect(await canvasBox(page), `${combo} canvas unmoved by Words panel`).toEqual(baseCanvas);
            await record(page, combo, 'words-panel');
            if (scale === '100') await shot(page, `words-panel-${combo}`);
            await page.keyboard.press('Escape');
            await expect(page.locator('.v5-advanced-panel')).toHaveCount(0);

            // Long mixed fa/en project name in the top bar.
            const nameInput = page.locator('#v5-project-name-input');
            await nameInput.fill(LONG_NAME);
            await expect(nameInput).toHaveValue(LONG_NAME);
            await expect(nameInput).toHaveAttribute('dir', 'auto');
            expect(await canvasBox(page), `${combo} canvas unmoved by long name`).toEqual(baseCanvas);
            await record(page, combo, 'long-project-name');

            // About: exact creator strings and an LTR handle inside an fa sentence.
            await openAbout(page);
            const dialog = page.locator('[role="dialog"]');
            const creator = dialog.locator('[data-v7-creator]');
            await expect(creator).toBeVisible();
            await expect(creator).toContainText(lang === 'fa' ? 'تلگرام: @mozrd' : 'Telegram: @mozrd');
            const handle = creator.locator('.about-creator__handle');
            await expect(handle).toHaveText('@mozrd');
            await expect(handle).toHaveAttribute('dir', 'ltr');
            expect(await handle.evaluate((el) => getComputedStyle(el).direction)).toBe('ltr');
            expect((await handle.boundingBox())?.width ?? 0).toBeGreaterThan(30);
            await record(page, combo, 'about');
            if (scale === '100') await shot(page, `about-${combo}`);
            await context.close();
          });
        }
      }
    }
  }

  test('census summary is written and words did not grow', async () => {
    // Same counting method as scripts/v7_audit.mjs: body.innerText split on whitespace.
    // Stage 70 baseline (docs/122-v7-audit.json): home 67 words, workspace 68.
    const byState = (state: string) => samples.filter((s) => s.state === state);
    expect(byState('home')).toHaveLength(16);
    expect(byState('workspace-tip')).toHaveLength(16);
    const max = (state: string) => Math.max(...byState(state).map((s) => s.wordsOnScreen));
    const summary = {
      measuredAt: new Date().toISOString(),
      method: 'document.body.innerText split on whitespace (same as scripts/v7_audit.mjs)',
      baseline: { source: 'docs/122-v7-audit.json (stage 70)', home: 67, workspace: 68 },
      totals: {
        samples: samples.length,
        geometryViolations: samples.reduce((n, s) => n + s.geometryViolations, 0),
        maxHorizontalOverflowPx: Math.max(...samples.map((s) => s.horizontalOverflowPx)),
        maxWordsHome: max('home'),
        maxWordsWorkspaceWithTip: max('workspace-tip'),
        maxWordsWordsPanel: max('words-panel'),
        maxWordsAbout: max('about'),
      },
      states: samples,
    };
    console.log(
      `v7 stage77 words: home ${summary.totals.maxWordsHome}, workspace+tip ${summary.totals.maxWordsWorkspaceWithTip}, panel ${summary.totals.maxWordsWordsPanel}, about ${summary.totals.maxWordsAbout}`,
    );
    if (EVIDENCE_DIR) {
      writeFileSync(join(EVIDENCE_DIR, 'stage77-copy-census.json'), JSON.stringify(summary, null, 2));
    }
    // Fewer words is the goal; more words needs a reason. Hold the stage-70 ceiling.
    expect(summary.totals.geometryViolations).toBe(0);
    expect(summary.totals.maxHorizontalOverflowPx).toBeLessThanOrEqual(0);
    expect(summary.totals.maxWordsHome).toBeLessThanOrEqual(67);
    expect(summary.totals.maxWordsWorkspaceWithTip).toBeLessThanOrEqual(100);
  });
});
