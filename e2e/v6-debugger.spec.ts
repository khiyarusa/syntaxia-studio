import { expect, test, type Page } from '@playwright/test';

async function fresh(page: Page, lang: 'en' | 'fa') {
  await page.goto('/');
  await page.evaluate(
    ({ lang }) => {
      window.localStorage.clear();
      window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
      window.localStorage.setItem('syntaxia.studio.lang', lang);
      window.localStorage.setItem('syntaxia.studio.theme', 'light');
    },
    { lang },
  );
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
}

test.describe('v6 stage 66 visual debugger + playground', () => {
  test('steps block by block with watched cards, speed slider, play/stop and keyboard in fa+en', async ({
    browser,
  }) => {
    for (const lang of ['en', 'fa'] as const) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        locale: lang === 'fa' ? 'fa-IR' : 'en-US',
      });
      const page = await context.newPage();
      await fresh(page, lang);
      await page.locator('.v5-home-card').first().click();
      await page
        .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
        .click();
      await page.locator('.v5-studio').waitFor();
      await page.locator('.v5-tray-block').nth(2).click(); // remember block x = 1
      await page.locator('.v5-tray-block').first().click(); // say block
      await page.keyboard.press('Control+k');
      await page
        .locator('#v5-palette-input')
        .fill(lang === 'fa' ? 'قدم‌به‌قدم' : 'step through');
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', {
        name: lang === 'fa' ? 'قدم‌به‌قدم برنامه را ببین' : 'Step through your program',
      });
      await expect(dialog).toBeVisible();
      const next = dialog.getByRole('button', { name: lang === 'fa' ? 'قدم بعدی' : 'Next step' });
      const back = dialog.getByRole('button', { name: lang === 'fa' ? 'عقب' : 'Back' });
      const play = dialog.getByRole('button', { name: lang === 'fa' ? 'پخش' : 'Play' });
      const stop = dialog.getByRole('button', { name: lang === 'fa' ? 'توقف' : 'Stop' });
      await expect(dialog.getByRole('status')).toContainText(lang === 'fa' ? 'الان روی بلاک' : 'Now on block');
      await expect(dialog.getByRole('listitem').first()).toHaveAttribute('aria-current', 'step');
      await next.click();
      await expect(dialog.locator('.v6-debugger__card')).toContainText('x');
      await expect(dialog.locator('.v6-debugger__card')).toContainText('1');
      await expect(back).toBeEnabled();
      await dialog.getByRole('slider').fill('5');
      await play.click();
      await expect(dialog.getByRole('button', { name: lang === 'fa' ? 'مکث' : 'Pause' })).toBeVisible();
      await stop.click();
      await expect(dialog.getByRole('status')).toContainText(lang === 'fa' ? 'شروع' : 'Start');
      await expect(dialog.getByRole('button', { name: lang === 'fa' ? 'پخش' : 'Play' })).toBeVisible();
      await page.screenshot({
        path: `docs/screenshots/v6/stage66-debugger-${lang}.png`,
        animations: 'disabled',
      });
      await page.keyboard.press('Escape');
      await expect(page.locator('.v6-debugger')).toHaveCount(0);
      await context.close();
    }
  });
});
