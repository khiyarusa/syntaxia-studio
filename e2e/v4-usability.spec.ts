import { expect, test, type Page } from '@playwright/test';

async function fresh(page: Page, lang: 'en' | 'fa') {
  await page.goto('/');
  await page.evaluate((value) => {
    window.localStorage.clear();
    window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
    window.localStorage.setItem('syntaxia.studio.lang', value);
  }, lang);
  await page.reload({ waitUntil: 'networkidle' });
}

async function enterStudio(page: Page, lang: 'en' | 'fa') {
  const t = (en: string, fa: string) => (lang === 'fa' ? fa : en);
  await page.locator('.v5-home-card').first().click();
  await page.locator('#v5-guide-name').fill(lang === 'fa' ? 'زبان آزمون' : 'Test Talk');
  await page.getByRole('button', { name: t('Next', 'بعدی') }).click();
  await page.locator('#v5-guide-word').fill(lang === 'fa' ? 'بگو' : 'speak');
  await page.getByRole('button', { name: t('Next', 'بعدی') }).click();
  await page.getByRole('button', { name: t('Add this block', 'این بلاک را اضافه کن') }).click();
  await page.getByRole('button', { name: t('Next', 'بعدی') }).click();
  await page.getByRole('button', { name: t('▶ Run', '▶ اجرا') }).click();
  await expect(page.getByText(t('You did it!', 'تو موفق شدی!'))).toBeVisible();
  await page.getByRole('button', { name: t('Open my language', 'زبانم را باز کن') }).click();
  await expect(page.locator('.v5-studio')).toBeVisible();
}

test.describe('Stage 48 v4 scenarios on the v5 beginner shell (fa + en)', () => {
  for (const lang of ['en', 'fa'] as const) {
    test(`${lang}: launch, language, friendly error, export and share`, async ({ page, context }) => {
      const t = (en: string, fa: string) => (lang === 'fa' ? fa : en);
      await fresh(page, lang);
      await expect(page.locator('.v5-home-card')).toHaveCount(3);
      await enterStudio(page, lang);

      // First error: edit the block into a broken string; friendly card + show me where.
      await page.locator('.v5-block').first().click();
      const valueInput = page.locator('.v5-block-editor input').first();
      await valueInput.fill('"open');
      await page.getByRole('button', { name: t('▶ Run', '▶ اجرا') }).click();
      const errorCard = page.locator('.v5-error-card');
      await expect(errorCard).toBeVisible();
      await expect(errorCard).not.toContainText(/TypeError|panicked at|stack trace/i);
      await errorCard.getByRole('button', { name: t('Show me where', 'نشانم بده کجا') }).click();
      await expect(page.locator('.v5-block.is-guilty')).toHaveCount(1);
      await page.keyboard.press('Escape');

      // Export through Advanced.
      await page.getByRole('button', { name: t('Advanced', 'پیشرفته'), exact: true }).click();
      const advanced = page.getByRole('dialog', { name: t('Advanced', 'پیشرفته') });
      await expect(advanced).toBeVisible();
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        advanced.getByRole('button', { name: t('Save a copy', 'ذخیرهٔ رونوشت') }).click(),
      ]);
      expect(download.suggestedFilename()).toMatch(/^syntaxia-.*\.syntaxia\.json$/);

      // Share through the same Advanced panel.
      await advanced
        .getByRole('button', { name: t('Share', 'اشتراک‌گذاری') })
        .click();
      const shareDialog = page.getByRole('dialog');
      const link = await shareDialog.locator('textarea').first().inputValue();
      expect(link).toContain('#share=');
      await page.keyboard.press('Escape');
      const shared = await context.newPage();
      await shared.goto(link);
      await expect(shared.locator('.v5-studio')).toBeVisible();
      await expect(shared.getByText(t('Opened your saved language.', 'زبان ذخیره‌شده‌ات باز شد.'))).toBeVisible();
      await shared.close();
    });
  }
});
