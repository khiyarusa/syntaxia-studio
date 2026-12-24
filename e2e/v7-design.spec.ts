import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { measureTextGeometry } from './helpers/textGeometry';

async function openKit(page: Page, lang: 'en' | 'fa', theme: 'light' | 'dark') {
  await page.goto('/?v7kit=1');
  await page.evaluate(
    ({ lang, theme }) => {
      localStorage.setItem('syntaxia.studio.lang', lang);
      localStorage.setItem('syntaxia.studio.theme', theme);
    },
    { lang, theme },
  );
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.locator('[data-v7-kit="true"]').waitFor();
}

test.describe('v7 design system 5.0 primitives', () => {
  for (const lang of ['en', 'fa'] as const) {
    for (const theme of ['light', 'dark'] as const) {
      test(`primitives ${lang}-${theme}: geometry, no vertical text, axe, screenshot`, async ({
        browser,
      }) => {
        const context = await browser.newContext({
          viewport: { width: 1280, height: 800 },
          colorScheme: theme,
          locale: lang === 'fa' ? 'fa-IR' : 'en-US',
        });
        const page = await context.newPage();
        await openKit(page, lang, theme);

        const bannedStyles = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-v7-kit] *')).filter((el) => {
            const s = getComputedStyle(el);
            return (
              s.overflowWrap === 'anywhere' ||
              s.wordBreak === 'break-all' ||
              s.writingMode.startsWith('vertical')
            );
          }).length,
        );
        expect(bannedStyles).toBe(0);
        expect(await measureTextGeometry(page)).toEqual([]);

        // 200% text scale must still avoid the vertical-column signature.
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '200%';
        });
        expect(await measureTextGeometry(page)).toEqual([]);
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '';
        });

        await page.screenshot({
          path: `docs/screenshots/v7/stage71-kit-${lang}-${theme}.png`,
          animations: 'disabled',
        });

        const axe = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        const serious = axe.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''));
        expect(serious).toEqual([]);
        await context.close();
      });
    }
  }
});
