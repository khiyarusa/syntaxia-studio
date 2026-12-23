# Grammar And Parser

Generated lexer and recursive-descent/Pratt parser from the IR. Full Unicode identifiers, Persian keywords, RTL code display option. Error recovery with friendly Persian/English diagnostics and fix suggestions.

## Rules
- Keep it simple for beginners and powerful for experts; never trade one for the other.
- Test everything; update docs and examples in the same stage.
- Persian and English are both first-class.

## Deep requirements
- Beginner path and expert path on the same screen; expert details behind
  friendly expanders, never hidden functionality.
- Every action autosaves; undo/redo everywhere; crash recovery restores the
  exact canvas, selection and playground state.
- All user-facing text in English and Persian, RTL-verified, with correct fonts.
- Errors are friendly, specific and actionable: what happened, why, one-click fix.
- Performance budgets are enforced in CI; regressions block the stage.
- Telemetry is opt-in only, anonymous, and documented in plain language.
- Examples are runnable and tested; documentation is generated from the same
  source of truth as the product behavior.

## Edge cases to handle explicitly
- Invalid or conflicting user choices (duplicate keywords, impossible types,
  cyclic definitions) with guided repair, never a dead end.
- Huge projects: thousands of blocks, deep nesting, long files; virtualization
  and incremental work keep the UI at 60fps.
- Offline use, interrupted builds, failed updates, corrupted project files:
  recover gracefully, explain in plain language, lose nothing.
- Unicode and Persian identifiers, mixed RTL/LTR code, emoji in strings,
  right-to-left comments.
- Security: untrusted languages/packages run sandboxed with permission prompts.

## Acceptance evidence
- Automated tests plus a recorded manual walkthrough on Windows 10 and 11.
- Screenshots of key screens in English and Persian attached to PROGRESS.md.
- Benchmark numbers where performance is claimed; no unverified claims.

## v4 Stage 43 — Grammar depth & migration

- **Grammar options in the IR (`language.grammar`):** `comments` (line comment
  marks, default `#` and `//`), `mixedKeywords` (accept EN + FA keyword
  spellings together), `hexNumbers` (`0xFF`), `binaryNumbers` (`0b1010`),
  `numericUnderscores` (`1_000`), `singleQuotes` (`'text'`) and
  `associativity` (`left` default, `right` groups repeated operators from the
  right). All default safely for older projects and are visible as plain
  toggles in the editor's advanced **Extra syntax choices** panel.
- **Both engines:** TypeScript (`src/parser.ts`) and Rust
  (`crates/syntaxia-compiler`) lexers/parsers support the same formats; 4 new
  shared parser fixtures (now 24) lock hex/binary/underscore/single-quote
  literals, custom `--` comments, mixed keyword languages and right-associative
  subtraction across both.
- **Right associativity** is implemented without deeper recursion in Rust
  (`combine_binary`) so deep-input stack safety is unchanged.
- **Grammar export:** generated EBNF records configured comment marks, literal
  formats, mixed keywords and associativity.
- **Migration:** IR version is now **2**. Real v3 format-1 language files
  (`examples/fixtures/v3-project-ir1.json`) open unchanged with safe grammar
  defaults; `migrationSummary(1)` / Rust `migration_summary(1)` explain the
  change in plain English and Persian. The 11 bundled templates/gallery/example
  project are updated to IR 2, and legacy projects normalize identically in
  Rust and TypeScript.
- **Keywords & examples:** renaming a keyword automatically updates live
  samples and generated cookbook examples (tested).
- **Stdlib audit:** all 55 ready helpers have plain EN/FA summaries and runnable
  examples; the test suite asserts every entry is bilingual and runnable.
  Packs with planned status stay clearly marked.
- **Bounds:** nesting guard stays 201 expression levels / 64 blocks, covered by
  deep-input panic-free tests.
