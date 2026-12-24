import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const SHOTS = resolve(process.cwd(), 'docs/screenshots/v6');
mkdirSync(SHOTS, { recursive: true });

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

async function axeClean(page: Page) {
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
    results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target.join(' ')) })),
  ).toEqual([]);
}

async function goldRatio(page: Page, png: Buffer): Promise<number> {
  const base64 = png.toString('base64');
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const { data: pixels } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let gold = 0;
    const total = pixels.length / 4;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      // Saturated warm gold family (accent fills, borders, glows).
      if (r > 170 && g > 110 && b < 150 && r - b > 70 && g - b > 30) gold += 1;
    }
    return Math.round((gold / total) * 1000) / 10;
  }, base64);
}

test.describe('v6 stage 61 design system 4.0', () => {
  test('component kit renders in fa/en light/dark, passes axe and has no overflow', async ({
    browser,
  }) => {
    for (const lang of ['en', 'fa'] as const) {
      for (const theme of ['light', 'dark'] as const) {
        const context = await browser.newContext({
          viewport: { width: 1280, height: 800 },
          colorScheme: theme,
          locale: lang === 'fa' ? 'fa-IR' : 'en-US',
        });
        const page = await context.newPage();
        await fresh(page, lang, theme);
        await page.goto('/?kit=1', { waitUntil: 'networkidle' });
        await page.locator('[data-v6-kit="true"]').waitFor();
        await page.evaluate(() => document.fonts.ready);
        await axeClean(page);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `${lang}-${theme} kit overflow`).toBeLessThanOrEqual(1);
        const shot = await page.screenshot({ animations: 'disabled' });
        await page.screenshot({
          path: resolve(SHOTS, `kit-${lang}-${theme}.png`),
          animations: 'disabled',
        });
        const ratio = await goldRatio(page, shot);
        test.info().annotations.push({ type: `gold-${lang}-${theme}`, description: `${ratio}%` });
        expect(ratio, `${lang}-${theme} gold <= 5%`).toBeLessThanOrEqual(5);
        await context.close();
      }
    }
  });

  test('home and studio v6 tokens measured: gold <=5% of pixels, no overflow, axe clean', async ({
    browser,
  }) => {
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
          const homeShot = await page.screenshot({ animations: 'disabled' });
          await page.screenshot({
            path: resolve(SHOTS, `stage61-home-${lang}-${theme}-${width}x${height}.png`),
            animations: 'disabled',
          });
          const homeGold = await goldRatio(page, homeShot);
          test.info().annotations.push({
            type: `home-gold-${lang}-${theme}-${width}`,
            description: `${homeGold}%`,
          });
          expect(homeGold, `${lang}-${theme}-${width} home gold`).toBeLessThanOrEqual(5);
          if (width === 1280) await axeClean(page);
          let overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          );
          expect(overflow).toBeLessThanOrEqual(1);
          await page.locator('.v5-home-card').first().click();
          await page.getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' }).click();
          await page.locator('.v5-studio').waitFor();
          const studioShot = await page.screenshot({ animations: 'disabled' });
          await page.screenshot({
            path: resolve(SHOTS, `stage61-studio-${lang}-${theme}-${width}x${height}.png`),
            animations: 'disabled',
          });
          const studioGold = await goldRatio(page, studioShot);
          test.info().annotations.push({
            type: `studio-gold-${lang}-${theme}-${width}`,
            description: `${studioGold}%`,
          });
          expect(studioGold, `${lang}-${theme}-${width} studio gold`).toBeLessThanOrEqual(5);
          if (width === 1280) await axeClean(page);
          overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          );
          expect(overflow).toBeLessThanOrEqual(1);
          await context.close();
        }
      }
    }
  });

  test('stage 62 shell state screenshot matrix (panels, intent, focus) fa/en light/dark both sizes', async ({
    browser,
  }) => {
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
          const snap = async (state: string) => {
            await page.screenshot({
              path: resolve(SHOTS, `stage62-${state}-${lang}-${theme}-${width}x${height}.png`),
              animations: 'disabled',
            });
          };
          await page.locator('.v5-home-card').nth(1).click();
          await page.locator('.v5-examples-panel').waitFor();
          await snap('examples');
          await page.keyboard.press('Escape');
          await page.locator('.v5-home-card').first().click();
          await page
            .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
            .click();
          await page.locator('.v5-studio').waitFor();

          await page.locator('#v5-intent-input').fill(lang === 'fa' ? 'تکرار' : 'say hello');
          await page.locator('.v5-intent__results').waitFor();
          await snap('intent');
          await page.locator('#v5-intent-input').fill('');

          await page.keyboard.press('Control+k');
          await page.locator('.v5-palette-panel').waitFor();
          await snap('palette');
          await page.keyboard.press('Escape');

          await page.locator('.v5-advanced-trigger').click();
          await page.locator('.v5-advanced-panel').waitFor();
          await snap('advanced');
          await page.keyboard.press('Escape');

          await page.locator('.v5-tray__all').click();
          await page.locator('.v5-allblocks-panel').waitFor();
          await snap('allblocks');
          await page.keyboard.press('Escape');

          await page.locator('.v5-run-button').click();
          await page.locator('.v5-run-panel').waitFor();
          await page.locator('.v5-run-panel .v5-output, .v5-run-panel .v5-error-card').first().waitFor();
          await snap('run');
          await page.keyboard.press('Escape');

          await page.keyboard.press('f');
          await expect(page.locator('.v5-tray')).toHaveCount(0);
          await snap('focus');
          await page.keyboard.press('f');
          await context.close();
        }
      }
    }
  });
});
