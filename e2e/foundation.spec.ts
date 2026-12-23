import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SHOTS_DIR = resolve(process.cwd(), 'docs/screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

// Legacy stage suites exercise the full designer; v2 stage-21 tests clear
// these flags explicitly to verify the beginner default.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (window.localStorage.getItem('syntaxia.studio.v2.advanced') === null) {
      window.localStorage.setItem('syntaxia.studio.v2.advanced', 'true');
    }
    if (window.localStorage.getItem('syntaxia.studio.v2.welcome') === null) {
      window.localStorage.setItem('syntaxia.studio.v2.welcome', 'true');
    }
  });
});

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

async function startWithSalam(page: Page, options?: { waitForConfetti?: boolean }) {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
  ).toBeVisible();
  await startTemplate(page, 'Salam');
  await expect(
    page.getByRole('heading', { level: 1, name: 'About your language' }),
  ).toBeVisible();
  if (options?.waitForConfetti !== false) {
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
  }
}

async function openMore(page: Page) {
  const more = page.getByRole('button', { name: /More options|گزینه‌های بیشتر/ });
  if ((await more.count()) > 0 && (await more.getAttribute('aria-expanded')) !== 'true') {
    await more.click();
  }
}

async function openCreate(page: Page) {
  const make = page.getByRole('button', { name: /Make a new language|ساختن زبان تازه/i });
  if ((await make.count()) > 0) await make.click();
}

async function startTemplate(page: Page, name: string) {
  await openCreate(page);
  await page.locator('.template-card').filter({ hasText: name }).first().click();
  await page.getByRole('button', { name: `Start with ${name}` }).click();
}

async function tryTemplate(page: Page, name: string) {
  await openCreate(page);
  await page.locator('.template-card').filter({ hasText: name }).first().click();
  await page.getByRole('button', { name: `Try it with ${name}` }).click();
}

async function showMoreSettings(dialog: ReturnType<Page['getByRole']>) {
  const details = dialog.locator('details.settings-more');
  await details.first().waitFor({ state: 'attached', timeout: 5000 }).catch(() => undefined);
  if ((await details.count()) > 0) {
    const isOpen = await details.evaluate((el) => (el as HTMLDetailsElement).open);
    if (!isOpen) await details.locator('summary').click();
  }
}

async function continueSaved(page: Page) {
  const cont = page.getByRole('button', { name: /Continue my language|ادامهٔ زبان من/i });
  if ((await cont.count()) > 0 && (await cont.isEnabled())) await cont.click();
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
    await expect(page.locator('.home-choice')).toHaveCount(3);
    await expectNoAxeViolations(page);

    await startTemplate(page, 'Salam');
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });

    const nameInput = page.getByLabel('Language name');
    await expect(nameInput).toHaveValue('Salam');
    await expect(page.locator('.save-status')).toContainText(/Saved/);

    await nameInput.fill('My Salam');
    await expect(page.locator('.save-status')).toContainText(/Saved/);
    await page.reload();
    await continueSaved(page);
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.getByLabel('Language name')).toHaveValue('My Salam');

    const variableEnglish = page.getByLabel('Variable — English word');
    await variableEnglish.fill('if');
    await expect(page.getByText('Two words look the same').first()).toBeVisible();
    await expect(page.getByText(/already used for “condition”/).first()).toBeVisible();
    await page.getByRole('button', { name: /Fix it for me: Use “if_let” instead/i }).click();
    await expect(variableEnglish).toHaveValue('if_let');
    await expect(page.getByText('Everything looks good!')).toBeVisible();
    await expect(page.locator('.save-status')).toContainText(/Saved/);

    // Undo/redo via keyboard shortcuts.
    await page.getByRole('button', { name: /^Undo/ }).click();
    await expect(variableEnglish).toHaveValue('if');
    await page.keyboard.press('Control+Shift+z');
    await expect(variableEnglish).toHaveValue('if_let');

    // Expert IR view shows the same source of truth that is saved.
    await page.getByText('For experts: the language file').click();
    await expect(page.locator('.ir-preview')).toContainText('"if_let"');

    expect(pageErrors).toEqual([]);
  });

  test('Persian RTL, fonts, reduced motion and accessibility', async ({ page }) => {
    await startWithSalam(page);

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
    await expect(page.getByRole('heading', { level: 1, name: 'دربارهٔ زبان تو' })).toBeVisible();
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
    await expect(page.getByRole('heading', { level: 1, name: 'چطور شروع کنیم؟' })).toBeVisible();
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
    await continueSaved(page);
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
    await startTemplate(page, 'Bolt');
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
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
    await startTemplate(page, 'Pixel');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'Start with Pixel' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Replace with Pixel' }).click();
    await expect(page.getByLabel('Language name')).toHaveValue('Pixel');
  });
});

test.describe('Stage 01 cute shell — design system', () => {
  test('palette categories, search-to-focus, favorites and live sample', async ({
    page,
  }) => {
    await startWithSalam(page);

    // Category filter.
    await page.getByRole('button', { name: /^Logic/ }).click();
    await expect(page.getByText('Showing Logic')).toBeVisible();
    await expect(page.getByLabel('If — English word')).toBeVisible();
    await expect(page.getByLabel('Variable — English word')).toHaveCount(0);

    // Search finds the Persian keyword and jumps to its input.
    await page.getByLabel('Search words and categories').fill('چاپ');
    await page.getByRole('button', { name: /Print/ }).click();
    await expect(page.getByLabel('Search words and categories')).toHaveValue('');
    await expect(page.getByLabel(/Print — Persian word/)).toBeFocused();

    // Pin a category; it persists after reload.
    await page.getByRole('button', { name: 'Pin Logic' }).click();
    await page.reload();
    await continueSaved(page);
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Unpin Logic' })).toBeVisible();

    // Live sample program updates with renamed words.
    const sample = page.getByLabel('Sample program in Salam');
    await expect(sample).toContainText('بگذار');
    await page.getByLabel(/Variable — Persian word/).fill('بساز');
    await expect(sample).toContainText('بساز');
  });

  test('display settings: dark mode, Persian numerals, persistence and axe', async ({
    page,
  }) => {
    await startWithSalam(page);

    await page.getByRole('button', { name: 'Display settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Display settings' });
    await showMoreSettings(dialog);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('radio', { name: /Dark/ }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await dialog.getByRole('checkbox', { name: /Persian numerals/ }).check();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();

    await expect(page.locator('.status-bar')).toContainText('Version ۱');
    await expectNoAxeViolations(page);

    await page.reload();
    await continueSaved(page);
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('.status-bar')).toContainText('Version ۱');
    await expectNoAxeViolations(page);

    await page.getByRole('button', { name: 'Display settings' }).click();
    const dialogAgain = page.getByRole('dialog', { name: 'Display settings' });
    await showMoreSettings(dialogAgain);
    await dialogAgain.getByRole('radio', { name: /Light/ }).check();
    await dialogAgain.getByRole('checkbox', { name: /Persian numerals/ }).uncheck();
    await dialogAgain.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('.status-bar')).toContainText('Version 1');
  });

  test('keyboard shortcuts dialog and first-run celebration', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();

    await page.keyboard.press('?');
    const shortcuts = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(shortcuts).toBeVisible();
    await expect(shortcuts.getByText('Undo')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(shortcuts).toBeHidden();

    // First language gets golden confetti + mascot dance.
    await startTemplate(page, 'Salam');
    await expect(page.locator('.confetti')).toBeVisible();
    await expect(page.locator('.mascot--dance')).toBeVisible();
    await expect(page.getByText(/Golden confetti for your first language/i)).toBeVisible();
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await expect(page.locator('.mascot--dance')).toHaveCount(0);
    await openMore(page);
    await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
    await expect(shortcuts).toBeVisible();
    await shortcuts.getByRole('button', { name: 'Done' }).click();
    await expect(shortcuts).toBeHidden();

    // Replacing with another starter does not replay the first-run celebration.
    await page.getByRole('button', { name: 'Try another starter' }).click();
    await startTemplate(page, 'Bolt');
    await page.getByRole('dialog').getByRole('button', { name: 'Replace with Bolt' }).click();
    await expect(page.getByLabel('Language name')).toHaveValue('Bolt');
    await expect(page.locator('.confetti')).toHaveCount(0);
  });

  test('captures English, Persian and dark-mode screenshots of key screens', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    await page.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-welcome-en.png'),
      fullPage: true,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.waitForTimeout(150);
    await page.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-welcome-fa.png'),
      fullPage: true,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'English', exact: true }).click();
    await startTemplate(page, 'Salam');
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await expect(page.locator('.save-status')).toContainText(/Saved/);
    await page.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-editor-en.png'),
      fullPage: true,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'دربارهٔ زبان تو' })).toBeVisible();
    await page.waitForTimeout(150);
    await page.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-editor-fa.png'),
      fullPage: true,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'English', exact: true }).click();
    await page.getByRole('button', { name: 'Display settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Display settings' });
    await showMoreSettings(dialog);
    await dialog.getByRole('radio', { name: /Dark/ }).check();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.waitForTimeout(150);
    await page.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-editor-dark-en.png'),
      fullPage: true,
      animations: 'disabled',
    });
  });
});

test.describe('Stage 02 language designer core', () => {
  test('filters starter kinds and starts Webby from the filter', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    await openCreate(page);
    await page.getByRole('button', { name: 'Game', exact: true }).click();
    await expect(page.locator('.template-card').filter({ hasText: 'Pixel' })).toBeVisible();
    await expect(page.locator('.template-card').filter({ hasText: 'Salam' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Web', exact: true }).click();
    await expect(page.locator('.template-card').filter({ hasText: 'Webby' })).toBeVisible();
    await startTemplate(page, 'Webby');
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await expect(page.getByLabel('Language name')).toHaveValue('Webby');
    await expect(page.getByRole('radio', { name: /Braces/ })).toBeChecked();
    await expect(page.getByLabel('Sample program in Webby')).toContainText('{');
    await expect(page.getByLabel('Sample program in Webby')).toContainText('function');
  });

  test('designer controls update the live sample, offer guided fixes and persist', async ({
    page,
  }) => {
    await startWithSalam(page);
    const sample = page.getByLabel('Sample program in Salam');
    await expect(sample).toContainText('total = 2 + 3');
    await expect(sample).toContainText('1 < 2');
    await expect(sample).toContainText('کار');
    await expect(sample).not.toContainText('{');

    await page.getByRole('radio', { name: /Braces/ }).check();
    await expect(sample).toContainText('{');
    await expect(page.getByText(/Blocks live between/)).toBeVisible();

    const slider = page.getByLabel(/How strictly should the language check types/i);
    await expect(slider).toHaveValue('0');
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(slider).toHaveAttribute('aria-valuetext', 'Inferred');
    await page.keyboard.press('ArrowRight');
    await expect(slider).toHaveAttribute('aria-valuetext', 'Strict');
    await expect(page.getByText(/Every value needs a clear type/)).toBeVisible();

    // Operators update the sample and warn when all groups are off.
    await page.getByRole('checkbox', { name: /^arithmetic/i }).uncheck();
    await expect(sample).not.toContainText('total = 2 + 3');
    await page.getByRole('checkbox', { name: /^comparison/i }).uncheck();
    await expect(sample).not.toContainText('1 < 2');
    await expect(sample).toContainText('درست');
    await page.getByRole('checkbox', { name: /^logic/i }).uncheck();
    await page.getByRole('checkbox', { name: /^assignment/i }).uncheck();
    await expect(page.getByText(/None of the operator groups are turned on/)).toBeVisible();

    // Warning + one-click fix: async requires functions.
    await page.getByRole('checkbox', { name: /^functions/i }).uncheck();
    await expect(sample).not.toContainText('کار');
    await page.getByRole('checkbox', { name: /^async/i }).check();
    await expect(page.getByText(/Async work needs functions/)).toBeVisible();
    await page.getByRole('button', { name: /Fix it for me: Turn on functions/i }).click();
    await expect(page.getByRole('checkbox', { name: /^functions/i })).toBeChecked();
    await expect(sample).toContainText('کار');

    // Null safety with dynamic typing offers a typing fix.
    await slider.focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(slider).toHaveAttribute('aria-valuetext', 'Dynamic');
    await page.getByRole('checkbox', { name: /^null safety/i }).check();
    await expect(page.getByText(/Null safety works best with inferred or strict typing/)).toBeVisible();
    await page.getByRole('button', { name: /Fix it for me: Switch typing to Inferred/i }).click();
    await expect(slider).toHaveAttribute('aria-valuetext', 'Inferred');
    await expect(page.getByText(/Null safety works best/)).toHaveCount(0);

    await page.getByRole('checkbox', { name: /^classes/i }).check();
    await expect(page.getByText('Everything looks good!')).toHaveCount(0);
    await page.getByRole('checkbox', { name: /^arithmetic/i }).check();
    await expectNoAxeViolations(page);

    // Everything persists across reload.
    await page.reload();
    await continueSaved(page);
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.getByRole('radio', { name: /Braces/ })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: /^classes/i })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: /^null safety/i })).toBeChecked();
    await expect(
      page.getByLabel(/How strictly should the language check types/i),
    ).toHaveAttribute('aria-valuetext', 'Inferred');
    await expect(page.getByLabel('Sample program in Salam')).toContainText('{');
    await expectNoAxeViolations(page);
  });
});

test.describe('Stage 03 grammar & parser', () => {
  test('parses sample code, shows friendly diagnostics, RTL code and persistence', async ({
    page,
  }) => {
    await startWithSalam(page);
    const parserCard = page.locator('.parser-card');
    await expect(parserCard.getByRole('heading', { name: 'Check your code' })).toBeVisible();
    const editor = page.getByLabel('Program source');
    await expect(editor).toHaveValue('');

    await page.getByRole('button', { name: 'Put a sample program here' }).click();
    await expect(editor).toHaveValue(/بگذار/);
    await expect(page.getByText('Your code looks good!')).toBeVisible();
    await expect(page.getByText(/Steps: 5/)).toBeVisible();

    await page.getByText('For experts: how the program is put together').click();
    await expect(page.locator('.parser-ast')).toContainText('"kind": "if"');
    await page.locator('.parser-card summary').filter({ hasText: 'Pieces' }).click();
    await expect(page.locator('.token-chip--keyword').first()).toBeVisible();
    await expectNoAxeViolations(page);

    await editor.fill('بگذار x = 1 $');
    await expect(page.getByText('A symbol does not belong here').first()).toBeVisible();
    await expect(page.getByText(/Line 1, column 13/)).toBeVisible();
    await expect(page.getByText(/don't recognise the character/)).toBeVisible();
    await expectNoAxeViolations(page);

    await page.getByRole('checkbox', { name: 'Show code right-to-left' }).check();
    await expect(editor).toHaveAttribute('dir', 'rtl');
    await page.reload();
    await continueSaved(page);
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.getByLabel('Program source')).toHaveValue('بگذار x = 1 $');
    await expect(page.getByLabel('Program source')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByText('A symbol does not belong here').first()).toBeVisible();

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'کدت را بررسی کن' })).toBeVisible();
    await expect(page.getByText(/نویسهٔ «\$» را اینجا نمی‌شناسم/)).toBeVisible();
    await expect(page.getByText(/خط ۱، ستون ۱۳/)).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('brace-style Webby sample parses cleanly', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    await openCreate(page);
    await page.getByRole('button', { name: 'Web', exact: true }).click();
    await startTemplate(page, 'Webby');
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await page.getByRole('button', { name: 'Put a sample program here' }).click();
    await expect(page.getByText('Your code looks good!')).toBeVisible();
    await expect(page.getByLabel('Program source')).toHaveValue(/function/);
    await expect(page.getByLabel('Program source')).toHaveValue(/\{/);
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText('Hello, world!');
  });
});

test.describe('Stage 04 interpreter playground', () => {
  test('runs programs, inspects variables and travels through the trace', async ({
    page,
  }) => {
    await startWithSalam(page);
    const editor = page.getByLabel('Program source');
    await editor.fill('بگذار x = 1\nتا x < 3\n  چاپ(x)\n  x = x + 1\n');
    await page.getByRole('button', { name: /Run program/ }).click();

    const output = page.getByLabel('Program output');
    await expect(output).toHaveText('1\n2');
    await expect(page.getByText('Step 8 of 8')).toBeVisible();
    await expect(page.locator('.variable-row').filter({ hasText: 'x' })).toContainText('3');
    await expectNoAxeViolations(page);

    const slider = page.getByLabel('Choose a step to travel to');
    await slider.fill('2');
    await expect(page.getByText('Step 3 of 8')).toBeVisible();
    await expect(output).toHaveText('1');
    await expect(page.getByText('Show a line')).toBeVisible();
    await expect(page.locator('.variable-row').filter({ hasText: 'x' })).not.toContainText('3');

    await page.getByRole('button', { name: 'Latest' }).click();
    await expect(page.getByText('Step 8 of 8')).toBeVisible();
    await expect(output).toHaveText('1\n2');

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'امتحانش کن' })).toBeVisible();
    await expect(page.getByRole('button', { name: /اجرای برنامه/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'خروجی', exact: true })).toBeVisible();
    await expect(page.getByText(/گام ۸ از ۸/)).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('permission prompt guards sandboxed file access', async ({ page }) => {
    await startWithSalam(page);
    await page.getByRole('checkbox', { name: /^files/i }).check();
    const editor = page.getByLabel('Program source');
    await editor.fill('چاپ(readFile("note.txt"))');
    await page.getByRole('button', { name: /Run program/ }).click();

    await expect(page.getByText('The program asked for permission').first()).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /Allow this program to read a file/i }),
    ).toBeVisible();
    await expectNoAxeViolations(page);

    await page.getByRole('button', { name: 'Deny' }).click();
    await expect(
      page.getByRole('heading', { name: /Allow this program/i }),
    ).toHaveCount(0);
    await expect(page.getByText('The program asked for permission').first()).toBeVisible();

    await page.getByRole('button', { name: /Run program/ }).click();
    await page.getByRole('heading', { name: /Allow this program to read a file/i }).waitFor();
    await page.getByRole('button', { name: 'Allow once' }).click();
    await expect(page.getByText('Files are only available in the Windows app').first()).toBeVisible();
    await expect(
      page.getByText(/File access is only available in the Windows app/),
    ).toBeVisible();
  });

  test('step limit and runtime errors are shown with locations', async ({ page }) => {
    await startWithSalam(page);
    const editor = page.getByLabel('Program source');
    await editor.fill('بگذار x = "a" + 1');
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByText('These values do not fit together').first()).toBeVisible();
    await expect(page.getByText(/Line 1, column 1/)).toBeVisible();
  });
});

test.describe('Stage 05 type system', () => {
  test('strict typed struct/enum program checks, runs and blocks type errors with examples', async ({
    page,
  }) => {
    await page.goto('/');
    await startTemplate(page, 'Core');
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    const editor = page.getByLabel('Program source');

    await editor.fill(
      'let p: Point = Point { x: 1, y: 2 }\nprint(p.x)\nlet c: Status = Status.Ok\nprint(c)\n',
    );
    await expect(page.getByText('Types look good!')).toBeVisible();
    await expect(page.locator('.inferred-chips')).toContainText('p: Point');
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText('1\nStatus.Ok');
    await expectNoAxeViolations(page);

    await editor.fill('let x: number = null');
    await expect(page.getByText('An empty value is not allowed here').first()).toBeVisible();
    await expect(page.getByText(/Make the type nullable/)).toBeVisible();
    await expect(page.getByText(/Example:/)).toBeVisible();
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveCount(0);
    await expectNoAxeViolations(page);

    await editor.fill('let x = 1');
    await expect(page.getByText('A value needs its type written down').first()).toBeVisible();
    await expect(page.getByText(/Strict mode needs a type/)).toBeVisible();
  });

  test('inferred mode infers types and runs generic functions', async ({ page }) => {
    await page.goto('/');
    await startTemplate(page, 'Core');
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    const slider = page.getByLabel(/How strictly should the language check types/i);
    await slider.fill('1');
    await expect(slider).toHaveAttribute('aria-valuetext', 'Inferred');
    const editor = page.getByLabel('Program source');
    await editor.fill(
      'fn identity<T>(value: T): T {\n  return value\n}\nlet total = 1 + 2\nlet answer = identity(5)\nprint(total)\nprint(answer)\n',
    );
    await expect(page.getByText('Types look good!')).toBeVisible();
    await expect(page.locator('.inferred-chips')).toContainText('total: number');
    await expect(page.locator('.inferred-chips')).toContainText('answer: number');
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText('3\n5');
  });

  test('custom types editor fixes cyclic definitions and persists', async ({ page }) => {
    await startWithSalam(page);
    await page.getByRole('button', { name: /Add struct/i }).click();
    const nameInput = page.getByLabel(/Type name — Struct 2/);
    await nameInput.fill('Node');
    await page.getByLabel(/Field type — Node #1/).fill('Node');
    await expect(page.getByText('A shape is pointing back to itself').first()).toBeVisible();
    await expect(page.getByText(/refers to itself through/)).toBeVisible();
    await page.getByRole('button', { name: /Fix it for me: Use “any” to break the cycle/i }).click();
    await expect(page.getByText('A shape is pointing back to itself')).toHaveCount(0);
    await page.reload();
    await continueSaved(page);
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.getByLabel(/Field type — Player #1/)).toHaveValue('text');
    await expect(page.getByLabel(/Type name — Struct 2/)).toHaveValue('Node');
    await expect(page.getByLabel(/Field type — Node #1/)).toHaveValue('any');
  });

  test('strict sample program has annotations and Persian type feedback', async ({ page }) => {
    await page.goto('/');
    await startTemplate(page, 'Core');
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await page.getByRole('button', { name: 'Put a sample program here' }).click();
    const editor = page.getByLabel('Program source');
    await expect(editor).toHaveValue(/: text/);
    await expect(editor).toHaveValue(/: number/);
    await expect(page.getByText('Types look good!')).toBeVisible();
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText('Hello, world!');

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.getByText('نوع‌ها درست هستند!')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'نوع‌های سفارشی' })).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test.describe('Stage 06 native Rust output', () => {
  test('browser preview shows the native-build notice and no fake build button', async ({
    page,
  }) => {
    await startWithSalam(page);
    await expect(page.getByRole('heading', { name: 'Make a Windows app' })).toBeVisible();
    await expect(
      page.getByText(/run in the Windows desktop app/i),
    ).toBeVisible();
    await expect(
      page.getByText(/File and network helpers aren’t available in native builds yet/),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Build executable/ })).toHaveCount(0);
    await expectNoAxeViolations(page);

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'ساختن برنامهٔ ویندوزی' })).toBeVisible();
    await expect(
      page.locator('.native-card').getByText(/در برنامهٔ دسکتاپ ویندوز انجام می‌شود/),
    ).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test.describe('Stage 07 WASM and web export', () => {
  test('share dialog, stateless share link round-trip and embedded playground run', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await startWithSalam(page);

    const source = 'بگذار نام = "دنیا"\nچاپ("سلام " + نام)\n';
    await page.getByLabel('Program source').fill(source);
    await expect(page.getByRole('heading', { name: 'Put it on a web page' })).toBeVisible();
    await expect(
      page.getByText(/Web widget files are made in the Windows desktop app/i),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /^Export web widget$/ })).toHaveCount(0);

    await openMore(page);
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Share this language' });
    await expect(dialog).toBeVisible();
    const linkField = page.getByLabel('Share link URL');
    const shareUrl = await linkField.inputValue();
    expect(shareUrl).toContain('#share=');
    const embedField = page.getByLabel('Embed iframe code');
    const snippet = await embedField.inputValue();
    const embedMatch = snippet.match(/src="([^"]+)"/);
    expect(embedMatch).not.toBeNull();
    expect(snippet).toContain('embed.html#share=');
    await expectNoAxeViolations(page);
    await page.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-share-dialog-en.png'),
    });

    await dialog.getByRole('button', { name: 'Copy' }).first().click();
    await expect(dialog.getByRole('button', { name: 'Copied!' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Done' }).click();

    const sharedPage = await context.newPage();
    const sharedErrors: string[] = [];
    sharedPage.on('pageerror', (error) => sharedErrors.push(error.message));
    await sharedPage.goto(shareUrl);
    await expect(
      sharedPage.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(sharedPage.getByText(/Opened from a share link/i)).toBeVisible();
    await expect(sharedPage.getByLabel('Program source')).toHaveValue(source);
    expect(new URL(sharedPage.url()).hash).toBe('');
    await expectNoAxeViolations(sharedPage);

    const embedPage = await context.newPage();
    const embedErrors: string[] = [];
    embedPage.on('pageerror', (error) => embedErrors.push(error.message));
    await embedPage.goto(embedMatch![1]);
    await expect(embedPage.locator('.embed-shell')).toHaveAttribute('dir', 'rtl');
    await expect(embedPage.getByRole('heading', { name: 'Salam' })).toBeVisible();
    await expect(embedPage.getByLabel('کد برنامه')).toHaveValue(source);
    await embedPage.getByRole('button', { name: /اجرا/ }).click();
    await expect(embedPage.locator('.embed-output pre')).toHaveText('سلام دنیا');
    await expectNoAxeViolations(embedPage);
    await embedPage.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-embed-widget-fa.png'),
    });

    const brokenEmbed = await context.newPage();
    await brokenEmbed.goto('/embed.html#share=broken!');
    await expect(
      brokenEmbed.getByRole('heading', { name: /This embed link can’t be opened/i }),
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(sharedErrors).toEqual([]);
    expect(embedErrors).toEqual([]);
    await sharedPage.close();
    await embedPage.close();
    await brokenEmbed.close();
  });

  test('Persian share dialog and web export notice are accessible', async ({ page }) => {
    await startWithSalam(page);
    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await openMore(page);
    await page.getByRole('button', { name: 'اشتراک‌گذاری', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'اشتراک‌گذاری این زبان' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/چیزی به سروری فرستاده نمی‌شود/)).toBeVisible();
    await expectNoAxeViolations(page);
    await dialog.getByRole('button', { name: 'انجام شد' }).click();

    await expect(page.getByRole('heading', { name: 'قرار دادن در یک صفحهٔ وب' })).toBeVisible();
    await expect(
      page.getByText(/فایل ویجت وب در برنامهٔ دسکتاپ ویندوز ساخته می‌شود/),
    ).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test.describe('Stage 08 standard library packs', () => {
  test('toggles a pack, shows the friendly disabled-pack error, and localizes in Persian', async ({
    page,
  }) => {
    await startWithSalam(page);
    await expect(page.getByRole('heading', { name: 'Extra tools' })).toBeVisible();
    const math = page.getByRole('checkbox', { name: 'Turn Math pack on or off' });
    await expect(math).toBeChecked();
    await expect(page.getByRole('heading', { name: 'Math', exact: true })).toBeVisible();

    const source = 'چاپ(abs(-1))\n';
    await page.getByLabel('Program source').fill(source);
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText('1');

    await math.uncheck();
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByText('A helper group is switched off').first()).toBeVisible();
    await expect(page.getByText(/The Math pack is turned off in this language/i)).toBeVisible();
    await expect(page.locator('.save-status')).toContainText(/Saved/);
    await expectNoAxeViolations(page);
    await page.locator('.packs-card').screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-packs-panel-en.png'),
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'ابزارهای اضافه' })).toBeVisible();
    await expect(
      page.getByRole('checkbox', { name: 'بستهٔ ریاضی را روشن یا خاموش کن' }),
    ).not.toBeChecked();
    await expect(page.getByText(/بستهٔ ریاضی در این زبان خاموش است/)).toBeVisible();
    await expect(page.getByText(/به‌زودی/).first()).toBeVisible();
    await expect(
      page.getByRole('checkbox', { name: 'بستهٔ بازی‌های دوبعدی را روشن یا خاموش کن' }),
    ).toBeChecked();
    await expectNoAxeViolations(page);
    await page.locator('.packs-card').screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-packs-panel-fa.png'),
      animations: 'disabled',
    });

    // Reload keeps the pack choice through autosave.
    await page.reload();
    await continueSaved(page);
    await expect(page.getByRole('heading', { name: 'ابزارهای اضافه' })).toBeVisible();
    await expect(
      page.getByRole('checkbox', { name: 'بستهٔ ریاضی را روشن یا خاموش کن' }),
    ).not.toBeChecked();
  });

  test('planned packs are visible with honest stage badges and no fake toggles', async ({
    page,
  }) => {
    await startWithSalam(page);
    const games = page.locator('.pack-card').filter({ hasText: 'Games 2D' });
    await expect(games).toBeVisible();
    await expect(games.getByText('Ready', { exact: true })).toBeVisible();
    await expect(
      games.getByRole('checkbox', { name: 'Turn Games 2D pack on or off' }),
    ).toBeChecked();
    const automation = page.locator('.pack-card').filter({ hasText: 'Automation' });
    await expect(automation.getByText('Coming soon')).toBeVisible();
    await expect(automation.getByRole('checkbox')).toHaveCount(0);
  });
});

test.describe('Stage 09 VS Code extension generator', () => {
  test('browser preview shows the honest notice and no fake export button in EN and FA', async ({
    page,
  }) => {
    await startWithSalam(page);
    await expect(page.getByRole('heading', { name: 'Code editor add-on' })).toBeVisible();
    await expect(
      page.getByText(/VS Code extension generation runs in the Windows desktop app/i),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Export VS Code extension/i })).toHaveCount(0);
    await expect(page.getByText(/Publishing to the VS Code Marketplace needs your own/i)).toBeVisible();
    await expectNoAxeViolations(page);
    await page.locator('.vscode-card').screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-vscode-panel-en.png'),
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'افزونهٔ ویرایشگر کد' })).toBeVisible();
    await expect(
      page.getByText(/تولید افزونهٔ VS Code در برنامهٔ دسکتاپ ویندوز انجام می‌شود/),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /خروجی افزونهٔ VS Code/ })).toHaveCount(0);
    await expectNoAxeViolations(page);
    await page.locator('.vscode-card').screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-vscode-panel-fa.png'),
      animations: 'disabled',
    });
  });
});

test.describe('Stage 10 docs and examples generator', () => {
  test('animated tutorial, runnable cookbook, reference and honest export notice in EN and FA', async ({
    page,
  }) => {
    await startWithSalam(page);
    const docs = page.locator('.docs-card');
    await expect(docs.getByRole('heading', { name: 'Guide & examples' })).toBeVisible();
    await expect(docs.getByText('Step 1 of 5')).toBeVisible();
    await expect(
      docs.getByText(/docs folder export .* runs in the Windows desktop app/i),
    ).toBeVisible();
    await expect(docs.getByRole('button', { name: 'Export documentation' })).toHaveCount(0);

    await docs.getByRole('button', { name: 'Run this step' }).click();
    await expect(docs.locator('.docs-output pre')).toHaveText('Hello, Salam!');
    await expectNoAxeViolations(page);
    await docs.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-docs-guide-en.png'),
      animations: 'disabled',
    });

    await docs.getByRole('button', { name: 'Next' }).click();
    await expect(docs.getByText('Step 2 of 5')).toBeVisible();
    await docs.getByRole('button', { name: 'Run this step' }).click();
    await expect(docs.locator('.docs-output pre')).toHaveText('2');

    await docs.getByRole('tab', { name: 'Cookbook' }).click();
    const helloExample = docs.locator('.docs-example').filter({ hasText: 'Hello world' });
    await helloExample.getByRole('button', { name: 'Run example' }).click();
    await expect(helloExample.locator('.docs-output pre')).toHaveText('Hello, Salam!');
    const mathExample = docs.locator('.docs-example').filter({ hasText: 'Math pack' });
    await mathExample.getByRole('button', { name: 'Run example' }).click();
    await expect(mathExample.locator('.docs-output pre')).toHaveText('5');

    await docs.getByRole('tab', { name: 'Reference' }).click();
    await expect(docs.locator('.docs-keyword-table')).toContainText('چاپ');
    await expect(docs.getByRole('heading', { name: 'Keywords' })).toBeVisible();
    await expectNoAxeViolations(page);

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(docs.getByRole('heading', { name: 'راهنما و نمونه‌ها' })).toBeVisible();
    await expect(docs.getByRole('tab', { name: 'راهنما' })).toBeVisible();
    await expect(docs.getByRole('tab', { name: 'مرجع' })).toBeVisible();
    await expect(docs.getByRole('tab', { name: 'دفترچهٔ نمونه‌ها' })).toBeVisible();
    await expectNoAxeViolations(page);
    await docs.getByRole('tab', { name: 'راهنما' }).click();
    await expect(docs.getByText('گام ۲ از ۵')).toBeVisible();
    await docs.getByRole('button', { name: 'اجرای این گام' }).click();
    await expect(docs.locator('.docs-output pre')).toHaveText('2');
    await docs.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-docs-guide-fa.png'),
      animations: 'disabled',
    });
  });
});

test.describe('Stage 11 package manager', () => {
  test('installs packages, runs examples, persists lock, protects dependencies and is localized', async ({
    page,
  }) => {
    await startWithSalam(page);
    const packages = page.locator('.packages-card');
    await expect(packages.getByRole('heading', { name: 'Shared helpers' })).toBeVisible();
    const greetings = packages
      .locator('.package-card')
      .filter({ has: page.getByRole('heading', { name: 'Salam Greetings' }) });
    const polish = packages
      .locator('.package-card')
      .filter({ has: page.getByRole('heading', { name: 'Salam Polish' }) });
    await expect(greetings).toBeVisible();
    await expect(polish).toBeVisible();

    await greetings.getByRole('button', { name: 'Install', exact: true }).click();
    await expect(greetings.getByText('Installed', { exact: true })).toBeVisible();
    await greetings.getByRole('button', { name: 'Try example' }).click();
    await expect(greetings.locator('.docs-output pre')).toHaveText('سلام دنیا');
    await expectNoAxeViolations(page);
    await packages.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-packages-en.png'),
      animations: 'disabled',
    });

    await polish.getByRole('button', { name: 'Install', exact: true }).click();
    await expect(polish.getByText('Installed', { exact: true })).toBeVisible();
    await greetings.getByRole('button', { name: 'Uninstall' }).click();
    await expect(greetings.getByText('This helper is still needed by another one').first()).toBeVisible();

    await page.reload();
    await continueSaved(page);
    await expect(page.locator('.packages-card').getByText('Shared helpers')).toBeVisible();
    const reloadedPolish = page
      .locator('.packages-card .package-card')
      .filter({ has: page.getByRole('heading', { name: 'Salam Polish' }) });
    await expect(reloadedPolish.getByText('Installed', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(
      page.locator('.packages-card').getByRole('heading', { name: 'کمک‌کننده‌های آماده' }),
    ).toBeVisible();
    await expect(
      page
        .locator('.packages-card .package-card')
        .filter({ has: page.getByRole('heading', { name: 'خوشامد سلام' }) }),
    ).toBeVisible();
    await expectNoAxeViolations(page);
    await page.locator('.packages-card').screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-packages-fa.png'),
      animations: 'disabled',
    });
  });

  test('sensitive Pixel package needs explicit opt-in before install', async ({ page }) => {
    await page.goto('/');
    await startTemplate(page, 'Pixel');
    await expect(page.getByRole('heading', { level: 1, name: 'About your language' })).toBeVisible();
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    const net = page.locator('.packages-card .package-card').filter({ hasText: 'Pixel Net' });
    await net.getByRole('button', { name: 'Install', exact: true }).click();
    await expect(net.getByText('This helper can touch files or the network').first()).toBeVisible();
    await net.getByRole('checkbox', { name: /allow file and network helpers/i }).check();
    await net.getByRole('button', { name: 'Install', exact: true }).click();
    await expect(net.getByText('Installed', { exact: true })).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test.describe('Stage 12 community gallery', () => {
  test('browses, runs examples, rates with persistence, installs one-click and localizes in Persian', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    await page.getByRole('button', { name: /See examples/i }).click();
    await page.getByRole('button', { name: 'Gallery', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Community gallery' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Salam', exact: true })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Nava', exact: true })).toBeVisible();
    await expectNoAxeViolations(page);
    await dialog.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-gallery-en.png'),
      animations: 'disabled',
    });

    await dialog.getByLabel('Search languages').fill('Nava');
    await expect(dialog.getByRole('heading', { name: 'Salam', exact: true })).toHaveCount(0);
    const navaCard = dialog
      .locator('.gallery-card')
      .filter({ has: page.getByRole('heading', { name: 'Nava', exact: true }) });
    await expect(navaCard).toBeVisible();
    await expect(navaCard.getByText(/4\.5 out of 5/)).toBeVisible();
    await navaCard.getByRole('button', { name: 'Run example' }).first().click();
    await expect(navaCard.locator('.docs-output pre')).toHaveText('Hello from Nava!');
    await navaCard.getByRole('button', { name: 'Rate 5 stars' }).click();
    await expect(navaCard.getByText(/4\.6 out of 5/)).toBeVisible();
    await expectNoAxeViolations(page);

    await navaCard.getByRole('button', { name: 'Use this language' }).first().click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.getByLabel('Language name')).toHaveValue('Nava');
    await expect(page.getByLabel('Program source')).toHaveValue(/Hello from Nava!/);
    await expect(page.locator('.save-status')).toContainText(/Saved/);

    await openMore(page);
    await page.getByRole('button', { name: 'Gallery', exact: true }).click();
    const reopened = page.getByRole('dialog', { name: 'Community gallery' });
    await reopened.getByLabel('Search languages').fill('Nava');
    const reopenedCard = reopened
      .locator('.gallery-card')
      .filter({ has: page.getByRole('heading', { name: 'Nava', exact: true }) });
    await expect(
      reopenedCard.getByRole('button', { name: 'Rate 5 stars' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await reopened.getByRole('button', { name: 'Done' }).click();

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await page.getByRole('button', { name: 'گالری', exact: true }).click();
    const faDialog = page.getByRole('dialog', { name: 'گالری اجتماع' });
    await expect(faDialog).toBeVisible();
    await expect(faDialog.getByText(/زبان‌های اشتراک‌گذاشته‌شده/)).toBeVisible();
    const minaCard = faDialog
      .locator('.gallery-card')
      .filter({ has: page.getByRole('heading', { name: 'Mina', exact: true }) });
    await expect(minaCard.getByRole('button', { name: /امتیاز ۵ ستاره/ })).toBeVisible();
    await expectNoAxeViolations(page);
    await faDialog.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-gallery-fa.png'),
      animations: 'disabled',
    });
  });
});

test.describe('Stage 13 games and UI packs', () => {
  test('games and UI helpers run in the playground and respect pack toggles', async ({ page }) => {
    await startWithSalam(page);
    const games = page.getByRole('checkbox', { name: 'Turn Games 2D pack on or off' });
    const ui = page.getByRole('checkbox', { name: 'Turn UI windows pack on or off' });
    await expect(games).toBeChecked();
    await expect(ui).toBeChecked();

    const source = [
      'چاپ(distance(0, 0, 3, 4))',
      'چاپ(lerp(10, 20, 0.25))',
      'چاپ(toJson(sprite(10, 20, 4, "#F2C94C", "بازیکن")))',
      'چاپ(toJson(button("شروع", 20, 30, 120, 36)))',
      '',
    ].join('\n');
    await page.getByLabel('Program source').fill(source);
    await page.getByRole('button', { name: /Run program/ }).click();
    const output = page.getByLabel('Program output');
    await expect(output).toContainText('5');
    await expect(output).toContainText('12.5');
    await expect(output).toContainText('"kind":"sprite"');
    await expect(output).toContainText('"kind":"button"');
    await expectNoAxeViolations(page);

    await games.uncheck();
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByText('A helper group is switched off').first()).toBeVisible();
    await expect(page.getByText(/The Games 2D pack is turned off in this language/i)).toBeVisible();
    await expect(page.locator('.save-status')).toContainText(/Saved/);
    await games.check();

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(
      page.getByRole('checkbox', { name: 'بستهٔ پنجره‌های رابط کاربری را روشن یا خاموش کن' }),
    ).toBeChecked();
    await expect(page.getByText('بازی‌های دوبعدی').first()).toBeVisible();
    await expectNoAxeViolations(page);
    await page.locator('.packs-card').screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-packs-panel-fa.png'),
      animations: 'disabled',
    });
  });
});

test.describe('Stage 14 offline copilot', () => {
  test('suggests keywords, generates examples, runs binding demos and reviews design in EN and FA', async ({
    page,
  }) => {
    await startWithSalam(page);
    await openMore(page);
    await page.getByRole('button', { name: 'Copilot', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Offline copilot' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/no network · no telemetry · nothing leaves this device/i)).toBeVisible();
    await expectNoAxeViolations(page);

    await dialog.getByRole('button', { name: 'Suggest keywords' }).click();
    await expect(dialog.getByRole('heading', { name: 'Keyword ideas' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Use Persian keyword بساز' }).click();
    await expect(dialog.getByText(/use Undo if you change your mind/i)).toBeVisible();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByLabel(/Variable — Persian word/)).toHaveValue('بساز');

    await openMore(page);
    await page.getByRole('button', { name: 'Copilot', exact: true }).click();
    const second = page.getByRole('dialog', { name: 'Offline copilot' });
    await second.getByRole('button', { name: 'Generate example' }).click();
    await expect(second.getByRole('heading', { name: 'Runnable examples' })).toBeVisible();
    await second.getByRole('button', { name: 'Use in playground' }).first().click();
    await expect(page.getByLabel('Program source')).toHaveValue(/Hello, Salam!/);
    await second.getByRole('button', { name: 'Binding demos' }).click();
    const coreCard = second
      .locator('.copilot-card')
      .filter({ has: page.getByRole('heading', { name: 'Core helpers', exact: true }) });
    await coreCard.getByRole('button', { name: 'Try sample' }).click();
    await expect(coreCard.locator('.docs-output pre')).toHaveText('5');

    await second.getByLabel('Ask the copilot').fill('review');
    await second.getByRole('button', { name: 'Ask' }).click();
    await expect(second.getByText(/offline review of your language setup/i)).toBeVisible();
    await expect(second.getByRole('heading', { name: 'Language design review' })).toBeVisible();
    await expect(second.getByText(/No pitfalls found/i)).toBeVisible();
    await expectNoAxeViolations(page);
    await second.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-copilot-en.png'),
      animations: 'disabled',
    });
    await second.getByRole('button', { name: 'Done' }).click();

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await page.getByRole('button', { name: 'دستیار', exact: true }).click();
    const faDialog = page.getByRole('dialog', { name: 'دستیار آفلاین' });
    await expect(faDialog).toBeVisible();
    await expect(faDialog.getByText(/آفلاین · بدون شبکه · بدون آمارگیری/)).toBeVisible();
    await faDialog.getByRole('button', { name: 'پیشنهاد کلمات کلیدی' }).click();
    await expect(faDialog.getByRole('heading', { name: 'ایده‌های کلمهٔ کلیدی' })).toBeVisible();
    await expectNoAxeViolations(page);
    await faDialog.screenshot({
      path: resolve(SHOTS_DIR, 'stage-16-copilot-fa.png'),
      animations: 'disabled',
    });
  });
});

test.describe('Stage 15 performance budgets', () => {
  test('cold start to interactive welcome screen stays under 1.5s', async ({ page }) => {
    const started = Date.now();
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    expect(await page.getByRole('button', { name: /Make a new language/i }).isVisible()).toBe(true);
    const elapsed = Date.now() - started;
    test.info().annotations.push({ type: 'cold-start-ms', description: String(elapsed) });
    expect(elapsed).toBeLessThan(1500);
  });
});


test.describe('Stage 21 & 31 beginner home, plain labels and progressive disclosure', () => {
  test('quiet three-choice home, beginner editor, More options and remembered advanced tools (EN)', async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => {
      window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
    });
    await page.reload();
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    await expect(page.locator('.home-choice')).toHaveCount(3);
    await expect(page.getByRole('button', { name: /Make a new language/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Continue my language/i })).toBeDisabled();
    await expect(page.getByRole('button', { name: /See examples/i })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Welcome tour' })).toHaveCount(0);
    await expectNoAxeViolations(page);

    await startTemplate(page, 'Salam');
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await expect(page.getByRole('heading', { name: 'Shape your language' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Check your code' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Try it' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Extra tools' })).toHaveCount(0);
    await expect(page.getByText(/Typing strictness/i)).toHaveCount(0);
    await expect(page.getByText(/Custom types/i)).toHaveCount(0);
    await expect(page.getByText(/For experts:/i)).toHaveCount(0);
    await expect(page.locator('.keyword-role__id')).toHaveCount(0);
    await expect(page.locator('.palette-sidebar')).toHaveCount(0);
    await expect(page.getByText('What to do next')).toBeVisible();
    await expect(page.getByLabel(/Variable — English word/i)).toHaveAttribute(
      'title',
      /named box that remembers/i,
    );
    await expect(page.locator('.playground-empty-state')).toBeVisible();
    await page.locator('.playground-empty-state').getByRole('button', { name: /Put a sample program/i }).click();
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toContainText('Hello, world!');
    await expectNoAxeViolations(page);

    // More options reveals advanced tools in two clicks and remembers it.
    await page.getByRole('button', { name: /More options/i }).click();
    await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();
    await page.getByRole('checkbox', { name: /Show advanced tools/i }).check();
    await expect(page.getByRole('heading', { name: 'Extra tools' })).toBeVisible();
    await expect(page.getByText(/For experts: the language file/i)).toBeVisible();
    await expect(page.getByText(/Typing strictness/i)).toBeVisible();
    await page.reload();
    await continueSaved(page);
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Extra tools' })).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('settings split Simple and More settings with theme persistence (EN)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Display settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Display settings' });
    await expect(dialog.getByRole('radio', { name: /Dark/i })).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: /Persian numerals/i })).toBeHidden();
    await showMoreSettings(dialog);
    await expect(dialog.getByRole('checkbox', { name: /Persian numerals/i })).toBeVisible();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expectNoAxeViolations(page);
  });

  test('Persian home, RTL, guided labels and plain beginner editor', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
      window.localStorage.setItem('syntaxia.studio.lang', 'fa');
    });
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(
      page.getByRole('heading', { level: 1, name: 'زبان برنامه‌نویسی خودت را بساز' }),
    ).toBeVisible();
    await expect(page.locator('.home-choice')).toHaveCount(3);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);

    await page.getByRole('button', { name: /ساختن زبان تازه/ }).click();
    await page.getByRole('button', { name: /با هم بسازیم/ }).click();
    const wizard = page.locator('.guided-wizard');
    await expect(wizard.getByText('گام ۱ از ۵')).toBeVisible();
    await wizard.getByRole('button', { name: 'بستن' }).click();
    await page.locator('.template-card').filter({ hasText: 'Salam' }).first().click();
    await page.getByRole('button', { name: 'شروع با Salam' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'دربارهٔ زبان تو' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'به زبانت شکل بده' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'کدت را بررسی کن' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'امتحانش کن' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'ابزارهای اضافه' })).toHaveCount(0);
    const overflow2 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow2).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);
  });
});


test.describe('Stage 22 Scratch-true block feel', () => {
  test('builds, edits, tidies, undoes, saves and finds blocks with synonyms', async ({ page }) => {
    await startWithSalam(page);
    await expect(page.getByRole('heading', { name: 'Block workshop' })).toBeVisible();
    await expect(page.getByText(/No blocks yet/)).toBeVisible();

    const addBlock = async (label: string) => {
      await page.locator('.blocks-add .block-palette-button').filter({ hasText: label }).first().click();
    };

    await addBlock('Show something');
    await expect(page.getByLabel('Program source')).toHaveValue('چاپ("Hello")\n');
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText('Hello');

    // Edit a block field; code updates live.
    await page.locator('.block-card--print').getByLabel('Value').fill('"Salam"');
    await expect(page.getByLabel('Program source')).toHaveValue('چاپ("Salam")\n');
    await addBlock('Remember a value');
    await expect(page.getByLabel('Program source')).toHaveValue(/چاپ\("Salam"\)[\s\S]*بگذار x = 1/);

    // Tidy up puts setup blocks first.
    await page.getByRole('button', { name: /Tidy up/ }).click();
    await expect(page.getByLabel('Program source')).toHaveValue(/^بگذار x = 1\nچاپ\("Salam"\)/);

    // Search with plain Persian synonyms.
    await page.getByLabel('Find a block').fill('یادداشت');
    await expect(page.locator('.blocks-add .block-palette-button').filter({ hasText: 'Write a note' })).toBeVisible();
    await page.getByLabel('Find a block').fill('');

    // Favorite a block and see the favorites section.
    await page.getByRole('button', { name: 'Add Write a note to favorites' }).click();
    await expect(page.getByRole('heading', { name: 'Favorites' })).toBeVisible();

    // Reload: blocks + undo history survive autosave.
    await expect(page.locator('.save-status')).toContainText(/Saved/);
    await page.reload();
    await continueSaved(page);
    await expect(page.getByRole('heading', { level: 1, name: 'About your language' })).toBeVisible();
    await expect(page.getByLabel('Program source')).toHaveValue(/^بگذار x = 1\nچاپ\("Salam"\)/);
    await expect(page.locator('.block-canvas .block-card')).toHaveCount(2);
    const undoBlock = page.getByRole('button', { name: 'Block undo' });
    await expect(undoBlock).toBeEnabled();
    await undoBlock.click();
    await expect(page.getByLabel('Program source')).toHaveValue(/^چاپ\("Salam"\)\nبگذار/);

    // Keyboard-only move and invalid-drop gentle hint.
    const printCard = page.locator('.block-card--print');
    await printCard.focus();
    await page.keyboard.press('Alt+ArrowUp');
    await expect(page.getByLabel('Program source')).toHaveValue(/^چاپ\("Salam"\)\nبگذار/);
    await printCard.focus();
    await page.keyboard.press('Alt+ArrowLeft');
    await expect(printCard).toHaveClass(/is-bounced/);
    await expect(page.locator('.block-studio [role="status"]')).toContainText(/cannot go there/i);
    await expectNoAxeViolations(page);
  });

  test('Persian block workshop is translated, RTL-mirrored and accessible', async ({ page }) => {
    await startWithSalam(page);
    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'کارگاه بلاک‌ها' })).toBeVisible();
    await expect(page.getByLabel('پیدا کردن بلاک')).toBeVisible();
    await page
      .locator('.blocks-add .block-palette-button')
      .filter({ hasText: 'نشان دادن چیزی' })
      .first()
      .click();
    await expect(page.getByLabel('کد برنامه')).toHaveValue('چاپ("Hello")\n');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);
  });
});


test.describe('Stage 23 guided creation flows & templates', () => {
  test('shows five new beginner templates and preloads Try it in one flow', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    await openCreate(page);
    for (const name of ['Calc', 'Chatty', 'Quest', 'Parsi', 'Kiddo']) {
      await expect(page.locator('.template-card').filter({ hasText: name })).toBeVisible();
    }
    await tryTemplate(page, 'Calc');
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.getByLabel('Program source')).toHaveValue(/show\(greeting\)/);
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toContainText('Hello, world!');
    await expectNoAxeViolations(page);
  });

  test('guided wizard creates a runnable editable language with live test and back navigation', async ({
    page,
  }) => {
    await page.goto('/');
    await openCreate(page);
    await page.getByRole('button', { name: 'Make one with me' }).click();
    const wizard = page.locator('.guided-wizard');
    await expect(wizard.getByRole('heading', { name: /make your language together/i })).toBeVisible();
    await expect(wizard.getByText('Step 1 of 5')).toBeVisible();
    await wizard.getByLabel('Language name').fill('Moon Code');
    await expect(wizard.locator('.guided-preview-name')).toContainText('Moon Code');
    await wizard.getByRole('button', { name: 'Next' }).click();
    await expect(wizard.getByText('Step 2 of 5')).toBeVisible();
    await wizard.getByRole('button', { name: /A chat bot/ }).click();
    await wizard.getByRole('button', { name: 'Next' }).click();
    await expect(wizard.getByText('Step 3 of 5')).toBeVisible();
    const printWord = wizard.getByLabel('Word for Print');
    await expect(printWord).toHaveValue('say');
    await printWord.fill('announce');
    await expect(wizard.locator('.guided-wizard__preview pre')).toContainText('announce(greeting)');
    await wizard.getByRole('button', { name: 'Back' }).click();
    await expect(wizard.getByText('Step 2 of 5')).toBeVisible();
    await wizard.getByRole('button', { name: 'Next' }).click();
    await expect(wizard.getByLabel('Word for Print')).toHaveValue('announce');
    await wizard.getByRole('button', { name: 'Next' }).click();
    await expect(wizard.getByText('Step 4 of 5')).toBeVisible();
    await expect(wizard.locator('.guided-test-output')).toContainText('Hello, world!');
    await wizard.getByRole('button', { name: 'Next' }).click();
    await expect(wizard.getByRole('heading', { name: 'Your language is ready!' })).toBeVisible();
    await wizard.getByRole('button', { name: 'Open my language' }).click();
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.getByLabel('Language name')).toHaveValue('Moon Code');
    await expect(page.getByLabel('Program source')).toHaveValue(/announce\(greeting\)/);
    await expect(page.getByRole('button', { name: 'A chat bot' })).toHaveCount(0);
    await expect(page.locator('.save-status')).toContainText(/Saved/);
    await expectNoAxeViolations(page);
  });

  test('exports a template file and imports it by drag-and-drop', async ({ page }) => {
    await page.goto('/');
    await openCreate(page);
    await page.locator('.template-card').filter({ hasText: 'Salam' }).first().click();
    await page.locator('.template-more summary').click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Save template file' }).click(),
    ]);
    const filePath = await download.path();
    const raw = readFileSync(filePath as string, 'utf8');
    expect(raw).toContain('"id": "salam"');
    await expect(page.getByText('Template file saved.')).toBeVisible();

    // Drop an invalid file first: friendly error, no navigation.
    await page.evaluate(() => {
      const zone = document.querySelector('.template-file-zone');
      const dt = new DataTransfer();
      dt.items.add(new File(['{bad'], 'bad.json', { type: 'application/json' }));
      zone?.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    });
    await expect(page.getByRole('alert')).toContainText(/not a Syntaxia template/i);

    // Drop the exported file: opens as an editable project.
    await page.evaluate((content) => {
      const zone = document.querySelector('.template-file-zone');
      if (!zone) throw new Error('missing template drop zone');
      const dt = new DataTransfer();
      dt.items.add(new File([content], 'salam.syntaxia.json', { type: 'application/json' }));
      zone.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt }));
      zone.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
      zone.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    }, raw);
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.getByText(/Opened template/)).toBeVisible();
    await expect(page.getByLabel('Language name')).toHaveValue('Salam');
    await expect(page.getByLabel('Program source')).toHaveValue(/بگذار/);
  });

  test('Persian guided wizard labels, RTL and accessibility', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await openCreate(page);
    await page.getByRole('button', { name: 'با هم بسازیم' }).click();
    const wizard = page.locator('.guided-wizard');
    await expect(wizard.getByRole('heading', { name: 'بیا با هم زبانت را بسازیم' })).toBeVisible();
    await expect(wizard.getByText('گام ۱ از ۵')).toBeVisible();
    await wizard.getByRole('button', { name: 'بعدی' }).click();
    await wizard.getByRole('button', { name: 'بعدی' }).click();
    await expect(wizard.getByLabel('واژهٔ چاپ')).toBeVisible();
    await wizard.getByRole('button', { name: 'بعدی' }).click();
    await expect(wizard.getByText('گام ۴ از ۵')).toBeVisible();
    await expect(wizard.locator('.guided-test-output')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);
  });
});


test.describe('Stage 24 human error messages & fix-it buttons', () => {
  test('friendly validation, ELI5, undoable fix, live warning, parser fix and closest-name fix', async ({
    page,
  }) => {
    await startWithSalam(page);
    const variableEnglish = page.getByLabel('Variable — English word');
    await variableEnglish.fill('if');
    const firstCard = page.locator('.checks-card .human-error').first();
    await expect(firstCard.getByText('Two words look the same')).toBeVisible();
    await expect(firstCard.getByText('Explain like I’m five')).toBeVisible();
    // Technical code is collapsed below, not visible in the default UI.
    await expect(firstCard.locator('.diagnostic__code')).toBeHidden();
    await firstCard.getByText('Explain like I’m five').click();
    await expect(firstCard.getByText(/two jobs|same name/i)).toBeVisible();
    const liveWarning = page.locator('.live-warnings');
    await expect(liveWarning).toBeVisible();
    await expect(liveWarning).toContainText(/keeps saving/i);
    await expect(page.locator('.save-status')).toContainText(/Saved/);
    await page.getByRole('button', { name: /Fix it for me: Use “if_let” instead/i }).click();
    await expect(variableEnglish).toHaveValue('if_let');
    await page.getByRole('button', { name: /^Undo/ }).click();
    await expect(variableEnglish).toHaveValue('if');

    // Parser closing-quote fix, undoable.
    const editor = page.getByLabel('Program source');
    await editor.fill('بگذار x = "سلام');
    const parserCard = page.locator('.parser-card');
    await expect(parserCard.getByText('A text string is not closed')).toBeVisible();
    await parserCard.getByRole('button', { name: /Fix it for me:/i }).click();
    await expect(editor).toHaveValue('بگذار x = "سلام"');
    await page.getByRole('button', { name: /^Undo/ }).click();
    await expect(editor).toHaveValue('بگذار x = "سلام');

    // Runtime closest-name fix.
    await editor.fill('بگذار شمارش = 1\nچاپ(شمرش)\n');
    await page.getByRole('button', { name: /Run program/ }).click();
    const playgroundCard = page.locator('.playground-card');
    await expect(playgroundCard.getByText('A name was not introduced yet')).toBeVisible();
    await playgroundCard.getByRole('button', { name: /Fix it for me:/i }).click();
    await expect(editor).toHaveValue(/چاپ\(شمارش\)/);
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText('1');
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/TypeError|at .*:\d+:\d+|panicked at/i);
    await expectNoAxeViolations(page);
  });

  test('Persian friendly errors, strict type fix and no raw codes in default view', async ({ page }) => {
    await page.goto('/');
    await startTemplate(page, 'Core');
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    const editor = page.getByLabel('کد برنامه');
    await editor.fill('let x = 1\nprint(x)\n');
    const card = page.locator('.playground-card .human-error').first();
    await expect(card.getByText('یک مقدار باید نوعش نوشته شود')).toBeVisible();
    await expect(card.locator('.diagnostic__code')).toBeHidden();
    await card.getByRole('button', { name: /خودت درستش کن:/ }).click();
    await expect(page.getByText(/نوع‌ها درست هستند/)).toBeVisible();
    await expect(editor).toHaveValue(/let x: (number|any) = 1/);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);
  });
});

test.describe('Stage 25 visual polish & design system', () => {
  test.use({ timezoneId: 'UTC' });

  test('opens the refreshed About screen from the top bar in EN and FA with axe clean', async ({
    page,
  }) => {
    await startWithSalam(page);
    await openMore(page);
    await page.getByRole('button', { name: 'About Syntaxia Studio' }).click();
    const dialog = page.getByRole('dialog', { name: 'About Syntaxia Studio' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Version', { exact: true })).toBeVisible();
    await expect(dialog.getByText('3.0.0', { exact: true })).toBeVisible();
    await expect(dialog.getByText('100% offline', { exact: true })).toBeVisible();
    await expect(dialog.getByText('English + فارسی', { exact: true })).toBeVisible();
    await expect(dialog.getByText(/Nothing is uploaded/i)).toBeVisible();
    await expectNoAxeViolations(page);
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await page.getByRole('button', { name: 'دربارهٔ سینتاکسیا استودیو' }).click();
    const faDialog = page.getByRole('dialog', { name: 'دربارهٔ سینتاکسیا استودیو' });
    await expect(faDialog).toBeVisible();
    await expect(faDialog.getByText('کاملاً آفلاین', { exact: true })).toBeVisible();
    await expect(faDialog.getByText('بدون نیاز به حساب کاربری', { exact: true })).toBeVisible();
    await expectNoAxeViolations(page);
    await faDialog.getByRole('button', { name: 'تمام' }).click();
  });

  test('has no horizontal overflow on small windows or 200% text in EN and FA', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    const overflowAt = async () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(await overflowAt()).toBeLessThanOrEqual(1);

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await expect(page.locator('body')).toBeVisible();
    expect(await overflowAt()).toBeLessThanOrEqual(1);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });

    await page.setViewportSize({ width: 1440, height: 960 });
    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.setViewportSize({ width: 360, height: 760 });
    expect(await overflowAt()).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.getByRole('button', { name: 'English', exact: true }).click();

    // Editor at small width and 200% text scale.
    await startWithSalam(page);
    await page.setViewportSize({ width: 360, height: 760 });
    await expect(page.getByRole('heading', { level: 1, name: 'About your language' })).toBeVisible();
    expect(await overflowAt()).toBeLessThanOrEqual(1);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    expect(await overflowAt()).toBeLessThanOrEqual(1);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
    await expectNoAxeViolations(page);
  });

  test('matches visual regression baselines for main screens in EN, FA and dark mode', async ({
    page,
  }) => {
    const shot = async (name: string) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await page.waitForTimeout(200);
      await expect(page).toHaveScreenshot(`${name}.png`, {
        animations: 'disabled',
        fullPage: false,
        maxDiffPixelRatio: 0.01,
      });
    };

    await page.clock.install({ time: new Date('2026-12-22T12:00:00Z') });
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    await shot('stage25-welcome-en');

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await shot('stage25-welcome-fa');

    await page.getByRole('button', { name: 'English', exact: true }).click();
    await startTemplate(page, 'Salam');
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('stage25-editor-en');

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'دربارهٔ زبان تو' })).toBeVisible();
    await shot('stage25-editor-fa');

    await page.getByRole('button', { name: 'English', exact: true }).click();
    await page.getByRole('button', { name: 'Display settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Display settings' });
    await showMoreSettings(dialog);
    await dialog.getByRole('radio', { name: /Dark/ }).check();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await shot('stage25-editor-dark-en');
  });
});

test.describe('Stage 26 language completeness & standard library', () => {
  test('lists, maps, seeded random, assert and error work with friendly diagnostics and docs', async ({
    page,
  }) => {
    await startWithSalam(page);
    const editor = page.getByLabel('Program source');
    await editor.fill(
      'چاپ(sort([3, 1, 2]))\nچاپ(toJson(keys({"b": 2, "a": 1})))\nچاپ(randomInt(7, 1, 6))\nبگذار بررسی = assert(2 > 1, "خوب")\nچاپ(بررسی)\n',
    );
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText(
      '[1, 2, 3]\n["a","b"]\n4\ntrue',
    );
    await expectNoAxeViolations(page);

    // A failed check stops with the friendly E6026 card and the user's message.
    await editor.fill('چاپ(assert(1 > 2, "too small"))\n');
    await page.getByRole('button', { name: /Run program/ }).click();
    const card = page.locator('.playground-card .human-error').first();
    await expect(card.getByText('The program stopped on purpose')).toBeVisible();
    await expect(card.getByText(/The program stopped at a check: too small/)).toBeVisible();
    await expect(card.locator('.diagnostic__code')).toBeHidden();

    // Turning the lists pack off gives a friendly E6020 instead of a crash.
    await page.getByRole('checkbox', { name: 'Turn Lists & maps pack on or off' }).uncheck();
    await editor.fill('چاپ(sort([2, 1]))\n');
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.locator('.playground-card').getByText('A helper group is switched off').first()).toBeVisible();
    await page.getByRole('checkbox', { name: 'Turn Lists & maps pack on or off' }).check();

    // The Check something block creates runnable error-handling code.
    const blockButton = page
      .locator('.block-palette-button')
      .filter({ hasText: 'Check something' });
    await blockButton.click();
    await expect(editor).toHaveValue(/assert\(true, "Everything is okay"\)/);
    await editor.fill('بگذار x = 1\nچاپ(x)\nبگذار بررسی = assert(x == 1, "x should be one")\n');
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText('1');

    // In-app reference has plain docs and examples per helper in EN and FA.
    const docs = page.locator('.docs-card');
    await docs.getByRole('tab', { name: 'Reference' }).click();
    await expect(docs.getByRole('heading', { name: 'What each helper does' })).toBeVisible();
    const sortDoc = docs.locator('.docs-function').filter({ hasText: 'sort' }).first();
    await expect(sortDoc).toContainText('Returns a new list of numbers or text in order.');
    await sortDoc.locator('summary').click();
    await expect(sortDoc.locator('pre')).toContainText('sort([3, 1, 2])');
    await expectNoAxeViolations(page);

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(docs.getByRole('heading', { name: 'هر کمک‌کننده چه کاری می‌کند' })).toBeVisible();
    const faSort = docs.locator('.docs-function').filter({ hasText: 'sort' }).first();
    await expect(faSort).toContainText('فهرست تازه‌ای از عددها یا متن مرتب‌شده');
    await expectNoAxeViolations(page);

    // The new pack persists and old projects get it safely (default on).
    await page.reload();
    await continueSaved(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await expect(
      page.getByRole('checkbox', { name: 'Turn Lists & maps pack on or off' }),
    ).toBeChecked();
  });
});

test.describe('Stage 27 tutorials, quests & examples gallery', () => {
  test('completes a quest with real block checks, hints, celebration and saved progress', async ({
    page,
  }) => {
    await startWithSalam(page);
    await openMore(page);
    await page.getByRole('button', { name: 'Quests', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Learn by doing' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('0 of 12 quests done')).toBeVisible();
    await expect(dialog.locator('.learn-card').filter({ hasText: 'First words' }).first()).toBeVisible();

    await dialog
      .locator('.learn-card')
      .filter({ hasText: 'First words' })
      .getByRole('button', { name: 'Start quest' })
      .click();
    await expect(dialog).toBeHidden();
    const coach = page.locator('.quest-coach');
    await expect(coach.getByRole('heading', { name: /First words/ })).toBeVisible();
    await expect(coach.getByText('Step 1 of 2')).toBeVisible();
    await expect(page.locator('.block-studio.is-quest-target')).toBeVisible();

    await coach.getByRole('button', { name: /I am stuck/i }).click();
    await expect(coach.getByText(/Block workshop card/)).toBeVisible();
    await coach.getByRole('button', { name: /Another hint/i }).click();
    await expect(coach.locator('.quest-hints li')).toHaveCount(2);

    const blockStudio = page.locator('.block-studio');
    await blockStudio.locator('.block-palette-button').filter({ hasText: 'Show something' }).click();
    await expect(coach.getByText('Looks good! You did it.')).toBeVisible();
    await expectNoAxeViolations(page);
    await coach.getByRole('button', { name: 'Next step' }).click();
    await expect(coach.getByText('Step 2 of 2')).toBeVisible();
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText('Hello');
    await expect(coach.getByText('Looks good! You did it.')).toBeVisible();
    await coach.getByRole('button', { name: 'Finish quest' }).click();
    await expect(page.getByText(/You finished “First words”!/)).toBeVisible();
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });

    // Progress is saved locally and survives reload without an account.
    const saved = await page.evaluate(() =>
      window.localStorage.getItem('syntaxia.studio.quests.v1'),
    );
    expect(saved).toContain('first-words');
    await page.reload();
    await continueSaved(page);
    await expect(page.getByRole('heading', { level: 1, name: 'About your language' })).toBeVisible();
    await openMore(page);
    await page.getByRole('button', { name: 'Quests', exact: true }).click();
    const reloaded = page.getByRole('dialog', { name: 'Learn by doing' });
    await expect(reloaded.getByText('1 of 12 quests done')).toBeVisible();
    await expect(
      reloaded.locator('.learn-card').filter({ hasText: 'First words' }).getByText('Done', { exact: true }),
    ).toBeVisible();
    await reloaded.getByRole('button', { name: 'Done' }).click();
  });

  test('runs an example and opens it to remix; Persian learn dialog is RTL and accessible', async ({
    page,
  }) => {
    await startWithSalam(page);
    await openMore(page);
    await page.getByRole('button', { name: 'Quests', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Learn by doing' });
    await dialog.getByRole('tab', { name: 'Examples' }).click();
    const example = dialog.locator('.learn-card').filter({ hasText: 'Pixel greeting' });
    await example.getByRole('button', { name: 'Run example' }).click();
    await expect(example.locator('.docs-output pre')).toHaveText('Hello, game!');
    await example.getByRole('button', { name: 'Open & remix' }).click();
    const confirm = page.getByRole('dialog');
    await expect(confirm).toContainText(/replaces your current language/i);
    await confirm.getByRole('button', { name: /Replace with Pixel greeting/ }).click();
    await expect(page.getByLabel('Language name')).toHaveValue('Pixel');
    await expect(page.getByLabel('Program source')).toHaveValue('draw("Hello, game!")\n');
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toHaveText('Hello, game!');

    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await page.getByRole('button', { name: 'مأموریت‌ها', exact: true }).click();
    const faDialog = page.getByRole('dialog', { name: 'یادگیری با ساختن' });
    await expect(faDialog).toBeVisible();
    await expect(faDialog.getByRole('tab', { name: 'مأموریت‌ها' })).toBeVisible();
    await expect(
      faDialog.locator('.learn-card').filter({ hasText: 'اولین حرف‌ها' }).first(),
    ).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);
    await faDialog.getByRole('tab', { name: 'نمونه‌ها' }).click();
    await expect(faDialog.locator('.learn-card').filter({ hasText: 'سلام پیکسلی' })).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test.describe('Stage 28 accessibility & Persian/English i18n deep', () => {
  test('high contrast mode, keyboard focus, shortcuts dialog and screen-reader live regions', async ({
    page,
  }) => {
    await startWithSalam(page);

    // Keyboard: first Tab after a fresh load reaches the skip link with a visible focus ring.
    await page.reload();
    await page.keyboard.press('Tab');
    const activeClass = await page.evaluate(() => document.activeElement?.className ?? '');
    expect(activeClass).toContain('skip-link');
    await continueSaved(page);
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    const outlineWidth = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return el ? getComputedStyle(el).outlineWidth : '';
    });
    expect(parseFloat(outlineWidth)).toBeGreaterThanOrEqual(3);

    // Shortcuts dialog documents arrow-key block editing and closes with Escape.
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText('Move the focused block up or down')).toBeVisible();
    await expect(page.getByText('Delete selected blocks')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    // Screen-reader regions: block canvas is labelled, run output is a live status.
    const canvas = page.getByRole('region', { name: /Block canvas/i });
    await expect(canvas).toHaveAttribute('aria-describedby', 'blocks-keyboard-hint');
    await page.locator('.block-palette-button').filter({ hasText: 'Show something' }).click();
    await expect(page.locator('.block-studio [role="status"]').first()).not.toBeEmpty();
    await page.getByRole('button', { name: /Run program/ }).click();
    const output = page.getByLabel('Program output');
    await expect(output).toHaveAttribute('role', 'status');
    await expect(output).toHaveAttribute('aria-live', 'polite');
    await expect(output).toHaveAttribute('aria-atomic', 'true');
    await expect(page.getByText(/Program finished with 1 output line/)).toBeAttached();

    // Error cards are labelled groups with dir=auto mixed text and hidden code.
    const editor = page.getByLabel('Program source');
    await editor.fill('چاپ(assert(1 > 2, "too small"))\n');
    await page.getByRole('button', { name: /Run program/ }).click();
    const card = page.getByRole('group', { name: 'The program stopped on purpose' });
    await expect(card).toBeVisible();
    await expect(card.locator('.human-error__message')).toHaveAttribute('dir', 'auto');
    await expect(card.locator('.diagnostic__code')).toBeHidden();

    // High contrast mode toggles, changes palette tokens and persists.
    await page.getByRole('button', { name: 'Display settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Display settings' });
    await showMoreSettings(settings);
    await expect(settings.getByText(/High contrast/i).first()).toBeVisible();
    await settings.getByRole('checkbox', { name: /High contrast/i }).check();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    const highBg = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim(),
    );
    expect(highBg.toLowerCase()).toBe('#ffffff');
    await expectNoAxeViolations(page);
    await settings.getByRole('button', { name: 'Done' }).click();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await expectNoAxeViolations(page);
  });

  test('200% text scaling, Persian mixed direction and localized digits hold in dialogs', async ({
    page,
  }) => {
    await startWithSalam(page);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    const overflow = async () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(await overflow()).toBeLessThanOrEqual(1);
    await openMore(page);
    await page.getByRole('button', { name: 'Quests', exact: true }).click();
    const learn = page.getByRole('dialog', { name: 'Learn by doing' });
    await expect(learn).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);
    await learn.getByRole('tab', { name: 'Examples' }).click();
    await expect(learn.locator('.learn-card').first()).toBeVisible();
    await learn.getByRole('button', { name: 'Done' }).click();

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
    await page.getByRole('button', { name: 'فارسی', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const faEditor = page.getByLabel('کد برنامه');
    await faEditor.fill('چاپ(assert(1 > 2, "پیام"))\n');
    await page.getByRole('button', { name: /اجرای برنامه/ }).click();
    const faCard = page.locator('.playground-card .human-error').first();
    await expect(faCard.locator('.human-error__message')).toHaveAttribute('dir', 'auto');
    await expect(faCard.locator('.error-snippet')).toHaveAttribute('dir', 'ltr');
    await openMore(page);
    await page.getByRole('button', { name: 'مأموریت‌ها', exact: true }).click();
    const faLearn = page.getByRole('dialog', { name: 'یادگیری با ساختن' });
    await expect(faLearn.getByText(/[۰-۹]+ از [۰-۹]+ مأموریت/)).toBeVisible();
    await expect(faLearn.getByText(/دقیقه/).first()).toBeVisible();
    await expect(faLearn.getByRole('button', { name: 'پاک کردن پیشرفت' })).toHaveCount(0);
    await expectNoAxeViolations(page);
    await faLearn.getByRole('button', { name: 'تمام' }).click();
    await page.getByRole('button', { name: 'تنظیمات نمایش' }).click();
    const faSettings = page.getByRole('dialog');
    await showMoreSettings(faSettings);
    await expect(faSettings.getByText(/کنتراست بالا/).first()).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test.describe('Stage 29 & 33 final QA — beginner home and timed flow', () => {
  test('fresh install: quiet home, template Try it and timed template-to-running flow', async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => {
      window.localStorage.clear();
      window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
    });
    await page.reload();
    await expect(
      page.getByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeVisible();
    await expect(page.locator('.home-choice')).toHaveCount(3);
    await expect(page.getByRole('region', { name: 'Welcome tour' })).toHaveCount(0);
    await expectNoAxeViolations(page);

    const started = Date.now();
    await tryTemplate(page, 'Salam');
    await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 5000 });
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await page.getByRole('button', { name: /Run program/ }).click();
    await expect(page.getByLabel('Program output')).toContainText('Hello, world!');
    const templateToRunningMs = Date.now() - started;
    console.log(`Stage29 template-to-running: ${templateToRunningMs} ms`);
    expect(templateToRunningMs).toBeLessThan(10000);
    await expectNoAxeViolations(page);

    await openMore(page);
    await page.getByRole('button', { name: 'About Syntaxia Studio' }).click();
    const about = page.getByRole('dialog', { name: 'About Syntaxia Studio' });
    await expect(about.getByText('100% offline', { exact: true })).toBeVisible();
    await about.getByRole('button', { name: 'Done' }).click();

    await expect(page.locator('.save-status')).toContainText(/Saved/);
    await page.reload();
    await continueSaved(page);
    await expect(
      page.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeVisible();
    await expect(page.getByRole('region', { name: 'Welcome tour' })).toHaveCount(0);
    await expectNoAxeViolations(page);
  });
});
