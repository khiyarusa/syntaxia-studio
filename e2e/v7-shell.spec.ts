import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { measureTextGeometry } from './helpers/textGeometry';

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

async function openStudio(page: Page, lang: 'en' | 'fa' = 'en') {
  await page.locator('.v5-home-card').first().click();
  await page
    .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
    .click();
  await page.locator('.v5-studio').waitFor();
}

async function geometry(page: Page) {
  return page.evaluate(() => {
    const rect = (sel: string) => document.querySelector(sel)?.getBoundingClientRect() ?? null;
    const canvas = rect('[data-canvas]');
    const top = rect('.v5-topbar');
    const rail = rect('[data-v7-rail]');
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const area = canvas
      ? Math.max(0, Math.min(canvas.right, vw) - Math.max(canvas.left, 0)) *
        Math.max(0, Math.min(canvas.bottom, vh) - Math.max(canvas.top, 0))
      : 0;
    return {
      canvasPct: rect('[data-canvas]') ? Math.round((area / (vw * vh)) * 1000) / 10 : null,
      canvasBox: canvas ? { x: canvas.x, y: canvas.y, w: canvas.width, h: canvas.height } : null,
      topH: top?.height ?? null,
      railW: rail?.width ?? null,
      railH: rail?.height ?? null,
      overflow: document.documentElement.scrollWidth - vw,
      railCount: document.querySelectorAll('[data-v7-rail] .v7-rail__item').length,
      primary: Array.from(document.querySelectorAll('[data-primary-action]')).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }).length,
      tips: Array.from(document.querySelectorAll('[data-v7-tip]')).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
      }).length,
      dialogs: Array.from(document.querySelectorAll('.v5-floating')).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }).length,
      panelMinWidth: (() => {
        const panel = document.querySelector('.v5-floating');
        return panel ? parseFloat(getComputedStyle(panel).minWidth) : null;
      })(),
    };
  });
}

test.describe('v7 stage 72 canvas-first shell', () => {
  test('geometry gate: canvas >=85% always, top <=44, rail <=56, panels never move canvas', async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const results: Array<{ label: string; pct: number }> = [];
    for (const lang of ['en', 'fa'] as const) {
      for (const theme of ['light', 'dark'] as const) {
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
          await fresh(page, lang, theme);
          if (width === 1280) {
            await page.screenshot({
              path: `docs/screenshots/v7/stage72-home-${lang}-${theme}.png`,
              animations: 'disabled',
            });
          }
          await openStudio(page, lang);
          const base = await geometry(page);
          const label = `${lang}-${theme}-${width}x${height}`;
          expect(base.canvasPct, `${label} canvas floor`).toBeGreaterThanOrEqual(85);
          expect(base.topH, `${label} top bar`).toBeLessThanOrEqual(44);
          expect(base.railW, `${label} rail width`).toBeLessThanOrEqual(56);
          expect(base.railCount, `${label} rail icons`).toBe(5);
          expect(base.primary, `${label} primary`).toBeLessThanOrEqual(3);
          expect(base.overflow, `${label} overflow`).toBeLessThanOrEqual(1);
          results.push({ label, pct: base.canvasPct ?? 0 });

          for (const open of [
            async () => {
              await page.locator('[data-rail="blocks"]').click();
              await page.locator('.v5-allblocks-panel').waitFor();
            },
            async () => {
              await page.locator('[data-rail="words"]').click();
              await page.locator('.v5-advanced-panel').waitFor();
            },
            async () => {
              await page.locator('[data-rail="try"]').click();
              await page.locator('.v5-run-panel').waitFor();
            },
            async () => {
              await page.locator('[data-rail="more"]').click();
              await page.locator('.v5-advanced-panel').waitFor();
            },
          ]) {
            await open();
            const withPanel = await geometry(page);
            expect(withPanel.canvasPct, `${label} canvas with panel`).toBeGreaterThanOrEqual(85);
            expect(withPanel.canvasBox, `${label} canvas box invariant`).toEqual(base.canvasBox);
            expect(withPanel.dialogs, `${label} one panel`).toBeLessThanOrEqual(1);
            if (withPanel.panelMinWidth !== null) {
              expect(withPanel.panelMinWidth, `${label} panel floor`).toBeGreaterThanOrEqual(180);
            }
            await page.keyboard.press('Escape');
          }

          if (width === 1280) {
            await page.screenshot({
              path: `docs/screenshots/v7/stage72-workspace-${lang}-${theme}.png`,
              animations: 'disabled',
            });
            await page.locator('.v5-panel-layer, .v5-advanced-panel').first().waitFor({ state: 'detached' }).catch(() => undefined);
            if (theme === 'light') {
              const axe = await new AxeBuilder({ page })
                .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
                .analyze();
              const serious = axe.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''));
              expect(serious).toEqual([]);
            }
          }
          await context.close();
        }
      }
    }
    const min = Math.min(...results.map((r) => r.pct));
    console.log(`v7 stage72 min canvas across 12 combos: ${min}%`);
    expect(min).toBeGreaterThanOrEqual(85);
  });

  test('contextual tips: one at a time, dismiss persists, second dismissal permanent', async ({
    page,
  }) => {
    await fresh(page, 'en', 'light');
    await openStudio(page);
    const tip = page.locator('[data-v7-tip]');
    await expect(tip).toHaveCount(1);
    await expect(tip.first()).toBeVisible();
    const tipId = await tip.first().getAttribute('data-v7-tip');
    await page.screenshot({
      path: 'docs/screenshots/v7/stage72-tip-en-light.png',
      animations: 'disabled',
    });
    const text = await tip.first().innerText();
    expect(text.length).toBeLessThanOrEqual(140);
    expect(await measureTextGeometry(page)).toEqual([]);
    // First dismissal hides; reload offers the same tip once more.
    await tip.first().getByRole('button', { name: 'Close tip' }).click();
    await expect(page.locator('[data-v7-tip]')).toHaveCount(0);
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('.v5-home-recent').click();
    await page.locator('.v5-studio').waitFor();
    const again = page.locator(`[data-v7-tip="${tipId}"]`);
    await expect(again).toBeVisible();
    await again.getByRole('button', { name: 'Close tip' }).click();
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('.v5-home-recent').click();
    await page.locator('.v5-studio').waitFor();
    await expect(page.locator('[data-v7-tip]')).toHaveCount(0);
  });

  test('panel lifecycle: active rail closes, Esc returns focus, resize floor holds', async ({ page }) => {
    await fresh(page, 'en', 'light');
    await openStudio(page);
    await page.locator('[data-rail="blocks"]').click();
    const panel = page.locator('.v5-allblocks-panel');
    await expect(panel).toBeVisible();
    await page.screenshot({
      path: 'docs/screenshots/v7/stage72-panel-en-light.png',
      animations: 'disabled',
    });
    await expect(page.locator('[data-rail="blocks"]')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('.v5-floating')).toHaveCount(0);
    await expect(page.locator('#v5-canvas')).toBeFocused();
    // Clicking the same rail icon toggles the collapsed panel closed.
    await page.locator('[data-rail="more"]').click();
    await expect(page.locator('.v5-advanced-panel')).toBeVisible();
    await page.locator('[data-rail="more"]').click();
    await expect(page.locator('.v5-floating')).toHaveCount(0);
    // Panel floor on a 1024 window.
    await page.setViewportSize({ width: 1024, height: 640 });
    await page.locator('[data-rail="words"]').click();
    await expect(page.locator('.v5-advanced-panel')).toBeVisible();
    const box = await page.locator('.v5-floating').boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(340);
    expect((await geometry(page)).canvasPct ?? 0).toBeGreaterThanOrEqual(85);
  });

  test('keyboard-only walkthrough: home -> make language -> place block -> run', async ({
    page,
  }) => {
    await fresh(page, 'en', 'light');
    await page.locator('.v5-home-card').first().focus();
    await page.keyboard.press('Enter');
    await page.locator('.v5-guide-step-0').waitFor();
    await page.locator('#v5-guide-name').fill('Key Talk');
    await page.locator('#v5-guide-name').press('Enter').catch(() => undefined);
    await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').first().focus();
    await page.keyboard.press('Enter');
    await page.locator('.v5-guide-step-1').waitFor();
    await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').first().focus();
    await page.keyboard.press('Enter');
    await page.locator('.v5-guide-step-2').waitFor();
    await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').first().focus();
    await page.keyboard.press('Enter');
    await page.locator('.v5-guide-step-3').waitFor();
    await page.locator('.v5-big-run').focus();
    await page.keyboard.press('Enter');
    await page.locator('.v5-guide-step-4').waitFor();
    await expect(page.locator('.v5-guide-step-4')).toContainText('It worked');
  });
});
