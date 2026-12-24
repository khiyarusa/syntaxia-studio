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

async function openAboutViaPalette(page: Page, lang: 'en' | 'fa') {
  await page.locator('.v5-home-card').first().click();
  await page
    .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
    .click();
  await page.locator('.v5-studio').waitFor();
  // Creator corner is absent from workspace canvas.
  await expect(page.getByText('@mozrd')).toHaveCount(0);
  await page.keyboard.press('Control+k');
  await page.locator('.v5-palette-panel').waitFor();
  await page.locator('#v5-palette-input').fill('about');
  await page.locator('.v5-palette-item').first().click();
  await page.locator('#about-title').waitFor();
}

test.describe('v7 stage 76 creator corner', () => {
  for (const lang of ['en', 'fa'] as const) {
    test(`About shows exact creator strings, LTR handle, version + licence (${lang})`, async ({
      page,
    }) => {
      await fresh(page, lang);
      // Absent from home too.
      await expect(page.getByText('@mozrd')).toHaveCount(0);
      await openAboutViaPalette(page, lang);
      const dialog = page.locator('[role="dialog"]');
      const creator = dialog.locator('[data-v7-creator]');
      await expect(creator).toBeVisible();
      if (lang === 'en') {
        await expect(creator).toContainText('Made by Amin');
        await expect(creator).toContainText('Telegram: @mozrd');
      } else {
        await expect(creator).toContainText('ساختهٔ امین');
        await expect(creator).toContainText('تلگرام: @mozrd');
      }
      const handle = creator.locator('.about-creator__handle');
      await expect(handle).toHaveText('@mozrd');
      await expect(handle).toHaveAttribute('dir', 'ltr');
      const handleDir = await handle.evaluate((el) => getComputedStyle(el).direction);
      expect(handleDir).toBe('ltr');
      const handleBox = await handle.boundingBox();
      expect(handleBox?.width ?? 0).toBeGreaterThan(30);
      await expect(dialog).toContainText(/\d+\.\d+\.\d+/);
      await expect(dialog).toContainText('MIT OR Apache-2.0');
      expect(await measureTextGeometry(page)).toEqual([]);
      await page.screenshot({
        path: `docs/screenshots/v7/stage76-about-${lang}.png`,
        animations: 'disabled',
      });
    });
  }

  test('About is reachable from Quick settings', async ({ page }) => {
    await fresh(page, 'en');
    await page.locator('.v5-home-card').first().click();
    await page.getByRole('button', { name: 'Skip guide' }).click();
    await page.locator('.v5-studio').waitFor();
    await page.keyboard.press('Control+k');
    await page.locator('#v5-palette-input').fill('Quick settings');
    await page.locator('.v5-palette-item').filter({ hasText: /Quick settings/i }).first().click();
    await page.locator('.v5-quick-settings').getByRole('button', { name: 'About this app' }).click();
    await expect(page.locator('#about-title')).toBeVisible();
    await expect(page.locator('[data-v7-creator]')).toContainText('Made by Amin');
  });
});
