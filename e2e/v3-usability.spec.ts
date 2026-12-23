import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const SHOTS = resolve(process.cwd(), 'docs/screenshots');
mkdirSync(SHOTS, { recursive: true });

const BANNED = /\b(IR|lexer|parser|AST|transpiler|runtime|toolchain|artifact|schema|compiler|JSON|tokens?)\b|پارسر|کامپایل|درخت نحو|توکن|زمان اجرا/i;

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

async function visiblePrimaryCount(page: Page, selector: string) {
  return page.evaluate((sel) => {
    return Array.from(document.querySelectorAll<HTMLElement>(sel)).filter((el) => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    }).length;
  }, selector);
}

async function assertNoJargon(page: Page) {
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(BANNED);
  expect(text).not.toMatch(/TypeError|ReferenceError|panicked at|stack trace/i);
}

test.describe('Stage 38 unaided beginner usability scenarios', () => {
  test('English: home in <10s, guided language + live run in <5min, break -> read -> fix, export file', async ({
    page,
  }) => {
    const started = Date.now();
    await fresh(page, 'en');
    await expect(page.getByRole('heading', { level: 1, name: /Make your own programming language/i })).toBeVisible();
    const homeMs = Date.now() - started;
    expect(homeMs).toBeLessThan(10_000);
    expect(await visiblePrimaryCount(page, '.home-choice')).toBe(3);
    expect(await visiblePrimaryCount(page, '.btn-primary')).toBeLessThanOrEqual(1);
    await assertNoJargon(page);
    await shot(page, 'v3-38-en-01-home');

    const guideStart = Date.now();
    await page.getByRole('button', { name: /Make a new language/i }).click();
    await shot(page, 'v3-38-en-02-create');
    await page.getByRole('button', { name: 'Make one with me' }).click();
    const wizard = page.locator('.guided-wizard');
    await expect(wizard.getByText('Step 1 of 5')).toBeVisible();
    expect(await visiblePrimaryCount(page, '.guided-wizard .btn-primary')).toBe(1);
    await wizard.getByLabel('Language name').fill('Star Talk');
    await shot(page, 'v3-38-en-03-guided-name');
    await wizard.getByRole('button', { name: 'Next' }).click();
    await wizard.getByRole('button', { name: /A chat bot/ }).click();
    await wizard.getByRole('button', { name: 'Next' }).click();
    const printWord = wizard.getByLabel('Word for Print');
    await expect(printWord).toHaveValue('say');
    await printWord.fill('speak');
    await shot(page, 'v3-38-en-04-guided-words');
    await wizard.getByRole('button', { name: 'Next' }).click();
    await expect(wizard.locator('.guided-test-output')).toContainText('Hello, world!');
    await assertNoJargon(page);
    await shot(page, 'v3-38-en-05-guided-live-test');
    await wizard.getByRole('button', { name: 'Next' }).click();
    await expect(wizard.getByRole('heading', { name: 'Your language is ready!' })).toBeVisible();
    await wizard.getByRole('button', { name: 'Open my language' }).click();
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await expect(page.getByRole('heading', { level: 1, name: 'About your language' })).toBeVisible();
    const source = page.getByLabel('Program source');
    await expect(source).toHaveValue(/speak\(greeting\)/);
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toContainText('Hello, world!');
    const firstRunMs = Date.now() - guideStart;
    expect(firstRunMs).toBeLessThan(5 * 60 * 1000);
    await assertNoJargon(page);
    await shot(page, 'v3-38-en-06-first-run');

    // Intentionally break something, read the plain error, fix it unaided.
    await source.fill('speak("open"');
    const errorCard = page.locator('.human-error').filter({ hasText: 'Something is missing to close or separate' }).first();
    await expect(errorCard).toBeVisible();
    await expect(errorCard.getByRole('button', { name: 'Show me where' })).toBeVisible();
    await shot(page, 'v3-38-en-07-broken-error');
    await errorCard.getByRole('button', { name: 'Show me where' }).click();
    await expect(source).toBeFocused();
    await errorCard.getByRole('button', { name: /Fix it for me:/i }).click();
    await expect(errorCard).toHaveCount(0);
    await expect(source).toHaveValue('speak("open")');
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText('open');
    await assertNoJargon(page);

    // Export language file and understand what it is.
    await page.getByRole('button', { name: /More options/i }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Save a copy' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^syntaxia-.*\.syntaxia\.json$/);
    await assertNoJargon(page);
    await shot(page, 'v3-38-en-08-export-and-saved');

    test.info().annotations.push({ type: 'timing', description: `home=${homeMs}ms firstRun=${firstRunMs}ms` });
    console.log(`Stage38 EN: home=${homeMs}ms, guided-to-running=${firstRunMs}ms`);
  });

  test('Persian RTL: home, guided flow, break/read/fix, export and max-3 choices', async ({ page }) => {
    const started = Date.now();
    await fresh(page, 'fa');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1, name: 'زبان برنامه‌نویسی خودت را بساز' })).toBeVisible();
    const homeMs = Date.now() - started;
    expect(homeMs).toBeLessThan(10_000);
    expect(await visiblePrimaryCount(page, '.home-choice')).toBe(3);
    await assertNoJargon(page);
    await shot(page, 'v3-38-fa-01-home');

    const guideStart = Date.now();
    await page.getByRole('button', { name: /ساختن زبان تازه/ }).click();
    await shot(page, 'v3-38-fa-02-create');
    await page.getByRole('button', { name: 'با هم بسازیم' }).click();
    const wizard = page.locator('.guided-wizard');
    await expect(wizard.getByText('گام ۱ از ۵')).toBeVisible();
    expect(await visiblePrimaryCount(page, '.guided-wizard .btn-primary')).toBe(1);
    await wizard.getByLabel('نام زبان').fill('زبان ستاره');
    await shot(page, 'v3-38-fa-03-guided-name');
    await wizard.getByRole('button', { name: 'بعدی' }).click();
    await wizard.getByRole('button', { name: 'بعدی' }).click();
    await wizard.getByLabel('واژهٔ چاپ').fill('بگو');
    await shot(page, 'v3-38-fa-04-guided-words');
    await wizard.getByRole('button', { name: 'بعدی' }).click();
    await expect(wizard.locator('.guided-test-output')).toBeVisible();
    await assertNoJargon(page);
    await shot(page, 'v3-38-fa-05-guided-live-test');
    await wizard.getByRole('button', { name: 'بعدی' }).click();
    await expect(wizard.getByRole('heading', { name: 'زبانت آماده شد!' })).toBeVisible();
    await wizard.getByRole('button', { name: 'زبانم را باز کن' }).click();
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await expect(page.getByRole('heading', { level: 1, name: 'دربارهٔ زبان تو' })).toBeVisible();
    const source = page.getByLabel('کد برنامه');
    await page.getByRole('button', { name: /اجرای برنامه/ }).click();
    await expect(page.getByLabel('خروجی برنامه')).toContainText('سلام دنیا!');
    const firstRunMs = Date.now() - guideStart;
    expect(firstRunMs).toBeLessThan(5 * 60 * 1000);
    await assertNoJargon(page);
    await shot(page, 'v3-38-fa-06-first-run');

    await source.fill('بگو("باز"');
    const errorCard = page.locator('.human-error').filter({ hasText: 'چیزی برای بستن یا جدا کردن کم است' }).first();
    await expect(errorCard).toBeVisible();
    await shot(page, 'v3-38-fa-07-broken-error');
    await errorCard.getByRole('button', { name: /خودت درستش کن:/i }).click();
    await expect(errorCard).toHaveCount(0);
    await expect(source).toHaveValue('بگو("باز")');
    await page.getByRole('button', { name: /اجرای برنامه/ }).click();
    await expect(page.getByLabel('خروجی برنامه')).toHaveText('باز');
    await assertNoJargon(page);

    await page.getByRole('button', { name: /گزینه‌های بیشتر/ }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'ذخیرهٔ رونوشت' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^syntaxia-.*\.syntaxia\.json$/);
    await shot(page, 'v3-38-fa-08-export-and-saved');
    test.info().annotations.push({ type: 'timing', description: `home=${homeMs}ms firstRun=${firstRunMs}ms` });
    console.log(`Stage38 FA: home=${homeMs}ms, guided-to-running=${firstRunMs}ms`);
  });
});
