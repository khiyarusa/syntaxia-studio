#!/usr/bin/env node
// Stage 50 truth audit: capture v4 default states and real DOM measurements.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE = process.env.V5_URL || 'http://127.0.0.1:4176';
const OUT = resolve('docs/screenshots/v5-before');
mkdirSync(OUT, { recursive: true });
const BANNED = /\b(AST|IR|codegen|transpiler|lexer|parser|token|tokens|WASM|stdlib|grammar|runtime)\b|پارسر|کامپایل|درخت نحو|توکن|زمان اجرا|گرامر/i;

const browser = await chromium.launch();
const rows = [];
for (const lang of ['en', 'fa']) {
  for (const theme of ['light', 'dark']) {
    for (const [w, h] of [[1280, 800], [1024, 640]]) {
      const context = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, locale: lang === 'fa' ? 'fa-IR' : 'en-US' });
      const page = await context.newPage();
      await page.addInitScript(({ lang, theme }) => {
        localStorage.clear();
        localStorage.setItem('syntaxia.studio.v4.census', '1');
        localStorage.setItem('syntaxia.studio.lang', lang);
        localStorage.setItem('syntaxia.studio.theme', theme);
        localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
        localStorage.setItem('syntaxia.studio.v2.welcome', 'true');
      }, { lang, theme });
      await page.goto(BASE, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const states = [];
      const capture = async (state) => {
        const slug = `${lang}-${theme}-${w}x${h}-${state}`;
        await page.screenshot({ path: resolve(OUT, `${slug}.png`), animations: 'disabled' });
        const m = await page.evaluate((BANNED_SRC) => {
          const vis = (el) => {
            const r = el.getBoundingClientRect();
            const s = getComputedStyle(el);
            return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0;
          };
          const buttons = Array.from(document.querySelectorAll('button, [role="button"]')).filter(vis);
          const primary = buttons.filter((b) => b.classList.contains('btn-primary') || b.classList.contains('home-choice--primary'));
          const panels = Array.from(document.querySelectorAll('.card, .floating-panel, .modal, [role="dialog"], .editor-side, .palette-sidebar')).filter(vis).length;
          const text = document.body.innerText;
          const banned = [...new Set((text.match(new RegExp(BANNED_SRC, 'gi')) || []).map((x) => x.toLowerCase()))];
          const main = document.querySelector('main')?.getBoundingClientRect();
          const canvas = document.querySelector('.editor-canvas, .home, .create-screen, .guided-wizard');
          const cr = canvas?.getBoundingClientRect();
          const vw = window.innerWidth, vh = window.innerHeight;
          const area = (r) => r ? Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) : 0;
          return {
            primaryActions: primary.map((b) => (b.textContent || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60)),
            visibleButtons: buttons.length,
            visiblePanels: panels,
            jargonHits: banned,
            canvasName: canvas?.className ?? 'none',
            canvasViewportPct: Math.round((area(cr) / (vw * vh)) * 1000) / 10,
            mainViewportPct: Math.round((area(main) / (vw * vh)) * 1000) / 10,
            horizontalOverflow: Math.round(document.documentElement.scrollWidth - vw),
            bodyScrollHeight: document.body.scrollHeight,
          };
        }, BANNED.source);
        states.push({ state, screenshot: `docs/screenshots/v5-before/${slug}.png`, ...m });
      };

      await page.waitForSelector('main');
      await capture('home');

      // Open create screen
      const newBtn = page.locator('.home-choice').first();
      await newBtn.click();
      await page.waitForTimeout(200);
      await capture('create');

      // Guided wizard
      const guided = page.getByRole('button', { name: /Make one with me|با هم بسازیم/ });
      await guided.click();
      await page.waitForTimeout(200);
      await capture('guided');

      // Editor (start from first template via create screen after cancel guide)
      await page.getByRole('button', { name: /Close|بستن/ }).first().click().catch(() => {});
      await page.waitForTimeout(100);
      const template = page.locator('.template-card').first();
      if (await template.count()) {
        await template.click();
        const start = page.getByRole('button', { name: /Start with|شروع با/ }).first();
        if (await start.count()) await start.click();
      }
      await page.waitForTimeout(400);
      await capture('editor');
      rows.push({ lang, theme, size: `${w}x${h}`, states });
      await context.close();
    }
  }
}

await browser.close();
const report = { generatedAt: new Date().toISOString(), base: BASE, rows };
writeFileSync(resolve('docs/102-clutter-census.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
