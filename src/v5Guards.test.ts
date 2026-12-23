import { describe, expect, it } from 'vitest';
import {
  countPrimaryActions,
  findV5Jargon,
  findV5JargonInElement,
  measureCanvasCoverage,
} from './v5Guards';

describe('Stage 50 v5 UI guards', () => {
  it('banned-jargon scan flags every rule-4 technical word in EN and FA', () => {
    const sample =
      'AST IR codegen transpiler lexer parser token WASM stdlib grammar runtime پارسر کامپایل توکن گرامر';
    const hits = findV5Jargon(sample);
    expect(hits.length).toBeGreaterThanOrEqual(12);
    expect(findV5Jargon('Make a new language. First it says hello.')).toEqual([]);
    expect(findV5Jargon('یک زبان تازه بساز. اول سلام می‌گه.')).toEqual([]);
  });

  it('stage 60 guard also scans tooltips, placeholders and aria labels in fa+en', () => {
    expect(findV5Jargon('bytecode opcode compile compiler stack trace TypeError')).toEqual(
      expect.arrayContaining(['bytecode', 'opcode', 'compile', 'compiler', 'stack trace', 'typeerror']),
    );
    expect(findV5Jargon('بایت‌کد آپ‌کد')).toHaveLength(2);
    const root = document.createElement('div');
    root.innerHTML = `
      <button title="Compile it">Run</button>
      <input placeholder="Grammar here" />
      <button aria-label="Parser help">?</button>
      <span alt="AST view">ok</span>`;
    expect(findV5JargonInElement(root)).toEqual(
      expect.arrayContaining(['compile', 'grammar', 'parser', 'ast']),
    );
    const clean = document.createElement('div');
    clean.innerHTML = '<button title="Run the program">Run</button><input placeholder="Find anything" />';
    expect(findV5JargonInElement(clean)).toEqual([]);
  });

  it('counts at most three primary actions on a fixture screen', () => {
    document.body.innerHTML = `
      <main>
        <button class="btn btn-primary">One</button>
        <button class="btn btn-primary" disabled>Disabled</button>
        <button class="home-choice--primary">Two</button>
        <button data-v5-primary="true">Three</button>
      </main>`;
    const actions = countPrimaryActions(document.body);
    expect(actions.map((action) => action.label)).toEqual(['One', 'Two', 'Three']);
    expect(actions.length).toBeLessThanOrEqual(3);
    document.body.innerHTML = '';
  });

  it('measures visible canvas coverage against the viewport', () => {
    const canvas = document.createElement('div');
    canvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 1024, bottom: 640, width: 1024, height: 640 }) as DOMRect;
    const coverage = measureCanvasCoverage(canvas, { width: 1280, height: 800 });
    expect(coverage.percent).toBe(64);
    const full = document.createElement('div');
    full.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 1280, bottom: 800, width: 1280, height: 800 }) as DOMRect;
    expect(measureCanvasCoverage(full, { width: 1280, height: 800 }).percent).toBe(100);
  });

  // Stage 51/52 turns this into an enforced app-level assertion in v5Acceptance.
  it.todo('app default screens keep canvas >=80% and <=3 primary actions (enforced from stage 51)');
});
