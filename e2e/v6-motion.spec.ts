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

test.describe('v6 stage 63 motion system', () => {
  test('prefers-reduced-motion guided path works fa+en with fades and still celebration', async ({
    browser,
  }) => {
    for (const lang of ['en', 'fa'] as const) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        reducedMotion: 'reduce',
        locale: lang === 'fa' ? 'fa-IR' : 'en-US',
      });
      const page = await context.newPage();
      await fresh(page, lang);
      const durations = await page.evaluate(() => {
        const card = document.querySelector('.v5-home-card')!;
        const style = getComputedStyle(card);
        return {
          transition: parseFloat(style.transitionDuration),
          animation: parseFloat(style.animationDuration),
        };
      });
      expect(durations.transition).toBeLessThanOrEqual(0.11);
      expect(durations.animation).toBeLessThanOrEqual(0.11);
      await page.locator('.v5-home-card').first().click();
      await page.locator('#v5-guide-name').fill(lang === 'fa' ? 'زبان آرام' : 'Calm Talk');
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('.v5-guide-body .btn-secondary').click();
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('.v5-big-run').click();
      await expect(page.locator('.v5-guide-step-4')).toBeVisible();
      await expect(page.getByText(lang === 'fa' ? 'تو موفق شدی!' : 'You did it!')).toBeVisible();
      await expect(page.locator('.v5-guide-celebrate')).toBeVisible();
      const confetti = await page.evaluate(() => {
        const piece = document.querySelector('.v6-confetti__piece');
        return piece ? getComputedStyle(piece).animationDuration : 'none';
      });
      if (confetti !== 'none') expect(parseFloat(confetti)).toBeLessThanOrEqual(0.11);
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await expect(page.locator('.v5-studio')).toBeVisible();
      await context.close();
    }
  });

  test('in-app Advanced reduced-motion toggle persists and settles animation immediately', async ({
    page,
  }) => {
    await openStudio(page);
    await page.keyboard.press('Control+k');
    await page.locator('#v5-palette-input').fill('quick settings');
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Quick settings' });
    await expect(dialog).toBeVisible();
    const toggle = dialog.getByRole('checkbox', { name: /Reduce motion/ });
    await toggle.check();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.motion))
      .toBe('reduce');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await expect(page.locator('.v5-palette-panel')).toBeVisible();
    const reduced = await page.evaluate(() => {
      const panel = document.querySelector('.v5-palette-panel')!;
      const style = getComputedStyle(panel);
      return {
        animation: parseFloat(style.animationDuration),
        transition: parseFloat(style.transitionDuration),
      };
    });
    expect(reduced.animation).toBeLessThanOrEqual(0.11);
    expect(reduced.transition).toBeLessThanOrEqual(0.11);
    await page.keyboard.press('Escape');
    await expect(page.locator('.v5-panel-layer')).toHaveCount(0);
    await page.keyboard.press('Control+k');
    await expect(page.locator('.v5-palette-panel')).toBeVisible();
    await page.locator('#v5-palette-input').fill('quick settings');
    await expect(page.locator('.v5-palette-item').first()).toContainText('Quick settings');
    await page.keyboard.press('Enter');
    const again = page.getByRole('dialog', { name: 'Quick settings' });
    await expect(again).toBeVisible();
    const uncheckBox = again.getByRole('checkbox', { name: /Reduce motion/ });
    await expect(uncheckBox).toBeVisible();
    await uncheckBox.uncheck();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.motion ?? null))
      .toBeNull();
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('syntaxia.studio.v6.motion')))
      .toBe('system');
  });

  test('celebration is skippable by any key and remains in step 5', async ({ page }) => {
    await fresh(page, 'en');
    await page.locator('.v5-home-card').first().click();
    await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
    await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
    await page.locator('.v5-guide-body .btn-secondary').click();
    await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
    await page.locator('.v5-big-run').click();
    await expect(page.locator('.v5-guide-step-4')).toBeVisible();
    await expect(page.locator('.v6-confetti__piece').first()).toBeAttached();
    await page.keyboard.press('a');
    await expect(page.locator('.v5-guide-celebrate')).toHaveClass(/is-skipped/);
    await expect(page.locator('.v5-guide-step-4')).toBeVisible();
    await expect(page.locator('.v5-output--guide')).not.toBeEmpty();
    await expect(page.locator('.v6-confetti')).toBeHidden();
  });

  test('block remove shows a sliding undo toast with progress and restores the block', async ({ page }) => {
    await openStudio(page);
    const before = await page.locator('.v5-block').count();
    await page.locator('.v5-tray-block').first().click();
    await expect(page.locator('.v5-block')).toHaveCount(before + 1);
    await page.locator('.v5-block__remove').last().click();
    await expect(page.locator('.v5-block')).toHaveCount(before);
    const toast = page.locator('.v5-toast');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText('Block removed');
    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.v5-block')).toHaveCount(before + 1);
    await expect(page.locator('.v5-toast')).toHaveCount(0);
  });

  test('frame trace at 4x CPU throttle + 50-panel heap check (no animation long tasks, no leak)', async ({
    page,
  }) => {
    await openStudio(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const trace = await page.evaluate(async () => {
      const runTrace = async (action: () => void, waitMs: number) => {
        const frames: number[] = [];
        const tasks: number[] = [];
        let last = performance.now();
        let active = true;
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) tasks.push(entry.duration);
        });
        try {
          observer.observe({ type: 'longtask' });
        } catch {
          // longtask observer unavailable
        }
        const loop = (now: number) => {
          frames.push(now - last);
          last = now;
          if (active) requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
        action();
        const started = performance.now();
        while (frames.length < 24 && performance.now() - started < waitMs) {
          await new Promise((resolve) => setTimeout(resolve, 16));
        }
        active = false;
        observer.disconnect();
        const sorted = [...frames].sort((a, b) => a - b);
        return {
          frames: frames.length,
          p50: Math.round(sorted[Math.floor(sorted.length * 0.5)] * 10) / 10,
          p95: Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10,
          max: Math.round(Math.max(...frames) * 10) / 10,
          longTasks: tasks.length,
          maxLongTask: tasks.length ? Math.round(Math.max(...tasks) * 10) / 10 : 0,
        };
      };
      const panel = await runTrace(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
      }, 2500);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 200));
      const run = await runTrace(() => {
        document.querySelector<HTMLButtonElement>('.v5-run-button')?.click();
      }, 2500);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return { panel, run };
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    test.info().annotations.push({ type: 'frame-trace', description: JSON.stringify(trace) });
    // Environment-independent gate: animation must not create main-thread long tasks.
    // p50/p95 are recorded for PROGRESS and re-measured on the CI runner in stage 67.
    expect(trace.panel.frames).toBeGreaterThan(0);
    expect(trace.run.frames).toBeGreaterThan(0);
    expect(trace.panel.longTasks).toBe(0);
    expect(trace.run.longTasks).toBe(0);

    // Heap check: open/close panels 50 rounds should not grow monotonically.
    await cdp.send('HeapProfiler.collectGarbage');
    const before = (await cdp.send('Performance.getMetrics')).metrics.find(
      (m) => m.name === 'JSHeapUsedSize',
    )?.value ?? 0;
    await page.evaluate(async () => {
      for (let i = 0; i < 50; i += 1) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 0));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    });
    await cdp.send('HeapProfiler.collectGarbage');
    const after = (await cdp.send('Performance.getMetrics')).metrics.find(
      (m) => m.name === 'JSHeapUsedSize',
    )?.value ?? 0;
    const growthMb = Math.round(((after - before) / 1048576) * 10) / 10;
    test.info().annotations.push({ type: 'heap-growth-mb', description: String(growthMb) });
    expect(growthMb).toBeLessThan(6);
  });
});

test.describe('v6 stage 63 motion screenshots', () => {
  const SHOTS = 'docs/screenshots/v6';

  test('reduced-motion home/studio/guided and deterministic mid-animation frames fa+en', async ({
    browser,
  }) => {
    for (const lang of ['en', 'fa'] as const) {
      for (const theme of ['light', 'dark'] as const) {
        const context = await browser.newContext({
          viewport: { width: 1280, height: 800 },
          reducedMotion: 'reduce',
          colorScheme: theme,
          locale: lang === 'fa' ? 'fa-IR' : 'en-US',
        });
        const page = await context.newPage();
        await fresh(page, lang, theme);
        await page.screenshot({
          path: `${SHOTS}/stage63-reduced-home-${lang}-${theme}.png`,
          animations: 'disabled',
        });
        await page.locator('.v5-home-card').first().click();
        await page
          .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
          .click();
        await page.locator('.v5-studio').waitFor();
        await page.screenshot({
          path: `${SHOTS}/stage63-reduced-studio-${lang}-${theme}.png`,
          animations: 'disabled',
        });
        await page.evaluate(() => window.localStorage.removeItem('syntaxia.studio.v5.guide'));
        await page.reload({ waitUntil: 'networkidle' });
        await page.locator('.v5-home-card').first().click();
        await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
        await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
        await page.locator('.v5-guide-step-2').waitFor();
        await page.screenshot({
          path: `${SHOTS}/stage63-reduced-guided-${lang}-${theme}.png`,
          animations: 'disabled',
        });
        await context.close();
      }
    }

    for (const lang of ['en', 'fa'] as const) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        locale: lang === 'fa' ? 'fa-IR' : 'en-US',
      });
      const page = await context.newPage();
      await fresh(page, lang, 'light');
      await page.locator('.v5-home-card').first().click();
      await page
        .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
        .click();
      await page.locator('.v5-studio').waitFor();
      await page.keyboard.press('Control+k');
      await page.locator('.v5-palette-panel').waitFor();
      await page.addStyleTag({
        content: '.v5-palette-panel{animation-delay:-90ms!important;animation-play-state:paused!important;}',
      });
      await page.screenshot({
        path: `${SHOTS}/stage63-mid-panel-${lang}.png`,
        animations: 'allow',
      });
      await page.keyboard.press('Escape');
      // deterministic snap flash frame
      await page.evaluate(() => {
        const block = document.querySelector('.v5-block');
        block?.classList.add('is-dropping');
      });
      await page.addStyleTag({
        content: '.v5-block.is-dropping::after{animation-delay:-80ms!important;animation-play-state:paused!important;}',
      });
      await page.screenshot({
        path: `${SHOTS}/stage63-mid-snap-${lang}.png`,
        animations: 'allow',
      });
      // deterministic celebration mid frame
      await page.evaluate(() => window.localStorage.removeItem('syntaxia.studio.v5.guide'));
      await page.reload({ waitUntil: 'networkidle' });
      await page.locator('.v5-home-card').first().click();
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('.v5-guide-body .btn-secondary').click();
      await page.locator('.v5-guided .v5-guide-actions__right .btn-primary').click();
      await page.locator('.v5-big-run').click();
      await page.locator('.v5-guide-step-4').waitFor();
      await page.addStyleTag({
        content:
          '.v6-confetti__piece,.v6-mascot__body{animation-delay:-180ms!important;animation-play-state:paused!important;}',
      });
      await page.screenshot({
        path: `${SHOTS}/stage63-mid-celebration-${lang}.png`,
        animations: 'allow',
      });
      await context.close();
    }
  });
});
