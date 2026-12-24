import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function fresh(page: Page, lang: 'en' | 'fa' = 'en') {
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

async function openStudio(page: Page, lang: 'en' | 'fa' = 'en') {
  await fresh(page, lang);
  await page.locator('.v5-home-card').first().click();
  await page
    .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
    .click();
  await expect(page.locator('.v5-studio')).toBeVisible();
}

async function axeClean(page: Page) {
  await page.evaluate(() => {
    if (document.getElementById('axe-no-motion')) return;
    const style = document.createElement('style');
    style.id = 'axe-no-motion';
    style.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
    document.head.appendChild(style);
  });
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target.join(' ')) }))).toEqual([]);
}

test.describe('v6 stage 64 block studio depth', () => {
  test('keyboard pick-up/move/drop/cancel, floating inspector, sentence highlight and autosave', async ({
    page,
  }) => {
    await openStudio(page);
    await page.locator('.v5-tray-block').nth(3).click();
    await expect(page.locator('.v5-block')).toHaveCount(2);
    await axeClean(page);

    const labels = () =>
      page.locator('.v5-block__label').allTextContents();
    const before = await labels();
    const firstBlock = page.locator('.v5-block').first();
    await firstBlock.focus();
    await page.keyboard.press('Space');
    await expect(page.locator('.v5-sr-only[role="status"][aria-live="polite"]').filter({ hasText: /Picked up/ }).first()).toBeAttached();
    await expect(page.locator('.v5-block').first()).toHaveAttribute('data-picked', 'true');
    await page.keyboard.press('ArrowDown');
    const moved = await labels();
    expect(moved[1]).toBe(before[0]);
    await page.keyboard.press('Enter');
    await expect(page.locator('.v5-block').first()).not.toHaveAttribute('data-picked', 'true');
    // cancel restores order
    await page.locator('.v5-block').first().focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    expect(await labels()).toEqual(moved);
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    expect(await labels()).toEqual(before);

    // Floating inspector with one panel at a time
    await page.locator('.v5-block').first().click();
    const inspector = page.getByRole('dialog', { name: 'Edit this block' });
    await expect(inspector).toBeVisible();
    await expect(page.locator('.v5-panel-layer')).toHaveCount(1);
    await axeClean(page);
    await inspector.locator('input').first().fill('"Hi there"');
    await expect(page.locator('.v5-sentence__match')).toContainText('Hi there');
    await inspector.getByRole('button', { name: 'Make a copy' }).click();
    await expect(page.locator('.v5-block')).toHaveCount(3);
    await expect(page.locator('.v5-sr-only[role="status"][aria-live="polite"]').filter({ hasText: /Copied the block/ }).first()).toBeAttached();
    await page.keyboard.press('Escape');
    await expect(page.locator('.v5-panel-layer')).toHaveCount(0);
    await expect(page.locator('.v5-save-dot--saved')).toBeVisible({ timeout: 5000 });
    const stored = await page.evaluate(() =>
      JSON.parse(window.localStorage.getItem('syntaxia.studio.v1.project') ?? '{}'),
    );
    expect(JSON.parse(stored.workspace.blocksJson)).toHaveLength(3);
  });

  test('fa studio keyboard path works with plain Persian labels and zero overflow', async ({ page }) => {
    await openStudio(page, 'fa');
    await page.locator('.v5-tray-block').first().click();
    await expect(page.locator('.v5-block')).toHaveCount(2);
    await page.locator('.v5-block').first().focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator('.v5-block').first()).toHaveAttribute('aria-label', /برداشتی|فاصله|جابه/);
    await axeClean(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('10k-block project stays virtualised and draggable; drop on board edge clamps into view', async ({
    page,
  }) => {
    await openStudio(page);
    await page.evaluate(() => {
      const raw = window.localStorage.getItem('syntaxia.studio.v1.project');
      if (!raw) throw new Error('project missing');
      const project = JSON.parse(raw);
      const huge = Array.from({ length: 10000 }, (_, index) => ({
        id: `big-${index}`,
        kind: 'print',
        value: `"line ${index}"`,
      }));
      project.workspace.blocksJson = JSON.stringify(huge);
      window.localStorage.setItem('syntaxia.studio.v1.project', JSON.stringify(project));
      window.localStorage.removeItem('syntaxia.studio.v5.guide');
    });
    await page.reload({ waitUntil: 'networkidle' });
    const started = Date.now();
    await page.locator('.v5-home-card').nth(2).click();
    await page.locator('.v5-studio').waitFor();
    const elapsed = Date.now() - started;
    test.info().annotations.push({ type: 'open-10k-ms', description: String(elapsed) });
    expect(elapsed).toBeLessThan(8000);
    const rendered = await page.locator('.v5-block').count();
    expect(rendered).toBeGreaterThan(0);
    expect(rendered).toBeLessThanOrEqual(120);
    const spacer = await page.locator('.v5-board-spacer').last().boundingBox();
    expect(spacer?.height ?? 0).toBeGreaterThan(100000);

    const board = await page.locator('.v5-board').boundingBox();
    const tray = await page.locator('.v5-tray-block').first().boundingBox();
    expect(board && tray).toBeTruthy();
    await page.mouse.move(tray!.x + tray!.width / 2, tray!.y + tray!.height / 2);
    await page.mouse.down();
    await page.mouse.move(tray!.x + 40, tray!.y - 30);
    await page.mouse.move(board!.x + 8, board!.y + 8);
    const ghost = page.locator('.v5-drag-ghost');
    await expect(ghost).toBeVisible();
    const transform = await ghost.evaluate((el) => (el as HTMLElement).style.transform);
    expect(transform).toContain('translate3d');
    await page.mouse.up();
    // edge drop adds one block and stays virtualised
    await expect(page.locator('.v5-block').first()).toBeVisible();
    expect(await page.locator('.v5-block').count()).toBeLessThanOrEqual(120);
  });
});
