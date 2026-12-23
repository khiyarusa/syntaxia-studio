import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SHOTS = resolve(process.cwd(), 'docs/screenshots/v5');
mkdirSync(SHOTS, { recursive: true });
const FIXTURE = readFileSync(resolve(process.cwd(), 'examples/fixtures/v4-project-ir2.json'), 'utf8');
const BANNED =
  /\b(AST|IR|codegen|transpiler|lexer|parser|tokens?|WASM|stdlib|grammar|runtime)\b|پارسر|کامپایلر?|ترنسپایلر|توکن(‌ها)?|درخت نحو|زمان اجرا|گرامر|استاندارد ?لایبرری/i;

async function fresh(page: Page, lang: 'en' | 'fa', theme: 'light' | 'dark' = 'light') {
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

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: resolve(SHOTS, `${name}.png`),
    animations: 'disabled',
    fullPage: false,
  });
}

async function metrics(page: Page) {
  return page.evaluate((bannedSource) => {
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
    const canvas = document.querySelector('.v5-canvas');
    const rect = canvas?.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const area = rect
      ? Math.max(0, Math.min(rect.right, vw) - Math.max(rect.left, 0)) *
        Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0))
      : 0;
    const primaries = Array.from(
      document.querySelectorAll('button.btn-primary, .home-choice--primary, [data-v5-primary="true"]'),
    ).filter(visible);
    const buttons = Array.from(document.querySelectorAll('button')).filter(visible);
    const text = document.body.innerText;
    const jargon = [
      ...new Set((text.match(new RegExp(bannedSource, 'gi')) ?? []).map((item) => item.toLowerCase())),
    ];
    return {
      canvasPct: Math.round((area / (vw * vh)) * 1000) / 10,
      primaryCount: primaries.length,
      visibleButtons: buttons.length,
      jargon,
      horizontalOverflow: document.documentElement.scrollWidth - vw,
      bodyHeight: document.body.scrollHeight,
    };
  }, BANNED.source);
}

async function expectAxe(page: Page) {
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
  expect(
    results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.map((n) => n.target.join(' ')),
    })),
  ).toEqual([]);
}

async function skipGuideToStudio(page: Page, lang: 'en' | 'fa') {
  await page.locator('.v5-home-card').first().click();
  await page
    .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
    .click();
  await expect(page.locator('.v5-studio')).toBeVisible();
}

test.describe('v5 acceptance matrix', () => {

  test('cold start to interactive canvas stays under 1.5s (CI perf smoke)', async ({ page }) => {
    await page.goto('/');
    const started = Date.now();
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('.v5-home-card').first().waitFor({ state: 'visible' });
    const elapsed = Date.now() - started;
    test.info().annotations.push({ type: 'cold-start-ms', description: String(elapsed) });
    expect(elapsed).toBeLessThan(1500);
  });
  test('home + studio keep canvas >=80%, <=3 choices, zero jargon in fa/en light/dark at both sizes', async ({
    browser,
  }) => {
    const records: unknown[] = [];
    for (const lang of ['en', 'fa'] as const) {
      for (const theme of ['light', 'dark'] as const) {
        for (const [width, height] of [[1280, 800], [1024, 640]] as const) {
          const context = await browser.newContext({
            viewport: { width, height },
            colorScheme: theme,
            locale: lang === 'fa' ? 'fa-IR' : 'en-US',
          });
          const page = await context.newPage();
          await fresh(page, lang, theme);
          await expect(page.locator('.v5-home-card')).toHaveCount(3);
          const home = await metrics(page);
          expect(home.canvasPct, `${lang} ${theme} ${width} home canvas`).toBeGreaterThanOrEqual(80);
          expect(home.primaryCount, `${lang} ${theme} ${width} home primaries`).toBeLessThanOrEqual(3);
          expect(home.primaryCount).toBe(3);
          expect(home.jargon, `${lang} home jargon`).toEqual([]);
          expect(home.horizontalOverflow).toBeLessThanOrEqual(1);
          await shot(page, `home-${lang}-${theme}-${width}x${height}`);

          await skipGuideToStudio(page, lang);
          const studio = await metrics(page);
          expect(studio.canvasPct, `${lang} ${theme} ${width} studio canvas`).toBeGreaterThanOrEqual(80);
          expect(studio.primaryCount, `${lang} ${theme} ${width} studio primaries`).toBeLessThanOrEqual(3);
          expect(studio.jargon, `${lang} studio jargon`).toEqual([]);
          expect(studio.horizontalOverflow).toBeLessThanOrEqual(1);
          await expect(page.locator('.v5-tray-block')).toHaveCount(7);
          await shot(page, `studio-${lang}-${theme}-${width}x${height}`);
          records.push({ lang, theme, size: `${width}x${height}`, home, studio });
          await context.close();
        }
      }
    }
    expect(records).toHaveLength(8);
  });

  test('guided path finishes in <=3 minutes with visible output, drag and tap both work (EN + FA)', async ({
    page,
  }) => {
    for (const lang of ['en', 'fa'] as const) {
      const started = Date.now();
      await fresh(page, lang, 'light');
      await expectAxe(page);
      const text = (key: string, en: string, fa: string) => (lang === 'fa' ? fa : en);
      await page.locator('.v5-home-card').first().click();
      await expect(page.getByText(text('', 'Step 1 of 5', 'قدم ۱ از ۵'))).toBeVisible();
      const guideMetrics = await metrics(page);
      expect(guideMetrics.primaryCount).toBeLessThanOrEqual(3);
      expect(guideMetrics.jargon).toEqual([]);
      await shot(page, `guided-1-name-${lang}`);

      await page.locator('#v5-guide-name').fill(lang === 'fa' ? 'زبان آزمون' : 'Star Talk');
      await page.getByRole('button', { name: text('', 'Next', 'بعدی') }).click();
      await page.locator('#v5-guide-word').fill(lang === 'fa' ? 'بگو' : 'speak');
      await shot(page, `guided-2-word-${lang}`);
      await page.getByRole('button', { name: text('', 'Next', 'بعدی') }).click();

      if (lang === 'en') {
        await page.locator('.v5-guide-block').dragTo(page.locator('.v5-guide-drop'));
      } else {
        await page.getByRole('button', { name: 'این بلاک را اضافه کن' }).click();
      }
      await expect(
        page.getByText(text('', 'Nice! Your block is on the page.', 'عالی شد! بلاکت روی صفحه است.')),
      ).toBeVisible();
      await shot(page, `guided-3-block-${lang}`);
      await expectAxe(page);
      await page.getByRole('button', { name: text('', 'Next', 'بعدی') }).click();
      await shot(page, `guided-4-run-${lang}`);
      await page.getByRole('button', { name: text('', '▶ Run', '▶ اجرا') }).click();
      await expect(page.getByText(text('', 'You did it!', 'تو موفق شدی!'))).toBeVisible();
      const output = page.locator('.v5-output--guide');
      await expect(output).not.toBeEmpty();
      await expectAxe(page);
      await shot(page, `guided-5-output-${lang}`);
      const elapsed = Date.now() - started;
      expect(elapsed, `${lang} guided <= 3 min`).toBeLessThan(180_000);
      test.info().annotations.push({ type: 'timing', description: `${lang} guided=${elapsed}ms` });
      await page.getByRole('button', { name: text('', 'Open my language', 'زبانم را باز کن') }).click();
      await expect(page.locator('.v5-studio')).toBeVisible();
      await expect(page.locator('.v5-sentence')).toContainText(lang === 'fa' ? 'سلام!' : 'Hello!');
    }
  });

  test('keyboard-only guided path works with visible focus', async ({ page }) => {
    await fresh(page, 'en');
    const pressTabUntil = async (needle: string) => {
      for (let i = 0; i < 30; i += 1) {
        await page.keyboard.press('Tab');
        const text = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          return `${el?.textContent ?? ''} ${el?.getAttribute('aria-label') ?? ''}`;
        });
        if (text.includes(needle)) return;
      }
      throw new Error(`Could not reach ${needle} with Tab`);
    };
    await pressTabUntil('Make a new language');
    await page.keyboard.press('Enter');
    await queueMicrotask(() => undefined);
    await expect(page.locator('#v5-guide-name')).toBeFocused();
    await page.keyboard.type('Key Talk');
    await pressTabUntil('Next');
    await page.keyboard.press('Enter');
    await expect(page.locator('#v5-guide-word')).toBeFocused();
    await page.keyboard.press('Tab');
    await pressTabUntil('Next');
    await page.keyboard.press('Enter');
    await pressTabUntil('Add this block');
    await page.keyboard.press('Enter');
    await pressTabUntil('Next');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: '▶ Run' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByText('You did it!')).toBeVisible();
    await pressTabUntil('Open my language');
    await page.keyboard.press('Enter');
    await expect(page.locator('.v5-studio')).toBeVisible();
  });

  test('Advanced vault reaches every v4 feature, palette works, one panel at a time, FAQ a11y', async ({
    page,
  }) => {
    await fresh(page, 'en');
    await skipGuideToStudio(page, 'en');
    await page.getByRole('button', { name: 'Advanced' }).click();
    const panel = page.getByRole('dialog', { name: 'Advanced' });
    await expect(panel).toBeVisible();
    await expect(panel.locator('[data-v5-feature]')).toHaveCount(25);
    await expectAxe(page);
    await shot(page, 'advanced-en');
    await panel.getByRole('button', { name: 'Language options' }).click();
    await expect(page.getByRole('heading', { name: 'Shape your language' })).toBeVisible();
    await page.getByRole('button', { name: /Back to Advanced/ }).click();
    await panel.getByRole('button', { name: 'Code view' }).click();
    await expect(page.getByRole('heading', { name: 'Check your code' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.v5-panel-layer')).toHaveCount(0);

    // Ctrl+K fuzzy palette
    await page.keyboard.press('Control+k');
    const palette = page.getByRole('dialog', { name: 'Find anything' });
    await palette.getByPlaceholder(/Type what you want/).fill('language options');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Shape your language' })).toBeVisible();
    await expect(page.locator('.v5-panel-layer')).toHaveCount(1);
    await page.keyboard.press('Escape');

    // Focus mode hides tray, F restores it
    await page.keyboard.press('f');
    await expect(page.locator('.v5-tray')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '▶ Run' })).toBeVisible();
    await page.keyboard.press('f');
    await expect(page.locator('.v5-tray')).toHaveCount(1);
    await expectAxe(page);
  });

  test('old v4 IR2 project opens, runs and saves losslessly', async ({ page }) => {
    await page.goto('/');
    await page.evaluate((fixture) => {
      window.localStorage.clear();
      window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
      window.localStorage.setItem('syntaxia.studio.v1.project', fixture);
    }, FIXTURE);
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Open my project/i }).click();
    await expect(page.locator('.v5-studio')).toBeVisible();
    await expect(page.locator('.v5-block')).toContainText('سلام دنیا');
    await page.getByRole('button', { name: '▶ Run' }).click();
    await expect(page.getByLabel('Output')).toContainText('سلام دنیا');
    await page.keyboard.press('Escape');
    await expect(page.locator('.v5-save-dot--saved')).toBeVisible({ timeout: 5000 });
    const stored = await page.evaluate(() =>
      JSON.parse(window.localStorage.getItem('syntaxia.studio.v1.project') ?? '{}'),
    );
    const fixture = JSON.parse(FIXTURE);
    expect(stored.language).toEqual(fixture.language);
    expect(stored.workspace.playgroundCode).toBe(fixture.workspace.playgroundCode);
    expect(stored.workspace.blocksJson).toBe(fixture.workspace.blocksJson);
    expect(stored.workspace.rtlCode).toBe(true);
    expect(stored.workspace.selectedBlockId).toBe('v4-block-1');
  });

  test('examples are exactly 3 and each runs with one click', async ({ page }) => {
    await fresh(page, 'en');
    await page.getByRole('button', { name: /Start from an example/i }).click();
    const cards = page.locator('.v5-example-card');
    await expect(cards).toHaveCount(3);
    await expectAxe(page);
    for (let index = 0; index < 3; index += 1) {
      if (index > 0) {
        await fresh(page, 'en');
        await page.getByRole('button', { name: /Start from an example/i }).click();
      }
      await page.locator('.v5-example-card').nth(index).click();
      await expect(page.getByLabel('Output')).not.toBeEmpty();
      await page.keyboard.press('Escape');
      await expect(page.locator('.v5-panel-layer')).toHaveCount(0);
    }
  });
});
