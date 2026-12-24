import { expect, test } from '@playwright/test';
import { measureTextGeometry } from './helpers/textGeometry';

test.describe('v7 text-geometry probe', () => {
  test('catches a deliberately broken vertical-column fixture', async ({ page }) => {
    await page.setContent(`
      <style>
        .narrow { width: 1ch; word-break: break-all; font: 16px/1.5 sans-serif; }
      </style>
      <p class="narrow">vertical letters stack one by one</p>
    `);
    const violations = await measureTextGeometry(page);
    expect(violations.some((v) => v.kind === 'vertical-column')).toBe(true);
  });

  test('passes normal wrapping text', async ({ page }) => {
    await page.setContent(`
      <style>
        p { width: 28rem; overflow-wrap: break-word; font: 16px/1.5 sans-serif; }
      </style>
      <p>This sentence wraps like a normal paragraph should.</p>
      <p lang="fa" dir="rtl">این جمله هم مثل یک پاراگراف معمولی می‌شکند.</p>
    `);
    await expect(measureTextGeometry(page)).resolves.toEqual([]);
  });
});
