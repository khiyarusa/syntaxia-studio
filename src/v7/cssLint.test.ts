import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain JS lint module shared with CI
import { checkCssSource } from '../../scripts/v7_css_lint.mjs';

describe('v7 CSS lint bites', () => {
  it('accepts safe wrapping CSS', () => {
    expect(
      checkCssSource('src/v7/ok.css', `.a { overflow-wrap: break-word; transition: transform 140ms; }`),
    ).toEqual([]);
  });

  it('rejects vertical-column causes and layout transitions', () => {
    const failures = checkCssSource(
      'src/v7/bad.css',
      `.bad { word-break: break-all; }\n.bad2 { overflow-wrap: anywhere; }\n.bad3 { writing-mode: vertical-rl; }\n.bad4 { transition: width 200ms; }\n.bad5 { left: 4px; }`,
    );
    expect(failures.join('\n')).toMatch(/word-break: break-all/);
    expect(failures.join('\n')).toMatch(/overflow-wrap: anywhere/);
    expect(failures.join('\n')).toMatch(/writing-mode: vertical/);
    expect(failures.join('\n')).toMatch(/transition "width"/);
    expect(failures.join('\n')).toMatch(/physical left\/right/);
  });

  it('rejects keyframes that animate layout properties', () => {
    const failures = checkCssSource(
      'src/v7/kf.css',
      `@keyframes grow {\n  from { width: 0; }\n  to { width: 100px; }\n}`,
    );
    expect(failures.length).toBeGreaterThan(0);
  });
});
