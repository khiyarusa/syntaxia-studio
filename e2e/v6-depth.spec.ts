import { expect, test, type Page } from '@playwright/test';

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

test.describe('v6 stage 65 hidden depth screenshots', () => {
  test('Advanced keyword editor and friendly error + show-me-where in fa/en light/dark', async ({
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
        await page.locator('.v5-home-card').first().click();
        await page
          .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
          .click();
        await expect(page.locator('.v5-studio')).toBeVisible();
        // friendly error + show me where
        await page.locator('.v5-block').first().click();
        const inspector = page.locator('.v5-inspector');
        await expect(inspector).toBeVisible();
        await inspector.locator('input').first().fill('"open');
        await page.keyboard.press('Escape');
        await page.locator('.v5-run-button').click();
        const errorCard = page.locator('.v5-error-card');
        await expect(errorCard).toBeVisible();
        const errorText = await errorCard.innerText();
        expect(errorText).not.toMatch(/TypeError|panicked at|stack trace/i);
        await errorCard
          .getByRole('button', { name: lang === 'fa' ? 'نشانم بده کجا' : 'Show me where' })
          .click();
        await expect(page.locator('.v5-block.is-guilty')).toHaveCount(1);
        await page.screenshot({
          path: `docs/screenshots/v6/stage65-error-${lang}-${theme}.png`,
          animations: 'disabled',
        });
        await page.keyboard.press('Escape');
        // Advanced keyword editor
        await page.locator('.v5-advanced-trigger').click();
        const advanced = page.getByRole('dialog', { name: lang === 'fa' ? 'پیشرفته' : 'Advanced' });
        await expect(advanced).toBeVisible();
        await advanced.locator('[data-v5-feature="identity"]').click();
        await expect(page.locator('.v5-advanced-topic-body')).toBeVisible();
        await page.screenshot({
          path: `docs/screenshots/v6/stage65-keyword-editor-${lang}-${theme}.png`,
          animations: 'disabled',
        });
        await page.keyboard.press('Escape');
        await context.close();
      }
    }
  });
});
