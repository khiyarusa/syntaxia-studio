import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain JS lint module shared with CI
import { lintCopyText, lintRepo } from '../../scripts/v7_copy_lint.mjs';
import { TIP_CATALOGUE } from './tips';

describe('v7 copy lint bites', () => {
  it('rejects an AI-marketing fixture in English and Persian', () => {
    const hits = lintCopyText(
      'src/v5/fake.ts',
      "Unlock the ultimate seamless experience!! انقلابی و بی‌نظیر و می‌باشد 🚀",
    );
    const terms = hits.map((h: { term: string }) => h.term).join(' | ');
    expect(terms).toMatch(/unlock/);
    expect(terms).toMatch(/ultimate/);
    expect(terms).toMatch(/seamless/);
    expect(terms).toMatch(/stacked !/);
    expect(terms).toMatch(/انقلابی/);
    expect(terms).toMatch(/بی‌نظیر/);
    expect(terms).toMatch(/می‌باشد/);
    expect(terms).toMatch(/emoji/);
  });

  it('allows plain human sentences', () => {
    expect(
      lintCopyText(
        'src/v5/ok.ts',
        "Make your own programming language. Saved. Press Run to see what it says.",
      ),
    ).toEqual([]);
  });

  it('repository copy is clean and every tip passes the lint', () => {
    const { hits } = lintRepo();
    expect(hits).toEqual([]);
    for (const tip of TIP_CATALOGUE) {
      expect(lintCopyText('src/v7/tips.ts', `${tip.en} ${tip.fa}`)).toEqual([]);
      expect(tip.en.length, `${tip.id} English tip`).toBeLessThanOrEqual(90);
      expect(tip.fa.length, `${tip.id} Persian tip`).toBeLessThanOrEqual(90);
    }
  });
});
