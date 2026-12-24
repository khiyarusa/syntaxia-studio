import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { measureTextGeometry } from './helpers/textGeometry';

async function fresh(page: Page, lang: 'en' | 'fa' = 'en') {
  await page.goto('/');
  await page.evaluate((lang) => {
    window.localStorage.clear();
    window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
    window.localStorage.setItem('syntaxia.studio.lang', lang);
    window.localStorage.setItem('syntaxia.studio.theme', 'light');
  }, lang);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
}

async function openStudio(page: Page, lang: 'en' | 'fa' = 'en') {
  await fresh(page, lang);
  await page.locator('.v5-home-card').first().click();
  await page
    .getByRole('button', { name: lang === 'fa' ? 'رد کردن راهنما' : 'Skip guide' })
    .click();
  await page.locator('.v5-studio').waitFor();
}

const stageTransform = (page: Page) =>
  page.locator('[data-v7-stage]').evaluate((el) => (el as HTMLElement).style.transform);

test.describe('v7 stage 73 block canvas depth', () => {
  test('zoom buttons/keyboard/wheel clamp 25-400%, fit recovers, pan works, whisper reflects zoom', async ({
    page,
  }) => {
    await openStudio(page);
    await expect(page.locator('[data-v7-stage]')).toHaveAttribute('style', /scale\(1\)/);
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(page.locator('[data-v7-whisper]')).toContainText('110%');
    expect(await stageTransform(page)).toContain('scale(1.1)');
    await page.keyboard.press('Control+=')
    await expect(page.locator('[data-v7-whisper]')).toContainText('121%');
    await page.keyboard.press('-');
    await expect(page.locator('[data-v7-whisper]')).toContainText('110%');
    await page.keyboard.press('0');
    await expect(page.locator('[data-v7-whisper]')).toContainText('100%');
    expect(await stageTransform(page)).toContain('scale(1)');
    // Clamp to 25% by clicking zoom out many times.
    for (let i = 0; i < 18; i += 1) {
      await page.getByRole('button', { name: 'Zoom out' }).click();
    }
    await expect(page.locator('[data-v7-whisper]')).toContainText('25%');
    expect(await stageTransform(page)).toContain('scale(0.25)');
    await page.getByRole('button', { name: 'Fit to 100%' }).click();
    await expect(page.locator('[data-v7-whisper]')).toContainText('100%');

    // Alt+Arrow pans by 28px and fit recovers.
    await page.keyboard.press('Alt+ArrowRight');
    expect(await stageTransform(page)).toContain('translate3d(-28px, 0px, 0px)');
    await page.keyboard.press('0');
    expect(await stageTransform(page)).toContain('translate3d(0px, 0px, 0px)');

    // Ctrl+wheel zoom.
    await page.locator('.v5-board').dispatchEvent('wheel', { deltaY: -120, ctrlKey: true });
    await expect(page.locator('[data-v7-whisper]')).toContainText('110%');
    await page.getByRole('button', { name: 'Fit to 100%' }).click();

    // Pointer drag on empty canvas pans.
    const board = await page.locator('.v5-board').boundingBox();
    await page.mouse.move((board?.x ?? 0) + 24, (board?.y ?? 0) + 260);
    await page.mouse.down();
    await page.mouse.move((board?.x ?? 0) + 84, (board?.y ?? 0) + 300);
    await page.mouse.up();
    expect(await stageTransform(page)).toContain('translate3d(60px, 40px, 0px)');

    expect(await measureTextGeometry(page)).toEqual([]);
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(axe.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''))).toEqual([]);
  });

  test('200-block canvas: minimap appears/navigates/dismisses, DOM culled, throttled frame trace recorded', async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000);
    await openStudio(page);
    await page.evaluate(() => {
      const raw = window.localStorage.getItem('syntaxia.studio.v1.project');
      if (!raw) throw new Error('project missing');
      const project = JSON.parse(raw);
      project.workspace.blocksJson = JSON.stringify(
        Array.from({ length: 200 }, (_, index) => ({
          id: `perf-${index}`,
          kind: 'print',
          value: `"line ${index}"`,
        })),
      );
      window.localStorage.setItem('syntaxia.studio.v1.project', JSON.stringify(project));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('.v5-home-card').nth(2).click();
    await page.locator('.v5-studio').waitFor();
    await expect(page.locator('.v5-block').count()).resolves.toBeLessThanOrEqual(120);
    const minimap = page.locator('[data-v7-minimap]');
    await expect(minimap).toBeVisible();
    const before = await stageTransform(page);
    const mapBox = await page.locator('.v7-minimap__canvas').boundingBox();
    await page.mouse.click((mapBox?.x ?? 0) + 12, (mapBox?.y ?? 0) + 12);
    const after = await stageTransform(page);
    expect(after).not.toBe(before);
    await page.getByRole('button', { name: 'Fit to 100%' }).click();
    await expect(page.locator('[data-v7-minimap]')).toBeVisible();

    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    // A real interaction lets the auto quality tier sample frames on the weak profile.
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await page.waitForTimeout(1200);
    const tier = await page.evaluate(() => document.documentElement.dataset.v7Quality ?? 'full');
    test.info().annotations.push({ type: '200-block-quality-tier', description: tier });
    const metrics = await page.evaluate(async () => {
      const trace = { frames: [] as number[], longTasks: [] as number[] };
      let last = performance.now();
      let running = true;
      const loop = (now: number) => {
        trace.frames.push(now - last);
        last = now;
        if (running) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      let observer: PerformanceObserver | null = null;
      try {
        observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) trace.longTasks.push(entry.duration);
        });
        observer.observe({ type: 'longtask', buffered: false });
      } catch {
        observer = null;
      }
      const stage = document.querySelector('[data-v7-stage]') as HTMLElement;
      for (let i = 0; i < 30; i += 1) {
        stage.style.transform = `translate3d(${i * 4}px, 0px, 0) scale(${1 + (i % 5) * 0.05})`;
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      running = false;
      observer?.disconnect();
      const sorted = [...trace.frames].sort((a, b) => a - b);
      return {
        frames: trace.frames.length,
        p95: sorted.length ? Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10 : 0,
        p50: sorted.length ? Math.round(sorted[Math.floor(sorted.length * 0.5)] * 10) / 10 : 0,
        longTasks: trace.longTasks.length,
        maxLongTask: trace.longTasks.length ? Math.round(Math.max(...trace.longTasks) * 10) / 10 : 0,
      };
    });
    test.info().annotations.push({ type: '200-block-4x-trace', description: JSON.stringify(metrics) });
    console.log('v7 stage73 200-block 4x trace', metrics);
    expect(metrics.p95).toBeLessThan(100);
    expect(metrics.maxLongTask).toBeLessThan(200);

    await minimap.getByRole('button', { name: 'Close map' }).click();
    await expect(page.locator('[data-v7-minimap]')).toHaveCount(0);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  });

  test('500-block project opens fast and stays virtualised; fa tray search works', async ({ page }) => {
    await openStudio(page, 'fa');
    await page.evaluate(() => {
      const raw = window.localStorage.getItem('syntaxia.studio.v1.project');
      if (!raw) throw new Error('project missing');
      const project = JSON.parse(raw);
      project.workspace.blocksJson = JSON.stringify(
        Array.from({ length: 500 }, (_, index) => ({
          id: `big-${index}`,
          kind: 'print',
          value: `"خط ${index}"`,
        })),
      );
      window.localStorage.setItem('syntaxia.studio.v1.project', JSON.stringify(project));
    });
    await page.reload({ waitUntil: 'networkidle' });
    const started = Date.now();
    await page.locator('.v5-home-card').nth(2).click();
    await page.locator('.v5-studio').waitFor();
    const elapsed = Date.now() - started;
    console.log('v7 stage73 500-block open ms', elapsed);
    expect(elapsed).toBeLessThan(8000);
    expect(await page.locator('.v5-block').count()).toBeLessThanOrEqual(120);
    await page.locator('.v5-tray__all').click();
    await page.locator('#v5-allblocks-search').fill('تکرار');
    await expect(page.locator('.v5-allblocks-item').first()).toContainText('تکرار');
    await page.keyboard.press('Escape');
    expect(await measureTextGeometry(page)).toEqual([]);
  });
});
