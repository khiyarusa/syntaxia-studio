# Development Guide

## Prerequisites

- **Node.js 22+** and npm (lockfile: `package-lock.json`)
- **Rust stable 1.77+** with `rustfmt` and `clippy`
- Windows 10/11 with WebView2 for the desktop product target
- Linux/macOS are supported for tests and CI only; Linux desktop builds need the
  usual Tauri system libraries (`webkit2gtk-4.1`, `libsoup-3.0`, etc.)

Heavy native builds run on GitHub Actions Windows runners. The small dev server
only needs to run fast checks.

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Install locked frontend dependencies |
| `npm run dev` | Vite dev server on port 1420 |
| `npm run tauri dev` | Desktop app using the Vite dev server |
| `npm run build` | Type-check and build the production frontend into `dist/` |
| `npm run lint` | ESLint (TypeScript + React hooks) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit/component tests |
| `npm run test:e2e` | Playwright flows, axe scans, screenshots (build first) |
| `cargo fmt --all -- --check` | Rust formatting gate |
| `cargo clippy -p syntaxia-ir --all-targets -- -D warnings` | Rust core lints |
| `cargo test -p syntaxia-ir` | Rust core unit, integration and property tests |
| `cargo test --workspace` | Full workspace tests (Windows CI) |
| `cargo run -p syntaxia-ir --example validate_templates` | Runnable template validator |
| `npm run tauri build` | Windows exe + NSIS bundle (or platform bundle) |

### Running E2E tests

```bash
npm run build
npx playwright install chromium
npx playwright test
```

The Playwright suite (12 flows) writes fresh Stage 03 screenshots to
`docs/screenshots/` and HTML reports to `playwright-report/` (ignored by git).
CI uploads both as artifacts. The tests use `prefers-reduced-motion` emulation
to verify animations stop, and axe-core tags `wcag2a`, `wcag2aa`, `wcag21a`,
`wcag21aa` on English, Persian and dark-mode screens. Vitest runs 127 tests
across validation parity, parser fixture parity, reducer/history, browser
storage/project normalization, i18n/formatting, tokens/contrast, theme helpers
and App flows. Rust runs `syntaxia-ir` tests plus `syntaxia-compiler` parser
fixtures, AST/precedence tests and proptest panic-freedom tests.

### Parser semantics (Stage 03)

The grammar is derived from `LanguageDefinition`: primary `keywordLanguage`
spellings form keywords, `syntaxStyle` chooses indentation (INDENT/DEDENT
blocks) or braces, `operators` flags enable arithmetic/comparison/logic/
assignment operators (`and`, `or`, `not` for logic), and `features` gate
functions, lists and maps with friendly `E5006` errors. `let` declarations and
`print` statements always work; comments use `//` or `#`. Parser diagnostics use
`E5001`–`E5012` with 1-based line/column and bilingual messages plus hints.
Both Rust and TypeScript parsers run `examples/fixtures/parser-cases.json`
(18 cases) for acceptance, statement kinds, diagnostic codes and positions;
Stage 07 will unify them through WASM.

## Architecture (Stage 01)

```text
examples/templates/*.json  ──single source of truth──┐
                                                     │ include_str! + import
crates/syntaxia-ir         Rust core                 ▼
  ├─ ir.rs                 IR types, versions, validation, fixes
  ├─ diagnostics.rs        bilingual diagnostics, one-click fixes
  ├─ templates.rs          embedded templates
  └─ storage.rs            atomic writes, journal, backup, recovery
crates/syntaxia-compiler/  Rust front-end
  ├─ grammar.rs            EBNF grammar generated from IR
  ├─ lexer.rs              Unicode/Persian lexer, indentation/braces, comments
  ├─ parser.rs             recursive-descent parser, recovery, gating
  └─ ast.rs                serializable AST, tokens, parse diagnostics
src-tauri/                 Tauri 2 shell + 7 IPC commands (app_info,
                           list_templates, create_project, load_project,
                           save_project, validate_project, parse_program)
src/                       React + TypeScript UI
  ├─ bridge/               ProjectBridge: Tauri IPC or browser preview adapter
  ├─ validation.ts         instant UI mirror locked to Rust by shared fixtures
  ├─ state/                reducer with 100-step undo/redo + serialized autosave
  ├─ i18n/                 EN/FA dictionaries, RTL, Persian digits, Jalali,
  │                         theme + numerals preferences provider
  ├─ keywordCategories.ts  jewel-colored word categories + favorites storage
  ├─ design/               tokens + WCAG contrast helpers + theme helpers
  ├─ components/           mascot, palette, live sample, designer panel
  │                         (typing slider, syntax blocks, operators, features),
  │                         checks, dialogs, confetti, template picker, expert IR
  └─ state/                reducer with 100-step undo/redo + serialized autosave
```

`docs/design-system.md` documents tokens, typography, layout, components,
preferences, shortcuts, accessibility rules and how to extend them. Preference
storage keys: `syntaxia.studio.theme`, `syntaxia.studio.numerals`,
`syntaxia.studio.palette.favorites`, `syntaxia.studio.celebrated`. Project
workspace stores `playgroundCode` and `rtlCode`; both are undoable and
journaled like the language IR.

### Data shapes

3. **Language Definition IR (`irVersion: 1`)**: `id`, semantic `version`,
   `name`, bilingual `description`, `templateKind` (education/scripting/game/
   data/systems/web), `keywordLanguage`, nine keyword slots each with EN/FA
   spellings, `syntaxStyle` (indentation/braces), `operators` (arithmetic,
   comparison, logical, assignment), `typing` mode, and nine `features`.
   Designer fields are additive with safe defaults so Stage 00/01 projects load
   unchanged.
- `ProjectFile` (`formatVersion: 1`): `revision`, `language`, and `workspace`
  (`selectedBlockId`, `playgroundCode`, `playgroundOutput`) so crash recovery
  can restore exact screen state in later stages.
- All user-facing core errors are `UserError { code, messageEn, messageFa }`.
  Diagnostics carry a dotted IR path, bilingual message and optional
  structured `FixSuggestion`.

### Crash-safe storage protocol

`ProjectStore` (Rust) and the browser adapter implement the same protocol:

1. Before replacing `project.json`, keep a valid previous copy as
   `project.backup.json`, or preserve damaged bytes as `project.corrupt.json`
   (likewise `journal.corrupt.json`). Damaged files are never deleted.
2. Atomically write `autosave.journal.json` (temp file in the same directory,
   `write_all`, `sync_all`, rename; Windows rename retries briefly for
   antivirus/indexer locks).
3. Atomically replace `project.json`.
4. Remove the journal; if removal fails, load ignores an identical-revision
   journal instead of claiming a recovery.

On load, candidate copies are parsed with friendly bilingual errors. The newest
valid revision wins; journal/backup restorations set `recovered: true` and show
the recovery banner with details. If every copy is damaged, load returns
`E3003` without touching files; the UI offers retry or starting fresh while
preserving damaged copies. Malformed JSON, newer formats, missing format versions
and bad paths all produce friendly errors, never panics or stack traces.

### Validation parity

The Rust core is canonical; the TypeScript validator powers instant browser
feedback and preview mode. Both run the exact same golden cases in
`examples/fixtures/validation-cases.json` (codes, order, fixes resolving all
errors), including Persian words, emoji, duplicates, missing roles and
custom keywords. Stage 07 (WASM) will unify both behind shared core code.

### IPC capability surface

Only six commands are exposed; there is no shell, filesystem or network plugin
in `src-tauri/capabilities/default.json`. The CSP blocks remote scripts, styles
and fonts; all fonts are bundled locally via `@fontsource`.

## CI

`.github/workflows/ci.yml` has two jobs:

- **ubuntu — Web, core & a11y**: npm lint, typecheck, Vitest, production build,
  Rust fmt/clippy/tests/example validator, Playwright E2E + axe + RTL/reduced
  motion screenshots; uploads screenshots and reports.
- **windows-latest — Windows desktop app**: npm build, workspace clippy/tests,
  `npm run tauri build` (NSIS installer + exe), collects and uploads artifacts.

## Regenerating screenshots

```bash
npm run build
npx playwright test e2e/foundation.spec.ts -g "captures English, Persian and dark-mode screenshots"
```

Screenshots are committed under `docs/screenshots/` and linked from the README
and `PROGRESS.md`.
