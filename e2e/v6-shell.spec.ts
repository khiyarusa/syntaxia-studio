import { expect, test, type Page } from '@playwright/test';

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
  await expect(page.locator('.v5-studio')).toBeVisible();
}

test.describe('v6 stage 62 refined one-screen shell', () => {
  test('save whisper is one control with live state; undo/redo tooltips show shortcuts', async ({
    page,
  }) => {
    await openStudio(page);
    await expect(page.locator('.v5-save-whisper')).toHaveCount(1);
    await expect(page.locator('.v5-save-whisper .v5-save-dot')).toHaveCount(1);
    await expect(page.locator('.v5-save-dot--saved')).toBeVisible({ timeout: 5000 });
    const undo = page.getByRole('button', { name: 'Undo' });
    const redo = page.getByRole('button', { name: 'Redo' });
    await expect(undo).toHaveAttribute('title', /Ctrl\+Z/);
    await expect(redo).toHaveAttribute('title', /Ctrl\+Shift\+Z/);
    await expect(undo).toBeDisabled();
    await expect(redo).toBeDisabled();
    const live = page.locator('.v5-sr-only[role="status"]');
    await expect(live.filter({ hasText: /Saved|Saving/ }).first()).toBeAttached();
  });

  test('focus mode F leaves only canvas + Run, announces politely, and F restores chrome', async ({
    page,
  }) => {
    await openStudio(page);
    await page.keyboard.press('f');
    await expect(page.locator('.v5-tray')).toHaveCount(0);
    await expect(page.locator('.v5-save-whisper')).toHaveCount(0);
    await expect(page.locator('.v5-advanced-trigger')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '▶ Run' })).toBeVisible();
    await expect(page.locator('.v5-sr-only[role="status"]').filter({ hasText: /Focus mode is on/ })).toBeAttached();
    await page.keyboard.press('f');
    await expect(page.locator('.v5-tray')).toHaveCount(1);
    await expect(page.locator('.v5-save-whisper')).toHaveCount(1);
    await expect(page.locator('.v5-sr-only[role="status"]').filter({ hasText: /Focus mode is off/ })).toBeAttached();
  });

  test('recent project is one quiet line under the 3 home cards and opens the studio', async ({ page }) => {
    await openStudio(page);
    await expect(page.locator('.v5-save-dot--saved')).toBeVisible({ timeout: 5000 });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('.v5-home-card')).toHaveCount(3);
    const recent = page.locator('.v5-home-recent');
    await expect(recent).toBeVisible();
    await expect(recent).toContainText(/Last time:/);
    await expect(page.locator('[data-v5-primary="true"]')).toHaveCount(3);
    await recent.click();
    await expect(page.locator('.v5-studio')).toBeVisible();
  });

  test('keyboard-first palette + intent: fa layout Ctrl+K, arrows, aria-activedescendant, fa synonyms', async ({
    page,
  }) => {
    await openStudio(page, 'fa');
    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ن', code: 'KeyK', ctrlKey: true, bubbles: true }),
      );
    });
    const palette = page.getByRole('dialog', { name: 'هر چیزی را پیدا کن' });
    await expect(palette).toBeVisible();
    const input = page.locator('#v5-palette-input');
    await input.fill('پیشرفته');
    await expect(page.locator('.v5-palette-item').first()).toContainText('باز کردن پیشرفته');
    await expect(page.locator('.v5-palette-item').first()).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#v5-palette-input')).toHaveAttribute('aria-activedescendant', /v5-palette-opt-/);
    await page.keyboard.press('Escape');
    await expect(page.locator('.v5-panel-layer')).toHaveCount(0);
    await expect(page.locator('#v5-canvas')).toBeFocused();

    const intent = page.locator('#v5-intent-input');
    await intent.fill('تکرار');
    const opts = page.locator('.v5-intent__suggestion');
    await expect(opts.first()).toBeVisible();
    expect(await opts.count()).toBeLessThanOrEqual(3);
    await expect(opts.first()).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowDown');
    const activeId = await intent.getAttribute('aria-activedescendant');
    expect(activeId).toContain('v5-intent-opt-');
    await page.keyboard.press('Escape');
    await expect(intent).toHaveValue('');
  });

  test('floating panels: one at a time, click-outside + Esc return focus, Tab trapped, Run never covered', async ({
    page,
  }) => {
    await openStudio(page);
    const runBox = await page.locator('.v5-run-button').boundingBox();
    await page.keyboard.press('Control+k');
    await expect(page.locator('.v5-palette-panel')).toBeVisible();
    await expect(page.locator('.v5-panel-layer')).toHaveCount(1);
    // Run stays visible and on top at its own position
    const topEl = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest('.v5-run-button') !== null,
      { x: (runBox?.x ?? 0) + (runBox?.width ?? 0) / 2, y: (runBox?.y ?? 0) + (runBox?.height ?? 0) / 2 },
    );
    expect(topEl).toBe(true);
    // click outside closes palette
    await page.locator('.v5-panel-layer').click({ position: { x: 8, y: 8 } });
    await expect(page.locator('.v5-panel-layer')).toHaveCount(0);
    await expect(page.locator('#v5-canvas')).toBeFocused();
    // Esc closes advanced and returns focus to canvas
    await page.locator('.v5-advanced-trigger').click();
    await expect(page.locator('.v5-advanced-panel')).toBeVisible();
    await expect(page.locator('.v5-panel-layer')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.v5-panel-layer')).toHaveCount(0);
    await expect(page.locator('#v5-canvas')).toBeFocused();
    // Tab stays inside panel
    await page.locator('.v5-tray__all').click();
    await expect(page.locator('.v5-allblocks-panel')).toBeVisible();
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(
        () => Boolean(document.activeElement?.closest('.v5-allblocks-panel')),
      );
      expect(inside).toBe(true);
    }
    await page.keyboard.press('Escape');
  });

  test('Ctrl+K during guided closes guide preserving draft and opens one panel; guided keeps step across language switch', async ({
    page,
  }) => {
    await fresh(page, 'en');
    await page.locator('.v5-home-card').first().click();
    await expect(page.locator('.v5-guide-step-0')).toBeVisible();
    await page.locator('#v5-guide-name').fill('Switchy');
    await page.keyboard.press('Control+k');
    await expect(page.locator('.v5-palette-panel')).toBeVisible();
    await expect(page.locator('.v5-panel-layer')).toHaveCount(1);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.v5-home-card').first()).toContainText('Continue where you left off');

    await page.locator('.v5-home-card').first().click();
    await expect(page.locator('.v5-guide-step-0')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('.v5-guide-step-1')).toBeVisible();
    await page.locator('.v5-lang-pick__option').nth(1).click();
    await expect(page.getByText('قدم ۲ از ۵')).toBeVisible();
    await expect(page.locator('.v5-guided')).toContainText('کدام واژه یعنی');
    await page.getByRole('button', { name: 'بعدی' }).click();
    await expect(page.locator('.v5-guide-step-2')).toBeVisible();
  });
});
