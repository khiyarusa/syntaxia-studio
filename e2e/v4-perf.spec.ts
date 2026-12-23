import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const budgets = JSON.parse(
  readFileSync(resolve(process.cwd(), 'docs/perf-budgets.json'), 'utf8'),
) as {
  coldStartMs: number;
  homeIdleHeapMb: number;
  loaded500HeapMb: number;
  canvas500RenderMs: number;
  canvasFpsFloor: number;
  playgroundRunMs: number;
};

const baseProject = JSON.parse(
  readFileSync(resolve(process.cwd(), 'examples/projects/hello-salam.syntaxia.json'), 'utf8'),
);
const blocks500 = Array.from({ length: 500 }, (_, index) => ({
  id: `p-${index}`,
  kind: 'print',
  value: `"line ${index}"`,
}));

async function heapMb(page: import('@playwright/test').Page): Promise<number> {
  const client = await page.context().newCDPSession(page);
  await client.send('Performance.enable');
  const metrics = (await client.send('Performance.getMetrics')).metrics as Array<{
    name: string;
    value: number;
  }>;
  const used = metrics.find((metric) => metric.name === 'JSHeapUsedSize')?.value ?? 0;
  return used / 1048576;
}

test.describe('Stage 47 performance budgets', () => {
  test('meets cold-start, heap, canvas and playground budgets', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
    });
    await page.waitForTimeout(300);
    const started = Date.now();
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Make your own language.' }),
    ).toBeVisible();
    const coldMs = Date.now() - started;
    expect(coldMs).toBeLessThanOrEqual(budgets.coldStartMs);
    const idleHeap = await heapMb(page);
    expect(idleHeap).toBeLessThanOrEqual(budgets.homeIdleHeapMb);

    const project = structuredClone(baseProject);
    project.workspace.blocksJson = JSON.stringify(blocks500);
    await page.evaluate((saved) => {
      localStorage.setItem('syntaxia.studio.v2.advanced', 'true');
      localStorage.setItem('syntaxia.studio.v2.welcome', 'true');
      localStorage.setItem('syntaxia.studio.v1.project', JSON.stringify(saved));
    }, project);
    await page.reload();
    await page.getByRole('heading', { level: 1, name: /Make your own programming language/i }).waitFor();
    const renderStart = Date.now();
    await page.getByRole('button', { name: /Continue my language/i }).click();
    await page.locator('.block-card').first().waitFor();
    const renderMs = Date.now() - renderStart;
    expect(renderMs).toBeLessThanOrEqual(budgets.canvas500RenderMs);
    expect(await page.locator('.block-card').count()).toBeLessThanOrEqual(80);
    const loadedHeap = await heapMb(page);
    expect(loadedHeap).toBeLessThanOrEqual(budgets.loaded500HeapMb);
    await page.waitForTimeout(400);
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
    console.log(`Stage 47 perf: cold=${coldMs}ms heapIdle=${idleHeap.toFixed(1)}MB render500=${renderMs}ms heap500=${loadedHeap.toFixed(1)}MB fps=${fps}`);
    expect(fps).toBeGreaterThanOrEqual(budgets.canvasFpsFloor);

    // Playground latency is measured on a normal small project.
    const smallProject = structuredClone(baseProject);
    await page.evaluate((saved) => {
      localStorage.setItem('syntaxia.studio.v1.project', JSON.stringify(saved));
    }, smallProject);
    await page.reload();
    await page.getByRole('heading', { level: 1, name: /Make your own programming language/i }).waitFor();
    await page.getByRole('button', { name: /Continue my language/i }).click();
    await page.locator('#try-it').scrollIntoViewIfNeeded();
    const runStart = Date.now();
    await page.getByRole('button', { name: /Run program/i }).click();
    await page.locator('.playground-output').waitFor();
    await page.waitForTimeout(50);
    const runMs = Date.now() - runStart;
    expect(runMs).toBeLessThanOrEqual(budgets.playgroundRunMs);
    test.info().annotations.push({
      type: 'v4-perf',
      description: `cold=${coldMs}ms render500=${renderMs}ms fps=${fps} heapIdle=${idleHeap.toFixed(1)}MB heap500=${loadedHeap.toFixed(1)}MB run=${runMs}ms`,
    });
  });
});
