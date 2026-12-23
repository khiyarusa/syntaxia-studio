import { expect, test, type Page } from '@playwright/test';

const BANNED =
  /\b(AST|IR|codegen|transpil(?:er|e|es|ed|ing)|lexer|parser|tokens?|WASM|stdlib|grammar|runtime|bytecode|opcodes?|compil(?:e|er|ers|ing|ed)|stack ?trace|TypeError|SyntaxError|ReferenceError|RangeError)\b|پارسر|کامپایل(?:ر|گر)?|ترنسپایلر|توکن(‌ها|ها)?|درخت نحو|زمان اجرا|گرامر|استاندارد ?لایبرری|بایت[\s\u200c]?کد|آپ[\s\u200c]?کد|ردپای پشته/i;

async function fresh(page: Page, lang: 'en' | 'fa', theme: 'light' | 'dark') {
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

async function census(page: Page) {
  return page.evaluate((bannedSource) => {
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return (
        r.width > 0 &&
        r.height > 0 &&
        s.display !== 'none' &&
        s.visibility !== 'hidden' &&
        Number(s.opacity) > 0
      );
    };
    const rect = document.querySelector('.v5-canvas')?.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const area = rect
      ? Math.max(0, Math.min(rect.right, vw) - Math.max(rect.left, 0)) *
        Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0))
      : 0;
    const primary = Array.from(
      document.querySelectorAll('button.btn-primary, .home-choice--primary, [data-v5-primary="true"]'),
    ).filter(visible);
    const regex = new RegExp(bannedSource, 'gi');
    const parts: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || !visible(parent)) continue;
      if (parent.closest('.v5-advanced-panel')) continue;
      parts.push(node.nodeValue ?? '');
    }
    for (const el of Array.from(document.querySelectorAll('*'))) {
      if (!visible(el) || el.closest('.v5-advanced-panel')) continue;
      for (const attr of ['aria-label', 'title', 'placeholder', 'alt']) {
        const value = el.getAttribute(attr);
        if (value) parts.push(value);
      }
    }
    const jargon = [
      ...new Set((parts.join(' \n ').match(regex) ?? []).map((hit) => hit.toLowerCase())),
    ];
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"]')).filter(visible);
    return {
      canvasPct: Math.round((area / (vw * vh)) * 1000) / 10,
      primaryCount: primary.length,
      jargon,
      dialogs: dialogs.length,
      horizontalOverflow: document.documentElement.scrollWidth - vw,
    };
  }, BANNED.source);
}

function assertCalm(m: Awaited<ReturnType<typeof census>>, label: string) {
  expect(m.canvasPct, `${label} canvas >=88%`).toBeGreaterThanOrEqual(88);
  expect(m.primaryCount, `${label} primary <=3`).toBeLessThanOrEqual(3);
  expect(m.jargon, `${label} jargon incl. tooltips/aria`).toEqual([]);
  expect(m.dialogs, `${label} one panel`).toBeLessThanOrEqual(1);
  expect(m.horizontalOverflow, `${label} overflow`).toBeLessThanOrEqual(1);
}

test.describe('v6 stage 60 census gates', () => {
  test('every default state keeps canvas >=88%, <=3 primary actions and zero jargon in text/tooltips/aria', async ({
    browser,
  }) => {
    for (const { lang, theme, width, height } of [
      { lang: 'en' as const, theme: 'light' as const, width: 1280, height: 800 },
      { lang: 'fa' as const, theme: 'dark' as const, width: 1024, height: 640 },
    ]) {
      const context = await browser.newContext({
        viewport: { width, height },
        colorScheme: theme,
        locale: lang === 'fa' ? 'fa-IR' : 'en-US',
      });
      const page = await context.newPage();
      await fresh(page, lang, theme);
      const tag = `${lang}-${theme}-${width}x${height}`;

      assertCalm(await census(page), `${tag} home`);

      await page.locator('.v5-home-card').first().click();
      await page.locator('.v5-guide-step-0').waitFor();
      assertCalm(await census(page), `${tag} guided-1`);
      const next = () => page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('#v5-guide-name').fill(lang === 'fa' ? 'زبان آزمون' : 'Star Talk');
      await next();
      await page.locator('.v5-guide-step-1').waitFor();
      assertCalm(await census(page), `${tag} guided-2`);
      await next();
      await page.locator('.v5-guide-step-2').waitFor();
      assertCalm(await census(page), `${tag} guided-3`);
      await page.locator('.v5-guide-body .btn-secondary').click();
      await next();
      await page.locator('.v5-guide-step-3').waitFor();
      assertCalm(await census(page), `${tag} guided-4`);
      await page.locator('.v5-big-run').click();
      await page.locator('.v5-guide-step-4').waitFor();
      assertCalm(await census(page), `${tag} guided-5`);
      await next();
      await page.locator('.v5-studio').waitFor();
      assertCalm(await census(page), `${tag} studio`);

      await page.locator('#v5-intent-input').fill(lang === 'fa' ? 'تکرار' : 'say');
      await page.locator('.v5-intent__results').waitFor();
      assertCalm(await census(page), `${tag} intent`);
      await page.locator('#v5-intent-input').fill('');

      await page.keyboard.press('Control+k');
      await page.locator('.v5-palette-panel').waitFor();
      assertCalm(await census(page), `${tag} palette`);
      await page.keyboard.press('Escape');

      await page.locator('.v5-advanced-trigger').click();
      await page.locator('.v5-advanced-panel').waitFor();
      assertCalm(await census(page), `${tag} advanced`);
      await page.keyboard.press('Escape');

      await page.locator('.v5-tray__all').click();
      await page.locator('.v5-allblocks-panel').waitFor();
      assertCalm(await census(page), `${tag} allblocks`);
      await page.keyboard.press('Escape');

      await page.locator('.v5-run-button').click();
      await page.locator('.v5-run-panel').waitFor();
      await page.locator('.v5-run-panel .v5-output, .v5-run-panel .v5-error-card').first().waitFor();
      assertCalm(await census(page), `${tag} run`);
      await page.keyboard.press('Escape');

      await context.close();
    }
  });
});
