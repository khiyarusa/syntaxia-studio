import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const SHOTS_DIR = resolve(process.cwd(), 'docs/screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(
    results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target.join(' ')),
    })),
  ).toEqual([]);
}

async function startWithSalam(page: Page) {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
  ).toBeVisible();
  await page.locator('.template-card').filter({ hasText: 'Salam' }).click();
  await page.getByRole('button', { name: 'Start with Salam' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Language identity' }),
  ).toBeVisible();
}

test.describe('Stage 00 foundation — browser preview', () => {
  test('complete English journey: create, edit, autosave, reload, fix, undo', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Pick a starting language/i })).toBeDisabled();
    await expectNoAxeViolations(page);

    await page.locator('.template-card').filter({ hasText: 'Salam' }).click();
    await page.getByRole('button', { name: 'Start with Salam' }).click();

    const nameInput = page.getByLabel('Language name');
    await expect(nameInput).toHaveValue('Salam');
    await expect(page.locator('.save-status')).toContainText(/Saved/);

    await nameInput.fill('My Salam');
    await expect(page.locator('.save-status')).toContainText(/Saved/);
    await page.reload();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Language identity' }),
    ).toBeVisible();
    await expect(page.getByLabel('Language name')).toHaveValue('My Salam');

    const variableEnglish = page.getByLabel('Variable — English word');
    await variableEnglish.fill('if');
    await expect(page.getByText('E1005')).toBeVisible();
    await expect(page.getByText(/already used for “condition”/).first()).toBeVisible();
    await page.getByRole('button', { name: /Fix: Use “if_let” instead/i }).click();
    await expect(variableEnglish).toHaveValue('if_let');
    await expect(page.getByText('Everything looks good!')).toBeVisible();
    await expect(page.locator('.save-status')).toContainText(/Saved/);

    // Undo/redo via keyboard shortcuts.
    await page.getByRole('button', { name: /^Undo/ }).click();
    await expect(variableEnglish).toHaveValue('if');
    await page.keyboard.press('Control+Shift+z');
    await expect(variableEnglish).toHaveValue('if_let');

    // Expert IR view shows the same source of truth that is saved.
    await page.getByText('For experts: Language Definition IR').click();
    await expect(page.locator('.ir-preview')).toContainText('"if_let"');

    expect(pageErrors).toEqual([]);
  });

  test('Persian RTL, fonts, reduced motion and accessibility', async ({ page }) => {
    await startWithSalam(page);

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
    await expect(page.getByRole('heading', { level: 1, name: 'هویت زبان' })).toBeVisible();
    await expect(page.getByLabel('نام زبان')).toHaveValue('Salam');

    const fontFamily = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(fontFamily).toContain('Vazirmatn');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);

    // Welcome screen in Persian must also mirror and pass axe.
    await page.getByRole('button', { name: 'امتحان شروع‌کنندهٔ دیگر' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'زبان برنامه‌نویسی خودت را بساز' })).toBeVisible();
    await expectNoAxeViolations(page);

    await page.getByRole('button', { name: 'ادامهٔ ویرایش' }).click();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    const animationName = await page
      .locator('.mascot--animated')
      .first()
      .evaluate((element) => getComputedStyle(element).animationName);
    expect(animationName).toBe('none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('captures English and Persian screenshots of key screens', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    await page.screenshot({
      path: resolve(SHOTS_DIR, 'stage-00-welcome-en.png'),
      fullPage: true,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.waitForTimeout(150);
    await page.screenshot({
      path: resolve(SHOTS_DIR, 'stage-00-welcome-fa.png'),
      fullPage: true,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'English', exact: true }).click();
    await page.locator('.template-card').filter({ hasText: 'Salam' }).click();
    await page.getByRole('button', { name: 'Start with Salam' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Language identity' }),
    ).toBeVisible();
    await expect(page.locator('.save-status')).toContainText(/Saved/);
    await page.screenshot({
      path: resolve(SHOTS_DIR, 'stage-00-editor-en.png'),
      fullPage: true,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'هویت زبان' })).toBeVisible();
    await page.waitForTimeout(150);
    await page.screenshot({
      path: resolve(SHOTS_DIR, 'stage-00-editor-fa.png'),
      fullPage: true,
      animations: 'disabled',
    });
  });

  test('recovers an interrupted autosave draft and preserves corrupt files', async ({
    page,
  }) => {
    await startWithSalam(page);
    await page.getByLabel('Language name').fill('Recover Me');
    await expect(page.locator('.save-status')).toContainText(/Saved/);

    const projectRaw = await page.evaluate(() =>
      window.localStorage.getItem('syntaxia.studio.v1.project'),
    );
    expect(projectRaw).toBeTruthy();
    const draft = JSON.parse(projectRaw as string) as {
      revision: number;
      language: { name: string };
    };
    draft.revision += 1;
    draft.language.name = 'Journal Draft';
    await page.evaluate((value) => {
      window.localStorage.setItem('syntaxia.studio.v1.journal', value);
    }, JSON.stringify(draft));

    await page.reload();
    await expect(page.getByText('We restored your latest draft')).toBeVisible();
    await expect(page.getByLabel('Language name')).toHaveValue('Journal Draft');
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(page.locator('.save-status')).toContainText(/Saved/);
    const journalAfter = await page.evaluate(() =>
      window.localStorage.getItem('syntaxia.studio.v1.journal'),
    );
    expect(journalAfter).toBeNull();

    // Corrupt every copy -> friendly recovery screen without losing bytes.
    await page.evaluate(() => {
      window.localStorage.setItem('syntaxia.studio.v1.project', '{ damaged');
      window.localStorage.setItem('syntaxia.studio.v1.journal', 'damaged too');
      window.localStorage.setItem('syntaxia.studio.v1.backup', 'also damaged');
    });
    await page.reload();
    await expect(
      page.getByRole('heading', { name: /We couldn't open your saved project/i }),
    ).toBeVisible();
    await expectNoAxeViolations(page);
    await page.getByRole('button', { name: 'Start a new language' }).click();
    await page.locator('.template-card').filter({ hasText: 'Bolt' }).click();
    await page.getByRole('button', { name: 'Start with Bolt' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Language identity' }),
    ).toBeVisible();
    await expect(page.locator('.save-status')).toContainText(/Saved/);
    const preserved = await page.evaluate(() => ({
      corrupt: window.localStorage.getItem('syntaxia.studio.v1.project.corrupt'),
      project: window.localStorage.getItem('syntaxia.studio.v1.project'),
    }));
    expect(preserved.corrupt).toBe('{ damaged');
    expect(preserved.project).toContain('"name": "Bolt"');
  });

  test('asks before replacing the current language', async ({ page }) => {
    await startWithSalam(page);
    await page.getByLabel('Language name').fill('Keep Me');
    await expect(page.locator('.save-status')).toContainText(/Saved/);

    await page.getByRole('button', { name: 'Try another starter' }).click();
    await page.locator('.template-card').filter({ hasText: 'Pixel' }).click();
    await page.getByRole('button', { name: 'Start with Pixel' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'Start with Pixel' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Replace with Pixel' }).click();
    await expect(page.getByLabel('Language name')).toHaveValue('Pixel');
  });
});
