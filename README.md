# Syntaxia Studio

**Design your own programming language. No compiler knowledge required.**

Syntaxia Studio is a cute, Scratch-like Windows 10/11 desktop app that lets anyone
design a real, fast, flexible programming language with blocks and friendly forms,
test it live, and export a real compiler, native executables, a VS Code extension,
documentation and examples. Languages built here compile through Rust to native
binaries, so they are genuinely fast, not toys.

## Status — Stage 06 · Rust Codegen Native ✅

Stages 00–06 are complete and verified in CI (Ubuntu checks + Windows Tauri 2
build/installer):

- **Native Rust codegen & exe builder**: new `syntaxia-codegen` crate transpiles
  the shared AST into a standalone, readable Rust program (std only, no external
  crates) with a small runtime preserving interpreter semantics (numbers, text,
  lists, maps, structs, enums, null, functions/recursion, loops, operators,
  indexing, `len`, Persian identifiers/strings with safe Rust escaping).
  Generated programs handle dynamic runtime errors with a bilingual message and
  exit 1 instead of panicking. Compile-time codegen diagnostics (E8001–E8009)
  explain unsupported native file/network helpers, nested functions, unknown
  functions/arity, invalid structs/enums and undefined names in EN/FA.
- **Native build pipeline**: `build_native` writes generated Rust into the
  app-data builds folder, invokes `rustc` with fixed safe flags (Debug / Release
  / Size, stripped binaries, `panic=abort`, static CRT on Windows) and returns
  friendly diagnostics + raw compiler output on failure. Exposed via Tauri IPC
  commands `generate_rust` and `build_native` (11 commands total); browser
  preview shows an honest capability notice (no fake build buttons) while the
  Windows app panel offers Generate Rust / Build executable, optimization
  choice, generated source view and executable path.
- **Conformance & golden tests**: interpreter and native exe must produce
  identical output on shared `examples/conformance/cases.json` programs;
  golden generated Rust snapshot, tricky Unicode/escape test, runtime-error
  exit test and Size-build smoke test run in CI (including Windows).
- **Honest benchmarks**: `benchmarks/run.py` compares native vs Python vs Node
  on loops, recursion and strings and publishes wins and losses in
  [`BENCHMARKS.md`](BENCHMARKS.md).

- **Gradual type system**: dynamic / inferred / strict modes; optional type
  annotations on variables and functions (`let x: number`, `name: text`,
  `list<number>`, `map<text>`, `number?`, `number | text`), generic functions
  (`function identity<T>(value: T): T`), structs, enums, unions, and null-safety
  enforcement. Plain-language bilingual type errors include line/column, a
  one-line hint and a concrete example; type checking runs through the 9th Tauri
  IPC command (`check_program`) and a fixture-locked browser mirror. The
  designer has a Custom types editor (add/edit/remove structs, enums, unions)
  with guided one-click repair for cyclic/invalid definitions (E1010–E1012).
- **Typed playground**: before running in Inferred/Strict mode the Playground
  checks types, shows inferred variable types, and blocks running on type
  errors with friendly feedback. `null`, struct literals (`Point { x: 1, y: 2 }`)
  and enum variants (`Status.Ok`) work in parser, interpreter and type checker.
- **Verified strict samples**: `Insert sample program` adds type annotations
  automatically in Strict mode so beginners always get a runnable example.

- **Sandboxed tree-walking interpreter & playground**: run programs safely with
  a step limit and recursion guard; output console; variables inspector; full
  recorded trace with Previous/Next/Latest step controls and a time-travel
  slider that replays output and variable snapshots at any earlier step.
  Supports arithmetic/comparison/logic operators with short-circuiting, strings
  and concatenation, lists/maps with indexing (`xs[0]`, `m["key"]`), `len`,
  user functions with recursion, loops, conditionals, comments, and friendly
  bilingual runtime diagnostics with line/column and suggestions.
- **Capability-based sandbox & permission prompts**: `readFile`, `writeFile`
  and `fetch` built-ins are gated by language features and a `Host` boundary.
  Programs pause on a friendly permission prompt (Allow once / Deny). In the
  Windows app, granted file access is confined to an app-data sandbox folder
  (relative paths only, no `..`/symlink escape, 1 MB limit); network access is
  requested but honestly reported unavailable until the network pack
  (Stage 08/16); browser preview stays fully sandboxed and says so.
- **Language designer & parser**: six starters with kind filter, typing slider,
  syntax blocks, operators, nine features, guided warnings, live sample,
  IR-driven EBNF grammar/parser (Unicode/Persian, indentation/braces, index
  expressions, recovery diagnostics, AST/token views, RTL code display).

- **IR-driven grammar & parser**: a new Rust `syntaxia-compiler` crate generates
  a human-readable EBNF grammar from the Language Definition IR and parses real
  programs with a recursive-descent parser. Supports Unicode/Persian identifiers,
  Persian keywords, Persian digits, indentation or brace blocks, `let`, `print`,
  assignment, `if`/`else`/`else if`, `while`, functions, `return`, lists, maps,
  numbers, strings, booleans, arithmetic/comparison/logic operators with
  standard precedence, and `//`/`#` comments. Feature/operator groups from the
  IR gate the grammar with friendly bilingual errors.
- **Try your syntax panel**: write or insert a sample program in the user's own
  language; live parser feedback shows statement/token counts, a friendly
  issue list with line/column and suggestions, expert AST tree and token chips.
  Includes a persisted right-to-left code display option. Bootstrapped via the
  seventh Tauri IPC command (`parse_program`); browser preview uses a mirror
  parser locked to the same shared fixtures.
- **Full language designer core**: six starters with kind filter (Salam,
  Bolt, Pixel, DataFlow, Core, Webby), keyword/name/tagline editing, typing
  strictness slider, syntax block style, operator groups, nine feature toggles,
  guided warning fixes (W1003–W1007), live sample preview, palette search/pins.
- **White & gold design system**: three-pane shell, animated mascot with four
  moods, first-run golden confetti, dark mode, bundled Inter / Vazirmatn /
  IBM Plex Sans Arabic / JetBrains Mono fonts, Persian numerals toggle, Jalali
  dates, full RTL mirroring, axe WCAG 2 A/AA scans and reduced-motion tests.
- **Crash-safe project storage**: versioned IR (`irVersion: 1`, additive fields
  with safe legacy defaults), atomic writes + autosave journal + backup +
  corrupt-file preservation, recovery banner, undo/redo (100 steps) across
  language, designer, code and RTL workspace state.

| Editor — English (Stage 06 native Rust) | Editor — Persian RTL |
| --- | --- |
| ![English editor](docs/screenshots/stage-06-editor-en.png) | ![Persian editor](docs/screenshots/stage-06-editor-fa.png) |
| **Welcome** | **Dark mode** |
| ![Welcome](docs/screenshots/stage-06-welcome-en.png) | ![Dark editor](docs/screenshots/stage-06-editor-dark-en.png) |

Older stage screenshots (`stage-00-*` … `stage-03-*`) remain in
`docs/screenshots/`. Design rules: [`docs/design-system.md`](docs/design-system.md).
Capability differences: [`docs/capability-matrix.md`](docs/capability-matrix.md).

## Quick start

Requirements: Node 22+, Rust stable (1.77+). Windows 10/11 is the product target;
Linux/macOS are supported for development and tests only.

```bash
npm ci
npm run dev                               # Vite dev server :1420
npm run tauri dev                         # Windows desktop app (WebView2)
npm test                                  # Vitest unit/component tests (213)
npm run test:e2e                          # Playwright UI/RTL/a11y (20 flows)
npm run lint && npm run typecheck
cargo test -p syntaxia-ir -p syntaxia-compiler -p syntaxia-interpreter -p syntaxia-types -p syntaxia-codegen
cargo run -p syntaxia-ir --example validate_templates
cargo run -p syntaxia-compiler --example parse_demo
cargo run -p syntaxia-interpreter --example run_demo
npm run tauri build                       # Windows exe + NSIS installer
```

See [`docs/development.md`](docs/development.md) for architecture, persistence
design, parser semantics and CI details.

## Repository layout

```text
crates/syntaxia-ir/       Versioned IR, validation, fixes, templates, storage
crates/syntaxia-compiler/ IR-driven lexer, parser, AST, grammar generator
crates/syntaxia-interpreter/ Sandboxed interpreter, trace, host permissions
crates/syntaxia-types/    Gradual type checker (dynamic/inferred/strict)
crates/syntaxia-codegen/  Rust transpiler, native builder, runtime template
src/                      React + TypeScript UI (designer, parser, playground, i18n)
src-tauri/                Tauri 2 Windows shell + 11 IPC commands
examples/templates/       Six starter Language Definition IR JSON files
examples/fixtures/        Shared validation/parser/interpreter/type fixtures
examples/projects/        Runnable example project
examples/conformance/     Shared interpreter ↔ native conformance programs
examples/golden/          Golden generated Rust snapshot
benchmarks/               Honest benchmark harness + implementations
e2e/                      Playwright flows, axe scans and screenshots
docs/                     Vision, stages, design system, capability matrix
.github/workflows/        CI: Ubuntu checks + Windows Tauri build
```

License: MIT OR Apache-2.0.
