#!/usr/bin/env node
// Stage 77 blocking copy lint (plan §9.2): no AI-marketing voice in app
// catalogues, READMEs, release notes, error catalogue or generated-docs
// templates. Uses the same rules as the stage 70 inventory so numbers compare.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { findAllHits, isAllowlisted } from './v7_copy_patterns.mjs';

const root = resolve(import.meta.dirname, '..');

export const COPY_LINT_SOURCES = [
  'src/v5/v5Text.ts',
  'src/i18n/translations.ts',
  'src/errorCatalog.ts',
  'src/errorCorpus.ts',
  'README.md',
  'README.fa.md',
  'docs/error-catalog.md',
  'docs/releases',
  'crates/syntaxia-docs/src',
  'src/docs.ts',
  'src-tauri/tauri.conf.json',
];

export function lintCopyText(file, text) {
  const hits = [];
  if (isAllowlisted(file)) return hits;
  // Don't scan test files or comments in TS? Catalogues are literals; a
  // banned word in a code comment is still a smell, so scan the file text.
  for (const hit of findAllHits(text)) hits.push({ file, ...hit });
  return hits;
}

function walk(entry, acc = []) {
  const full = resolve(root, entry);
  if (!existsSync(full)) return acc;
  const stat = statSync(full);
  if (stat.isDirectory()) {
    for (const child of readdirSync(full)) walk(join(entry, child), acc);
  } else if (/\.(md|ts|tsx|rs|json)$/.test(entry) && !/\.test\./.test(entry)) {
    acc.push(entry);
  }
  return acc;
}

export function lintRepo() {
  const files = [...new Set(COPY_LINT_SOURCES.flatMap((entry) => walk(entry)))];
  const hits = [];
  for (const file of files) {
    const full = resolve(root, file);
    hits.push(...lintCopyText(file, readFileSync(full, 'utf8')));
  }
  return { files, hits };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { files, hits } = lintRepo();
  if (hits.length) {
    for (const hit of hits) console.error(`${hit.file}: banned copy "${hit.term}" (${hit.kind})`);
    console.error(`\nv7 copy lint: ${hits.length} hit(s) in ${files.length} files.`);
    process.exit(1);
  }
  console.log(`v7 copy lint passed (${files.length} files, zero banned AI-voice patterns).`);
}
