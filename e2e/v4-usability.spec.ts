import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const SHOTS = resolve(process.cwd(), 'docs/screenshots');
mkdirSync(SHOTS, { recursive: true });
const BANNED =
  /\b(IR|lexer|parser|AST|transpiler|runtime|toolchain|artifact|schema|compiler|JSON|tokens?)\b|پارسر|کامپایل|درخت نحو|توکن|زمان اجرا/i;

async function fresh(page: Page, lang: 'en' | 'fa') {
  await page.goto('/');
  await page.evaluate((value) => {
    window.localStorage.clear();
    window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
    window.localStorage.setItem('syntaxia.studio.lang', value);
  }, lang);
  await page.reload();
}

async function shot(page: Page, name: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.screenshot({
    path: resolve(SHOTS, `${name}.png`),
    animations: 'disabled',
    fullPage: false,
  });
}

test.describe('Stage 48 beginner v4 scenarios (fa + en)', () => {
  for (const cfg of [
    {
      lang: 'en' as const,
      home: /Make your own programming language/i,
      newLang: /Make a new language/i,
      guided: 'Make one with me',
      name: 'Language name',
      next: 'Next',
      open: 'Open my language',
      run: /Run program/,
      source: 'Program source',
      output: 'Program output',
      breakCode: 'speak("open"',
      errorTitle: /Something is missing to close or separate/i,
      fix: /Fix it for me:/i,
      more: /More options/i,
      save: 'Save a copy',
      share: /^Share$/,
      shareLink: 'Share link URL',
      sharedNotice: /Opened from a share link/i,
      editorHeading: /About your language/i,
    },
    {
      lang: 'fa' as const,
      home: 'زبان برنامه‌نویسی خودت را بساز',
      newLang: /ساختن زبان تازه/,
      guided: 'با هم بسازیم',
      name: 'نام زبان',
      next: 'بعدی',
      open: 'زبانم را باز کن',
      run: /اجرای برنامه/,
      source: 'کد برنامه',
      output: 'خروجی برنامه',
      breakCode: 'بگو("باز"',
      errorTitle: /چیزی برای بستن یا جدا کردن کم است/i,
      fix: /خودت درستش کن:/i,
      more: /گزینه‌های بیشتر/,
      save: 'ذخیرهٔ رونوشت',
      share: /^اشتراک‌گذاری$/,
      shareLink: 'نشانی پیوند اشتراک',
      sharedNotice: /پیوند اشتراک باز شد/,
      editorHeading: /دربارهٔ زبان تو/,
    },
  ]) {
    test(`${cfg.lang}: launch, language, error, export and share unaided`, async ({ page, context }) => {
      await fresh(page, cfg.lang);
      await expect(page.getByRole('heading', { level: 1, name: cfg.home })).toBeVisible();
      await expect(page.locator('.home-choice')).toHaveCount(3);
      await shot(page, `v4-48-${cfg.lang}-01-launch`);

      // First language through the friendly guide.
      await page.getByRole('button', { name: cfg.newLang }).click();
      await page.getByRole('button', { name: cfg.guided }).click();
      const wizard = page.locator('.guided-wizard');
      await wizard.getByLabel(cfg.name).fill(cfg.lang === 'fa' ? 'زبان آزمون' : 'Test Talk');
      await wizard.getByRole('button', { name: cfg.next }).click();
      await wizard.getByRole('button', { name: cfg.next }).click();
      await wizard.getByRole('button', { name: cfg.next }).click();
      await wizard.getByRole('button', { name: cfg.next }).click();
      await wizard.getByRole('button', { name: cfg.open }).click();
      await expect(page.getByRole('heading', { level: 1, name: cfg.editorHeading })).toBeVisible();
      await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
      const source = page.getByLabel(cfg.source);
      await page.getByRole('button', { name: cfg.run }).click();
      await expect(page.getByLabel(cfg.output)).not.toBeEmpty();
      const originalOutput = await page.getByLabel(cfg.output).innerText();
      const originalSource = await source.inputValue();
      await shot(page, `v4-48-${cfg.lang}-02-first-language`);

      // First error: plain card, show me where, fix it for me, run again.
      await source.fill(originalSource.trimEnd().slice(0, -1));
      const errorCard = page.locator('.human-error').first();
      await expect(errorCard).toBeVisible();
      await expect(errorCard.getByRole('button', { name: cfg.fix })).toBeVisible();
      await expect(page.locator('body')).not.toContainText(/TypeError|panicked at|stack trace/i);
      await shot(page, `v4-48-${cfg.lang}-03-first-error`);
      await errorCard.getByRole('button', { name: cfg.fix }).click();
      await expect(errorCard).toHaveCount(0);
      await page.getByRole('button', { name: cfg.run }).click();
      await expect(page.getByLabel(cfg.output)).toHaveText(originalOutput);

      // First export: language file downloads with a clear name.
      await page.getByRole('button', { name: cfg.more }).click();
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: cfg.save }).click(),
      ]);
      expect(download.suggestedFilename()).toMatch(/^syntaxia-.*\.syntaxia\.json$/);
      await shot(page, `v4-48-${cfg.lang}-04-first-export`);

      // First share: link opens the language in a new tab with a clear notice.
      await page.getByRole('button', { name: cfg.share }).click();
      const linkField = await page.getByLabel(cfg.shareLink).inputValue();
      expect(linkField).toContain('#share=');
      await page.keyboard.press('Escape');
      const shared = await context.newPage();
      await shared.goto(linkField);
      await expect(shared.getByRole('heading', { level: 1, name: cfg.editorHeading })).toBeVisible();
      await expect(shared.getByText(cfg.sharedNotice)).toBeVisible();
      await shot(shared, `v4-48-${cfg.lang}-05-first-share`);
      await shared.close();

      const bodyText = await page.locator('body').innerText();
      expect(bodyText).not.toMatch(BANNED);
      expect(bodyText).not.toMatch(/TypeError|ReferenceError|panicked at|stack trace/i);
    });
  }
});
