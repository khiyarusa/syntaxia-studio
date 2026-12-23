import { expect, test, type Page } from '@playwright/test';

const BANNED =
  /\b(AST|IR|codegen|transpiler|lexer|parser|tokens?|WASM|stdlib|grammar|runtime)\b|پارسر|کامپایلر?|ترنسپایلر|توکن(‌ها)?|درخت نحو|زمان اجرا|گرامر|استاندارد ?لایبرری/i;

async function fresh(page: Page, lang: 'en' | 'fa') {
  await page.goto('/');
  await page.evaluate((value) => {
    window.localStorage.clear();
    window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
    window.localStorage.setItem('syntaxia.studio.lang', value);
  }, lang);
  await page.reload({ waitUntil: 'networkidle' });
}

test.describe('Stage 38 unaided beginner usability (v5 clean path)', () => {
  for (const lang of ['en', 'fa'] as const) {
    test(`${lang}: home in <10s, guided language + run in <3min, no jargon`, async ({ page }) => {
      const started = Date.now();
      await fresh(page, lang);
      const t = (en: string, fa: string) => (lang === 'fa' ? fa : en);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const homeMs = Date.now() - started;
      expect(homeMs).toBeLessThan(10_000);
      await expect(page.locator('.v5-home-card')).toHaveCount(3);
      await expect(page.locator('body')).not.toContainText(BANNED);

      const guideStart = Date.now();
      await page.locator('.v5-home-card').first().click();
      await expect(page.getByText(t('Step 1 of 5', 'قدم ۱ از ۵'))).toBeVisible();
      await page.locator('#v5-guide-name').fill(lang === 'fa' ? 'استار تاک' : 'Star Talk');
      await page.getByRole('button', { name: t('Next', 'بعدی') }).click();
      await page.locator('#v5-guide-word').fill(lang === 'fa' ? 'بگو' : 'speak');
      await page.getByRole('button', { name: t('Next', 'بعدی') }).click();
      await page.getByRole('button', { name: t('Add this block', 'این بلاک را اضافه کن') }).click();
      await page.getByRole('button', { name: t('Next', 'بعدی') }).click();
      await page.getByRole('button', { name: t('▶ Run', '▶ اجرا') }).click();
      await expect(page.getByText(t('You did it!', 'تو موفق شدی!'))).toBeVisible();
      await expect(page.locator('.v5-output--guide')).not.toBeEmpty();
      await page.getByRole('button', { name: t('Open my language', 'زبانم را باز کن') }).click();
      await expect(page.locator('.v5-studio')).toBeVisible();
      const firstRunMs = Date.now() - guideStart;
      expect(firstRunMs).toBeLessThan(3 * 60 * 1000);
      await expect(page.locator('body')).not.toContainText(BANNED);
      test.info().annotations.push({
        type: 'timing',
        description: `${lang} home=${homeMs}ms firstRun=${firstRunMs}ms`,
      });
    });
  }
});
