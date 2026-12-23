import { expect, test } from '@playwright/test';

const BLOCKS_500 = Array.from({ length: 500 }, (_, index) => ({
  id: `b-${index}`,
  kind: 'print',
  value: `"line ${index}"`,
}));
const BLOCKS_2000 = Array.from({ length: 2000 }, (_, index) => ({
  id: `b-${index}`,
  kind: 'print',
  value: `"line ${index}"`,
}));

const baseLanguage = {
  irVersion: 1,
  id: 'salam',
  version: '0.1.0',
  name: 'Salam',
  description: { en: 'Friendly Persian teaching language.', fa: 'زبان آموزشی فارسی.' },
  templateKind: 'education',
  keywordLanguage: 'fa',
  keywords: {
    let: { en: 'let', fa: 'بگذار' },
    print: { en: 'print', fa: 'چاپ' },
    if: { en: 'if', fa: 'اگر' },
    else: { en: 'else', fa: 'وگرنه' },
    while: { en: 'while', fa: 'تا' },
    function: { en: 'function', fa: 'کار' },
    return: { en: 'return', fa: 'برگرد' },
    true: { en: 'true', fa: 'درست' },
    false: { en: 'false', fa: 'نادرست' },
  },
  syntaxStyle: 'indentation',
  operators: { arithmetic: true, comparison: true, logical: true, assignment: true },
  typing: 'dynamic',
  features: {
    functions: true,
    classes: false,
    lists: true,
    maps: true,
    files: false,
    network: false,
    async: false,
    generics: false,
    nullSafety: false,
  },
  types: { structs: [], enums: [], unions: [] },
};

function projectWith(blocks: unknown[] | null) {
  return {
    formatVersion: 1,
    revision: 1,
    language: baseLanguage,
    workspace: {
      selectedBlockId: null,
      playgroundCode: 'چاپ("سلام")\n',
      playgroundOutput: [],
      ...(blocks ? { blocksJson: JSON.stringify(blocks) } : {}),
    },
  };
}

async function openWithBlocks(page: import('@playwright/test').Page, blocks: unknown[] | null) {
  await page.addInitScript((saved) => {
    window.localStorage.setItem('syntaxia.studio.v2.advanced', 'true');
    window.localStorage.setItem('syntaxia.studio.v2.welcome', 'true');
    window.localStorage.setItem('syntaxia.studio.celebrated', 'true');
    window.localStorage.setItem('syntaxia.studio.v1.project', JSON.stringify(saved));
  }, projectWith(blocks));
  await page.goto('/');
  await page.getByRole('button', { name: /Continue my language/i }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'About your language' })).toBeVisible();
  await page.locator('.block-studio').scrollIntoViewIfNeeded();
}

test.describe('Stage 42 block canvas mega', () => {
  test('keeps 500 and 2,000 block projects smooth with virtualization', async ({ page }) => {
    for (const [count, blocks] of [
      [500, BLOCKS_500],
      [2000, BLOCKS_2000],
    ] as const) {
      await openWithBlocks(page, [...blocks]);
      await expect(page.locator('.block-card')).toHaveCount(80);
      await expect(page.locator('.block-window-nav')).toContainText(`of ${count}`);
      const fps = await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            let frames = 0;
            const start = performance.now();
            const tick = (now: number) => {
              frames += 1;
              if (now - start < 700) requestAnimationFrame(tick);
              else resolve(Math.round((frames * 1000) / (now - start)));
            };
            requestAnimationFrame(tick);
          }),
      );
      console.log(`Stage 42 canvas ${count} blocks: ${fps} fps`);
      expect(fps).toBeGreaterThanOrEqual(30);
      if (count === 500) {
        await page.getByRole('button', { name: 'More blocks' }).click();
        await expect(page.locator('.block-window-nav')).toContainText('81–160');
      }
      await page.evaluate(() => localStorage.removeItem('syntaxia.studio.v1.project'));
    }
  });

  test('scripted scenario builds a language using only canvas and floating panels', async ({ page }) => {
    await openWithBlocks(page, null);
    const panel = page.getByRole('complementary', { name: 'Block list' });
    await expect(panel).toBeVisible();

    // Add two blocks from the floating palette.
    await panel.locator('.block-palette-button').filter({ hasText: 'Show something' }).click();
    await panel.locator('.block-palette-button').filter({ hasText: 'Remember a value' }).click();
    await expect(page.locator('.block-card')).toHaveCount(2);
    await expect(page.locator('.block-live-preview__code')).toContainText('چاپ("Hello")');

    // Find, copy and paste through the canvas toolbar.
    await page.getByLabel('Find in blocks').fill('Hello');
    await expect(page.getByText('1 of 1')).toBeVisible();
    await page.locator('.block-card input[type="checkbox"]').first().check();
    await page.getByRole('button', { name: 'Copy blocks', exact: true }).click();
    await page.getByRole('button', { name: 'Paste', exact: true }).click();
    await expect(page.locator('.block-card')).toHaveCount(3);

    // Minimap jumps and zoom works.
    await page.locator('.block-minimap__item').last().click();
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await expect(page.getByText('Zoom 75%')).toBeVisible();

    // Big canvas covers at least 75% of the window at normal zoom.
    await page.getByRole('button', { name: 'Fit', exact: true }).click();
    await page.getByRole('button', { name: 'Big canvas' }).click();
    const stageBox = await page.locator('.block-stage').boundingBox();
    const canvasBox = await page.locator('.block-canvas').boundingBox();
    expect(stageBox?.width ?? 0).toBeGreaterThanOrEqual(1440 * 0.75);
    expect(canvasBox?.width ?? 0).toBeGreaterThanOrEqual(1440 * 0.75);
    const ratio = (canvasBox?.height ?? 0) / 960;
    expect(ratio).toBeGreaterThanOrEqual(0.75);

    // Collapse a floating panel; the layout persists after reload.
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await page.getByRole('complementary', { name: 'Block list' }).getByRole('button', { name: 'Hide' }).click();
    await page.reload();
    await page.getByRole('button', { name: /Continue my language/i }).click();
    await expect(page.getByRole('complementary', { name: 'Block list' }).getByRole('button', { name: 'Show' })).toBeVisible();
    await expect(page.getByText('Zoom 75%')).toBeVisible();
  });
});
