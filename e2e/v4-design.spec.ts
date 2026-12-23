import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const baseProject = JSON.parse(
  readFileSync(resolve(process.cwd(), 'examples/projects/hello-salam.syntaxia.json'), 'utf8'),
);
const project = {
  ...baseProject,
  workspace: {
    ...baseProject.workspace,
    blocksJson: JSON.stringify([
      { id: 'demo-1', kind: 'print', value: '"Hello"' },
    ]),
    playgroundCode: 'چاپ("سلام")\n',
  },
};

const LANGS = [
  { lang: 'en', dir: 'ltr', continueLabel: /Continue my language/i, settings: /Display settings/i },
  { lang: 'fa', dir: 'rtl', continueLabel: /ادامهٔ زبان من/, settings: /تنظیمات نمایش/ },
] as const;
const THEMES = ['light', 'dark'] as const;
const DENSITIES = ['comfortable', 'compact'] as const;

// Stage 41 acceptance: home, canvas, playground and settings across
// fa/en x light/dark x both density modes.
for (const locale of LANGS) {
  for (const theme of THEMES) {
    for (const density of DENSITIES) {
      test(`design matrix ${locale.lang} ${theme} ${density}`, async ({ page }) => {
        await page.clock.install({ time: new Date('2026-12-23T12:00:00Z') });
        await page.addInitScript(
          ({ savedProject, lang, themeName, densityName }) => {
            window.localStorage.setItem('syntaxia.studio.v2.advanced', 'true');
            window.localStorage.setItem('syntaxia.studio.v2.welcome', 'true');
            window.localStorage.setItem('syntaxia.studio.celebrated', 'true');
            window.localStorage.setItem('syntaxia.studio.lang', lang);
            window.localStorage.setItem('syntaxia.studio.theme', themeName);
            window.localStorage.setItem('syntaxia.studio.v4.density', densityName);
            window.localStorage.setItem(
              'syntaxia.studio.v1.project',
              JSON.stringify(savedProject),
            );
          },
          { savedProject: project, lang: locale.lang, themeName: theme, densityName: density },
        );

        const shot = async (name: string, target = page) => {
          await page.evaluate(async () => {
            await document.fonts.ready;
          });
          await page.waitForTimeout(150);
          await expect(target).toHaveScreenshot(
            `v4-41-${locale.lang}-${theme}-${density}-${name}.png`,
            { animations: 'disabled', maxDiffPixelRatio: 0.01 },
          );
        };

        await page.goto('/');
        await expect(page.locator('html')).toHaveAttribute('dir', locale.dir);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        if (density === 'compact') {
          await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
        }
        await expect(page.locator('.home-choice')).toHaveCount(3);
        await shot('home');

        await page.getByRole('button', { name: locale.continueLabel }).click();
        await expect(page.locator('#blocks-title')).toBeVisible();
        await page.locator('.block-studio').scrollIntoViewIfNeeded();
        await shot('canvas', page.locator('.block-studio'));

        await page.locator('#try-it').scrollIntoViewIfNeeded();
        await shot('playground', page.locator('#try-it'));

        await page.getByRole('button', { name: locale.settings }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        await shot('settings', dialog);
      });
    }
  }
}
