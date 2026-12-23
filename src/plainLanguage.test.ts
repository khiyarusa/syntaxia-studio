import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dictionaries } from './i18n/translations';
import { ERROR_HELP } from './errorCatalog';
import { findJargon } from './plainLanguage';

const stripPlaceholders = (text: string) => text.replace(/\{\w+\}/g, ' ');

function jsxTextNodes(dir: string, results: string[]) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) jsxTextNodes(full, results);
    else if (/\.tsx$/.test(entry)) {
      const source = readFileSync(full, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      for (const match of source.matchAll(/>([^<>{}\n]{3,})</g)) {
        const text = match[1]!.trim();
        if (/[A-Za-z\u0600-\u06FF]/.test(text)) results.push(`${entry}: ${text}`);
      }
      for (const match of source.matchAll(/(?:aria-label|title|placeholder)="([^"]+)"/g)) {
        results.push(`${entry}: ${match[1]}`);
      }
    }
  }
}

describe('Stage 34 plain language banned-words guard', () => {
  it('has no banned jargon in English or Persian UI dictionaries', () => {
    const failures: string[] = [];
    for (const lang of ['en', 'fa'] as const) {
      for (const [key, value] of Object.entries(dictionaries[lang])) {
        for (const hit of findJargon(stripPlaceholders(value))) {
          failures.push(`${lang}.${key}: “${hit.word}” → ${hit.plain} (${hit.text})`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('has no banned jargon in human error catalog text', () => {
    const failures: string[] = [];
    for (const [code, entry] of Object.entries(ERROR_HELP)) {
      for (const lang of ['en', 'fa'] as const) {
        for (const field of ['title', 'why', 'fix', 'five'] as const) {
          for (const hit of findJargon(stripPlaceholders(entry[field][lang]))) {
            failures.push(`${code}.${field}.${lang}: “${hit.word}”`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('has no banned jargon in hardcoded visible component text/attributes', () => {
    const nodes: string[] = [];
    jsxTextNodes(resolve(process.cwd(), 'src/components'), nodes);
    jsxTextNodes(resolve(process.cwd(), 'src'), nodes);
    const failures = nodes.flatMap((node) =>
      findJargon(node).map((hit) => `${node}: “${hit.word}”`),
    );
    expect(failures).toEqual([]);
  });

  it('exports explain themselves in English and Persian', () => {
    for (const key of ['nativeExecutableHint', 'webWidgetHint', 'vscodeInstallHint'] as const) {
      expect(dictionaries.en[key]).toMatch(/this file/i);
      expect(dictionaries.fa[key]).toMatch(/این فایل/);
      expect(findJargon(dictionaries.en[key])).toEqual([]);
      expect(findJargon(dictionaries.fa[key])).toEqual([]);
    }
  });
});
