import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEMPLATES, cloneTemplate } from './templates';
import { parseProgramLocal } from './parser';
import { runProgramLocal } from './interpreter';
import { parseProjectJson, serializeProject, migrationSummary } from './projectFile';
import { buildSampleSource } from './components/SamplePreview';
import { buildCookbookExamples } from './docs';
import { STDLIB_DOCS } from './stdlibDocs';
import { PACKS } from './packs';
import type { GrammarOptions, LanguageDefinition } from './bridge/types';

const core = TEMPLATES.find((item) => item.id === 'core')!;
const salam = TEMPLATES.find((item) => item.id === 'salam')!;

function dynamic(language: LanguageDefinition, grammar?: Partial<GrammarOptions>): LanguageDefinition {
  const next = cloneTemplate(language);
  next.typing = 'dynamic';
  if (grammar) next.grammar = { ...(next.grammar ?? {}), ...grammar } as GrammarOptions;
  return next;
}

describe('Stage 43 language depth', () => {
  it('parses hex, binary, underscores and single quotes in both parser surfaces', () => {
    const source =
      "let total = 0xFF + 0b1010 + 1_000\nlet msg = 'hi'\nprint(total)\nprint(msg)\n";
    const parsed = parseProgramLocal(dynamic(core), source);
    expect(parsed.ok, JSON.stringify(parsed.diagnostics)).toBe(true);
    const run = runProgramLocal(dynamic(core), source);
    expect(run.ok, JSON.stringify(run.diagnostics)).toBe(true);
    expect(run.output).toEqual(['1265', 'hi']);
    // Turning the formats off makes the same source fail cleanly (no crash).
    const strict = dynamic(core, { hexNumbers: false, binaryNumbers: false, singleQuotes: false });
    expect(parseProgramLocal(strict, 'print(0xFF)\n').ok).toBe(false);
    expect(parseProgramLocal(strict, "print('hi')\n").ok).toBe(false);
  });

  it('supports custom comment marks and mixed English/Persian keywords', () => {
    const custom = dynamic(core, { comments: ['--'] });
    expect(runProgramLocal(custom, '-- note\nprint(1_000)\n').output).toEqual(['1000']);
    expect(parseProgramLocal(custom, '# not a comment\n').ok).toBe(false);

    const mixed = dynamic(salam, { mixedKeywords: true });
    const source = 'بگذار x = "سلام"\nprint(x)\n';
    expect(runProgramLocal(mixed, source).output).toEqual(['سلام']);
    expect(parseProgramLocal(dynamic(salam, { mixedKeywords: false }), source).ok).toBe(false);
  });

  it('groups repeated operators from the right when configured', () => {
    const source = 'print(10 - 3 - 2)\n';
    expect(runProgramLocal(dynamic(core), source).output).toEqual(['5']);
    const right = dynamic(core, { associativity: 'right' });
    expect(runProgramLocal(right, source).output).toEqual(['9']);
  });

  it('renames keywords in samples and cookbook examples automatically', () => {
    const renamed = cloneTemplate(salam);
    renamed.keywordLanguage = 'fa';
    renamed.keywords = {
      ...renamed.keywords,
      print: { en: 'print', fa: 'بگو' },
    };
    const sample = buildSampleSource(renamed, 'fa');
    expect(sample).toContain('بگو(');
    expect(sample).not.toContain('چاپ(');
    const examples = buildCookbookExamples(renamed);
    expect(examples.length).toBeGreaterThan(0);
    expect(examples.some((entry) => entry.source.includes('بگو('))).toBe(true);
  });

  it('opens real v3 format-1 projects unchanged with a plain-language migration summary', () => {
    const raw = readFileSync(
      resolve(process.cwd(), 'examples/fixtures/v3-project-ir1.json'),
      'utf8',
    );
    const parsed = parseProjectJson(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.project.language.irVersion).toBe(2);
    expect(parsed.project.language.name).toBe('Salam');
    expect(parsed.project.language.grammar).toMatchObject({
      comments: ['#', '//'],
      mixedKeywords: false,
      hexNumbers: true,
      associativity: 'left',
    });
    const round = parseProjectJson(serializeProject(parsed.project));
    expect(round.ok).toBe(true);
    const summary = migrationSummary(1);
    expect(summary.en).toContain('format 1');
    expect(summary.en).toMatch(/unchanged/i);
    expect(summary.fa).toContain('قالب');
    expect(summary.fa).toMatch(/[\u0600-\u06FF]/);
  });

  it('keeps every stdlib helper documented in Persian and English with a runnable example', () => {
    const entries = Object.entries(STDLIB_DOCS);
    expect(entries.length).toBeGreaterThanOrEqual(55);
    for (const [name, doc] of entries) {
      expect(doc.summary.en.length, name).toBeGreaterThan(8);
      expect(doc.summary.fa, name).toMatch(/[\u0600-\u06FF]/);
      expect(doc.example.trim().length, name).toBeGreaterThan(2);
    }
    // Every ready pack is represented in the registry with a stable status.
    expect(PACKS.filter((pack) => pack.status === 'stable').length).toBeGreaterThanOrEqual(10);
  });
});
