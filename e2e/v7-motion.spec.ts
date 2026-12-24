import { expect, test, type Page } from '@playwright/test';
import { measureTextGeometry } from './helpers/textGeometry';

async function fresh(page: Page, lang: 'en' | 'fa' = 'en', theme: 'light' | 'dark' = 'light') {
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
  await fresh(page, lang);
  await page.locator('.v5-home-card').first().click();
  await page
    .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
    .click();
  await page.locator('.v5-studio').waitFor();
}

test.describe('v7 stage 74 animation system', () => {
  for (const lang of ['en', 'fa'] as const) {
    test(`reduced motion collapses animations to <=80ms fades (${lang}) + screenshot`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        reducedMotion: 'reduce',
        locale: lang === 'fa' ? 'fa-IR' : 'en-US',
      });
      const page = await context.newPage();
      await openStudio(page, lang);
      const durations = await page.evaluate(() => {
        const sample = Array.from(document.querySelectorAll('.v5-floating, .v5-block, .v7-rail__item, .v7-tip, .v7-panel'));
        return sample.map((el) => {
          const s = getComputedStyle(el);
          return {
            transition: Math.max(...s.transitionDuration.split(',').map((d) => parseFloat(d) * 1000)),
            animation: Math.max(...s.animationDuration.split(',').map((d) => parseFloat(d) * 1000)),
          };
        });
      });
      for (const d of durations) {
        expect(d.transition, 'transition <= 80ms').toBeLessThanOrEqual(80);
        expect(d.animation, 'animation <= 80ms').toBeLessThanOrEqual(80);
      }
      // Gold-thread draw has no animation under reduced motion.
      const threadAnimation = await page.evaluate(() => {
        const el = document.createElement('span');
        el.className = 'v7-thread';
        document.body.appendChild(el);
        const name = getComputedStyle(el).animationName;
        el.remove();
        return name;
      });
      expect(threadAnimation).not.toBe('v7-thread-draw');
      expect(await measureTextGeometry(page)).toEqual([]);
      await page.screenshot({
        path: `docs/screenshots/v7/stage74-reduced-${lang}.png`,
        animations: 'disabled',
      });
      await context.close();
    });
  }

  test('quality tiers: manual override persists, drops shadows, announced in settings + Advanced', async ({
    page,
  }) => {
    await openStudio(page);
    // Open Quick settings through the palette (quiet door).
    await page.keyboard.press('Control+k');
    await page.locator('#v5-palette-input').fill('Quick settings');
    const item = page.locator('.v5-palette-item').filter({ hasText: /Quick settings/i }).first();
    await item.waitFor();
    await item.click();
    const panel = page.locator('.v5-quick-settings');
    await expect(panel).toBeVisible();
    const quality = panel.locator('fieldset').filter({ hasText: 'Visual quality' });
    await quality.getByRole('button', { name: 'Light', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-v7-quality', 'light');
    await expect(panel.locator('[data-v7-quality-now]')).toContainText('Light');
    const shadow = await page.evaluate(() => getComputedStyle(document.querySelector('.v5-floating')!).boxShadow);
    expect(shadow).toBe('none');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-v7-quality', 'light');
    await page.locator('.v5-home-recent').click();
    await page.locator('.v5-studio').waitFor();
    await page.locator('.v5-advanced-trigger').click();
    await expect(page.locator('[data-v7-advanced-quality]')).toContainText('Light');
    await page.keyboard.press('Escape');
  });

  test('theme + language switch mid-flight never produces vertical text', async ({ page }) => {
    await openStudio(page, 'en');
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'dark';
    });
    await page.waitForTimeout(60);
    expect(await measureTextGeometry(page)).toEqual([]);
    await page.locator('.v5-topbar .lang-toggle__option').nth(1).click();
    await page.waitForTimeout(60);
    expect(await measureTextGeometry(page)).toEqual([]);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });
});
