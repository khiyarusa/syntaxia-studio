# Decision Log

Each significant decision records context, options considered, the decision,
consequences, and how to revisit it.

## D-0001 — Workspace layout and stack (Stage 00)

- **Context:** The plan requires Tauri 2, a Rust core, a React/TypeScript UI and
  heavy builds on Windows CI. Dependabot config expects npm and cargo at the
  repository root.
- **Options:** (a) nested app in `apps/desktop` with separate lockfiles;
  (b) root Cargo workspace + root npm project with `src-tauri` and `crates/*`
  members.
- **Decision:** (b) Root npm package (Vite + React + TypeScript), root Cargo
  workspace with `crates/syntaxia-ir` and `src-tauri`, and `examples/templates`
  JSON shared by both.
- **Consequences:** One lockfile per ecosystem, simple CI steps, Dependabot
  works out of the box, IR crate is reusable by future compiler crates and
  a CLI. Release profile keeps Tauri defaults for now.
- **Revisit:** Stage 17 (Windows release) or if the workspace grows enough to
  need split release pipelines.

## D-0002 — Project persistence protocol (Stage 00)

- **Context:** Autosave journal + atomic writes are a non-negotiable; losing
  user work is the worst bug class. The source of truth is versioned JSON IR.
- **Options:** (a) SQLite; (b) single JSON file overwritten in place;
  (c) JSON files with atomic temp-file+fsync+rename, autosave journal, backup
  and corrupt-file preservation.
- **Decision:** (c). Layout per project folder: `project.json`,
  `autosave.journal.json`, `project.backup.json`, plus
  `project.corrupt.json`/`journal.corrupt.json` when damaged bytes are found.
  Save writes journal → project → removes journal; load picks the newest valid
  revision (journal/backup recovery flagged), never deletes damaged files, and
  returns bilingual `UserError` codes. Project IDs are strictly validated
  against path traversal.
- **Consequences:** Transparent, diffable, easy to back up and version; one
  small extra fsync per save. Browser preview mirrors the same semantics with
  localStorage keys. Multi-project switching can reuse the same `ProjectStore`
  by ID.
- **Revisit:** If projects grow to include large binary assets (Stage 13/15),
  consider blob storage while keeping `project.json` as the journaled manifest.

## D-0003 — Canonical Rust validation with fixture-locked TS mirror (Stage 00)

- **Context:** The core validation rules must be canonical and panic-free, but
  the UI needs instant feedback while typing, including in browser preview and
  before any WASM core exists.
- **Options:** (a) Duplicate validation in TS without tests tying them together;
  (b) ship WASM Rust core in Stage 00; (c) TS mirror kept in lockstep with Rust
  by shared golden fixtures.
- **Decision:** (c). `examples/fixtures/validation-cases.json` is executed by
  both test suites for diagnostic codes/order, and both suites verify offered
  fixes resolve every error. Rust core is used by templates, the example CLI,
  the `validate_project` IPC command and future compiler stages.
- **Consequences:** Instant UI, no WASM build complexity in Stage 00, and any
  drift fails CI. Two implementations to maintain until Stage 07.
- **Revisit:** Stage 07 (WASM web export) — replace the TS mirror with the
  compiled shared core and keep fixtures as conformance tests.

## D-0004 — Browser preview adapter + explicit capability matrix (Stage 00)

- **Context:** Tests, screenshots and a future web playground benefit from
  running the UI without a Windows shell, but the product is a native Windows
  app and silent feature differences are forbidden.
- **Options:** (a) Require Tauri for all UI testing (hard in Linux CI);
  (b) browser adapter with localStorage and a visible “Browser preview” notice;
  (c) hide differences.
- **Decision:** (b). `ProjectBridge` has Tauri and browser implementations with
  matching JSON contracts; capability differences are documented in
  `docs/capability-matrix.md` and the UI always labels browser preview.
- **Consequences:** Playwright can exercise real flows, recovery and axe scans
  in CI; localStorage is not a durable desktop store, so it is replaced by the
  Rust store in the Windows app.
- **Revisit:** Stage 07 when the web export becomes a real product surface.

## D-0005 — Accessible gold color tokens (Stage 00)

- **Context:** Brand gold `#D4A017` on white/ivory is only ~2.4:1 contrast and
  fails WCAG AA for text, while docs/23 requires AA on gold.
- **Options:** (a) use gold for text and relax accessibility; (b) keep
  `#D4A017`/`#F2C94C` for decoration, borders and button fills with charcoal
  text, and add `gold-ink #6B4E00` (7.6:1 on ivory, 7.0:1 on tint) for text.
- **Decision:** (b). Primary buttons use bright gold with charcoal text (9.5:1).
  Success/danger text use darker inks (6.5:1 / 5.9:1). Dark mode uses espresso
  surfaces with cream text and gold accents. All pairs are tested in
  `src/design/tokens.test.ts` and scanned with axe in Playwright.
- **Consequences:** Brand feels white & gold while every text pair clears AA.
  Designers must use `--color-accent` (gold ink) for text, not `--gold`.
- **Revisit:** Stage 01/18 if additional semantic colors are introduced; add
  them to the contrast test list and `tokens.css` sync test.

## D-0006 — CI split: Ubuntu checks + Windows Tauri build (Stage 00)

- **Context:** AGENTS.md requires heavy Windows builds on GitHub Actions
  Windows runners, not the small server. Linux cannot natively build the
  Windows product, and Tauri system libs slow local checks.
- **Options:** (a) single Windows job for everything; (b) fast Ubuntu job for
  frontend/core/Playwright/axe plus a Windows job for workspace tests,
  Tauri build and installer artifact.
- **Decision:** (b). Ubuntu runs lint, typecheck, Vitest, build, Rust
  fmt/clippy/tests/example, Playwright with screenshots artifact. Windows runs
  frontend build, workspace clippy/tests, `npm run tauri build` (NSIS) and
  uploads exe/installer artifacts.
- **Consequences:** Faster feedback on cross-platform code and real Windows
  verification every push; heavier Windows job is cached with rust-cache.
- **Revisit:** Stage 17 adds code signing/updater jobs requiring secrets; keep
  unsigned PR builds green without account secrets.

## D-0007 — Theme switching via `data-theme` without inline scripts (Stage 01)

- **Context:** Users need System/Light/Dark themes, persisted across launches,
  with no flash and without weakening the strict Tauri CSP (`script-src 'self'`).
- **Options:** (a) Use `prefers-color-scheme` media queries only (no manual
  override); (b) inject an inline theme bootstrap script (blocked by CSP);
  (c) React provider resolves the saved preference + system media query,
  applies `data-theme="light|dark"` on `<html>`, and `initTheme()` runs in the
  module entry before first render.
- **Decision:** (c). Dark tokens live under `:root[data-theme='dark']` in
  `tokens.css`; `I18nProvider` owns theme + numeral preferences and listens to
  `matchMedia('(prefers-color-scheme: dark)')` changes while System is active.
- **Consequences:** No CSP relaxation, no inline script, one source of truth
  for resolved theme; `tokens.ts`/`tokens.css` sync and contrast tests cover
  dark pairs; Playwright runs axe in dark mode.
- **Revisit:** If the app grows a dedicated settings route in Stage 02+, keep
  the same storage key and provider contract.

## D-0008 — Palette categories, search and favorites architecture (Stage 01)

- **Context:** docs/18 calls for a left palette with colorful categories,
  search and favorites. Full block programming arrives with the Stage 02
  designer; the shell should still give real, non-fake value now.
- **Options:** (a) Render placeholder blocks/palette items disabled until
  Stage 02; (b) build a functional palette over the existing keyword IR:
  jewel-colored categories, search across role names/categories/EN+FA
  spellings, pin favorites in localStorage, filter the word editor and focus
  searched inputs; (c) skip the palette until Stage 02.
- **Decision:** (b). `src/keywordCategories.ts` maps roles to five categories;
  favorites persist in `syntaxia.studio.palette.favorites`; search results
  focus the matching input. No dead or fake buttons are shown.
- **Consequences:** Zero duplicated block model; Stage 02 can extend the same
  sidebar with IR blocks/operators while keeping search/favorites UX and tests.
- **Revisit:** Stage 02 when syntax blocks/custom keywords arrive; generalize
  categories beyond the nine canonical roles then.

## D-0009 — Persian numerals preference with automatic default (Stage 01)

- **Context:** docs/16 requires a Persian numerals toggle while both languages
  are first-class; Stage 00 always used Persian digits in Persian and Latin in
  English.
- **Options:** (a) Boolean stored flag defaulting false (would regress Persian
  defaults); (b) store `null` (auto = follow UI language) until the user
  explicitly toggles, then persist `true`/`false`.
- **Decision:** (b). Preferences dialog checkbox reflects effective value;
  `formatNumber`/`formatTime`/`formatDate` accept an explicit digit mode and
  normalize Intl output. Toggling applies immediately across counts, saved
  times, footer date and IR version and persists in `syntaxia.studio.numerals`.
- **Consequences:** Persian stays Persian-digit-first by default, users who
  prefer Latin digits in Persian (or Persian digits in English) can override,
  and tests cover both directions and persistence.
- **Revisit:** Stage 16 i18n hardening if additional numeral/calendar settings
  are requested.

## D-0010 — Additive designer fields inside IR v1 (Stage 02)

- **Context:** Stage 02 adds template kind, syntax block style and operator
  groups to the Language Definition IR. Stage 00/01 projects exist with
  `irVersion: 1` and must keep loading.
- **Options:** (a) bump `irVersion` to 2 and write a migration layer now;
  (b) make all new fields additive with serde/TS defaults and keep version 1.
- **Decision:** (b) `templateKind`, `syntaxStyle` and `operators` are optional
  on read (defaults: scripting, indentation, all operator groups on) and are
  always serialized. Both Rust and browser parsers normalize legacy projects;
  a dedicated test removes these keys from the example project to prove it.
- **Consequences:** Zero migration risk for existing projects; schema evolves
  compatibly. Breaking semantic changes later must bump `irVersion` and add a
  migration per docs/29.
- **Revisit:** When a change cannot be expressed with defaults (e.g., changing
  keyword role semantics) or when the guided migration UI lands.

## D-0011 — Designer conflict rules as friendly warnings with one-click fixes (Stage 02)

- **Context:** docs/17 requires invalid/conflicting user choices to guide repair
  rather than dead-end. Some combinations are workable but likely mistakes
  (async without functions, null safety/generics with dynamic typing, all
  operator groups off).
- **Options:** (a) block editing / hard errors; (b) silent auto-correction;
  (c) non-blocking localized warnings with structured one-click fixes where a
  clear repair exists.
- **Decision:** (c). W1003 has no fix (user picks groups); W1004 fixes by
  enabling functions; W1005/W1006 fix by switching typing to inferred.
  `FixAction` gains `setFeature` and `setTyping`, shared with the TS mirror and
  locked by fixtures.
- **Consequences:** Users can intentionally keep unusual designs; autosave
  never blocks; beginners get one-click recovery. Warning fixes are applied
  through the same undoable reducer path.
- **Revisit:** Stage 05 when real type checking lands and can give deeper
  type-conflict guidance.

## D-0012 — Webby starter for the web template family (Stage 02)

- **Context:** docs/03 lists template families including web; docs/24 requires
  five example languages. Stage 02 added starter-kind filtering, which would
  show an empty Web category without a web starter.
- **Options:** (a) leave Web filter empty; (b) disable Web filter until Stage
  07 WASM; (c) ship a sixth starter **Webby** (web kind, inferred typing,
  braces, network/async/classes/null safety, no fake runtime claims).
- **Decision:** (c). Webby is a real IR definition in `examples/templates`,
  validated by the same tests and embedded/imported by Rust and UI.
- **Consequences:** Six starters, every kind filter returns a runnable starter;
  README and template tests updated. Stage 07 will add real WASM/web execution.
- **Revisit:** Stage 07/24 if the example-language set is expanded with full
  docs, cookbook and gallery listings.

## D-0013 — Parser TypeScript mirror locked by shared fixtures (Stage 03)

- **Context:** Stage 03 adds a real lexer/parser in Rust. The Windows desktop
  app calls it over IPC, but browser preview/E2E tests need the panel to work
  before the Stage 07 WASM build exists, and silent divergence is forbidden.
- **Options:** (a) hide/disable parser UI in browser preview; (b) compile Rust
  to WASM now; (c) implement a TypeScript mirror (like validation in D-0003)
  locked to Rust by shared fixtures.
- **Decision:** (c). `examples/fixtures/parser-cases.json` (18 cases) asserts
  acceptance, top-level statement kinds, diagnostic codes and line/column in
  both implementations; both suites also fuzz arbitrary/truncated input for
  panic freedom. Rust remains canonical and powers the Tauri `parse_program`
  command.
- **Consequences:** Live parser feedback works in both modes and CI catches
  drift immediately; two parsers to maintain briefly.
- **Revisit:** Stage 07 — replace the TS mirror with shared WASM core while
  keeping parser fixtures as conformance tests.

## D-0014 — Parser grammar scope and IR gating rules (Stage 03)

- **Context:** The parser must be generated from the IR and never panic on
  user input, while keeping the Stage 03 language surface small enough to be
  trustworthy before types/runtime exist.
- **Options:** (a) parse a fixed grammar ignoring designer choices; (b) derive
  keywords, block style, operator groups and feature availability from the IR
  and gate disabled constructs with friendly diagnostics; (c) silently accept
  disabled features.
- **Decision:** (b). Keywords use the primary `keywordLanguage` spelling;
  blocks follow `syntaxStyle`; logic operators use canonical words `and`, `or`,
  `not`; arithmetic/comparison symbols are fixed; assignment (`=`) is always
  available for `let` declarations and gated for reassignment; functions, lists
  and maps produce `E5006` when disabled; disabled operator use produces
  `E5007`. Comments accept `//` and `#`. Parser hints are actionable, and
  malformed programs recover at statement boundaries.
- **Consequences:** Designer choices are honest end to end and the parser is
  deterministic with full Unicode support; customizable operator symbols and
  Persian logic words remain future IR work.
- **Revisit:** Stage 18 advanced features / docs/03 if custom operator symbols
  are added; keep parser fixtures updated in the same change.

## D-0015 — Workspace code and RTL flag stored in ProjectFile (Stage 03)

- **Context:** The parser panel needs the user's source and RTL display choice
  to survive crash recovery and relaunch with undo/redo everywhere.
- **Options:** (a) component state/localStorage; (b) add `rtlCode` to the
  existing workspace state and store code there, both through the undoable
  project history and autosave journal.
- **Decision:** (b). `WorkspaceState` gains `rtlCode` (default false for old
  projects); reducer actions `setPlaygroundCode` and `setRtlCode` commit to
  history; undo/redo now restores full snapshots including workspace state.
- **Consequences:** Source and display preference are journaled with the
  language definition and participate in Ctrl/Cmd+Z; no project format bump is
  needed because the field is additive with a default.
- **Revisit:** Stage 04 interpreter state (variables, output) can extend
  workspace similarly while keeping defaults backward compatible.

## D-0016 — Interpreter scope, trace and time-travel model (Stage 04)

- **Context:** The playground needs instant execution, beginner-friendly
  errors, a step debugger/variable inspector and time-travel for teaching, with
  parity between the Rust core (desktop IPC) and browser preview.
- **Options:** (a) execute AST directly with no trace; (b) full closure model
  and rich stdlib in Stage 04; (c) tree-walking evaluator over a call-frame
  scope stack with a deterministic recorded trace and a compact built-in set
  (`len`, file/network gated calls) mirrored in TS and locked by fixtures.
- **Decision:** (c). Trace records `let`, `assign`, `print`, `if`, `while`
  checks, `function`, `return` and `call` steps with visible non-function
  variables and `outputCount`; the UI replays parsed output/variables at any
  step. Default budget 5,000 steps and max call depth 100 prevent hangs and
  stack overflows. Closures/first-class functions and collection mutation are
  explicitly deferred and documented in the capability matrix.
- **Consequences:** Teaching-friendly, bounded and panic-free execution with
  strong Rust/TS parity; later stages can extend the value/scope model while
  keeping fixtures as conformance contracts.
- **Revisit:** Stage 05 typing rules, Stage 08 stdlib packs, Stage 15/16
  performance/security hardening.

## D-0017 — Capability sandbox and permission prompts (Stage 04)

- **Context:** docs/06 requires sandboxed file/network access with permission
  prompts, while the interpreter core must never touch OS resources directly
  and browser preview cannot access files or network.
- **Options:** (a) direct `std::fs`/network in interpreter; (b) deny silently;
  (c) explicit `Host` trait + `Permissions`; built-ins gate on language
  features (`E6009`), ask permission (`E6010`, structured permission key),
  report unavailable (`E6011`), and only desktop Tauri supplies a constrained
  `SandboxHost` (app-data `sandbox/`, relative paths only, traversal/symlink
  rejection, 1 MB limit); network stays unavailable until Stage 08/16.
- **Decision:** (c). UI shows Allow once / Deny prompts; denied or allowed
  browser runs stay sandboxed and explain the limitation; desktop file access
  is real but confined; every failure is bilingual and documented.
- **Consequences:** No untrusted program can read/write outside the sandbox or
  reach the network; capability matrix states exactly what works where.
  Stage 08/16 will add a real network pack with its own prompt/audit rules.
- **Revisit:** Stage 16 security hardening audit of sandbox host limits and
  permission UX.

## D-0018 — Postfix index expressions and statement positions (Stage 04)

- **Context:** Stage 03 produced list/map literals but no way to read elements,
  and AST nodes had no positions for runtime error locations.
- **Decision:** Add `Expr::Index { target, index }` (postfix `expr[index]`,
  read-only) and `line`/`column` fields to statements in both Rust and TS
  parsers/AST; extend grammar generator and parser fixtures. Workspace already
  stores code/rtlCode with undo/autosave.
- **Consequences:** Interpreter can evaluate `xs[i]`, strings and `m["k"]`
  with friendly indexing diagnostics and line/column on runtime errors; AST JSON
  grows position fields. Adding mutation/assignment targets remains future work.
- **Revisit:** Stage 05/18 if assignment to indexed elements or slices are
  added.

## D-0019 — Gradual typing modes and inference scope (Stage 05)

- **Context:** docs/05 asks for optional gradual typing (dynamic, inferred,
  strict) with primitives, lists, maps, structs, enums, unions, generics and
  null-safety, plus plain-language errors with examples.
- **Options:** (a) full Hindley–Milner inference with type variables; (b) simple
  local inference over expressions/variables with explicit annotations for
  function contracts, generics and null-safety.
- **Decision:** (b). Dynamic skips static checks. Inferred infers variable,
  expression, list/map, call-result and indexing types; annotations are
  optional. Strict additionally requires annotations on variables (E7001) and
  function parameters (E7002). Unannotated parameters/returns are treated as
  `any`; generic functions use declared `<T>` parameters with structural
  argument binding and return substitution; `any` is an explicit escape hatch.
  Null-safety (feature flag) gates `T?`, null literal assignment and `E7010`;
  without it nullable syntax reports E7011. Full flow-sensitive narrowing and
  class/async object types remain future work (capability matrix).
- **Consequences:** Predictable, explainable rules for beginners and experts;
  no hidden unification surprises; fixtures lock Rust/TS behavior. Later
  stages can add narrowing without breaking existing valid programs.
- **Revisit:** Stage 18 advanced features or when flow-sensitive types are
  requested; keep `examples/fixtures/type-cases.json` as contract.

## D-0020 — Type definitions in IR with setTypes guided repair (Stage 05)

- **Context:** Structs, enums and unions need a source of truth in the
  Language Definition IR, validation must guide invalid/cyclic choices, and
  existing projects must keep loading.
- **Decision:** Add additive `types` field (empty default) with struct fields,
  enum variants and union member type strings. Validation adds E1010 (invalid/
  reserved/duplicate type names), E1011 (field/variant/member naming and type
  references) and E1012 (cyclic definitions). All fixes use a single
  `FixAction::SetTypes` payload carrying a corrected copy of the type table,
  so one-click repair works uniformly in Rust/TS/UI and stays undoable. Cycle
  detection reports the reacting field/member and replaces it with `any`
  through a guided fix; detection covers structs and unions (enums have no
  references). Templates ship examples; legacy projects default empty.
- **Consequences:** Type definitions stay declarative and version-compatible;
  cycle repair is non-destructive and editable. `SetTypes` is a larger fix
  payload but simple and robust.
- **Revisit:** Stage 29 if named generic custom types or migrations change the
  type definition schema.

## D-0021 — Parser/interpreter mirror for annotations, null, structs and enums (Stage 05)

- **Context:** Type checking programs needs syntax for annotations, null,
  struct literals and member/enum access, and the Playground browser preview
  must run the same programs as the Windows app.
- **Decision:** Extend Rust parser/AST and interpreter with type annotations
  (`let`, params, returns, generic params), nullable/union type syntax, `null`,
  `Point { field: value }` struct literals (when a matching struct exists in
  IR), postfix member access (`p.x`, `Status.Ok`), runtime struct/enum values
  and guarded errors E6017/E6018; mirror all of it in TypeScript and lock
  behavior with expanded parser (23) and interpreter (21) fixtures. Real
  TypeScript mirror remains until Stage 07 WASM unification.
- **Consequences:** Typed programs work identically in desktop IPC and browser
  preview; runtime remains dynamic and protects against invalid member/field
  access even if checks are skipped in Dynamic mode.
- **Revisit:** Stage 07 replaces TS mirrors with shared WASM core; Stage 18
  extends custom type syntax.

## D-0022 — Correctness-first Rust codegen with shared dynamic runtime (Stage 06)

- **Context:** docs/07 requires transpiling the IR/AST to idiomatic Rust that
  compiles to native binaries with interpreter/native parity and no panics on
  invalid Dynamic-mode programs.
- **Options:** (a) generate specialized typed Rust structs/functions per
  program immediately; (b) generate one self-contained Rust file with a compact
  `Value` runtime and direct translations of statements/expressions, returning
  `Result<Value, String>` with clean runtime errors; (c) embed the interpreter.
- **Decision:** (b). Top-level functions become native Rust functions over
  `Value`; statements/expressions translate directly (no interpreter loop);
  dynamic errors propagate via `?` and main prints a bilingual runtime error
  and exits 1. Type annotations are validated by `syntaxia-types` before
  codegen when Inferred/Strict. Generated code uses only std, readable function
  names, deterministic golden output, and compiles with rustc flags for
  Debug/Release/Size (static CRT on Windows). Nested functions and native file/
  network built-ins produce friendly diagnostics E8004/E8001 (capability
  matrix) until later stages.
- **Consequences:** Strong semantic parity with fixtures and exact output on
  conformance programs, including Unicode/escapes; honest benchmark baseline
  shows loop performance behind Node due to boxed values/Result checks (plan
  unboxed fast paths Stage 15/19). Native builds require `rustc` in PATH on the
  developer machine/CI (documented; Stage 17 packaging will provision/bundle
  toolchain as needed).
- **Revisit:** Stages 15/19 optimization fast paths; Stage 08 stdlib packs for
  file/network builtins; Stage 07 WASM shares the same AST/type pipeline.

## D-0023 — Self-contained runtime template and golden snapshot (Stage 06)

- **Context:** Generated Rust must be deterministic, readable and maintainable
  while tests must catch accidental divergence.
- **Decision:** Keep the runtime in `crates/syntaxia-codegen/src/runtime_template.txt`
  included with `include_str!`; emitted source is deterministic (header +
  runtime + sorted/stable translations) and locked by
  `examples/golden/salam_hello.rs`. Conformance cases in
  `examples/conformance/cases.json` are executed on both interpreter and
  compiled executables in CI (Ubuntu + Windows), asserting byte-identical
  stdout and clean exit codes.
- **Consequences:** Runtime changes require intentional golden updates;
  parity regressions fail fast; generated code has no build-time dependency on
  the studio.
- **Revisit:** Stage 07 WASM conformance adds a third backend to the same
  fixture suite; Stage 15 benchmark regression gates.

## D-0024 — Native build invocation boundary and browser honesty (Stage 06)

- **Context:** Building executables requires invoking `rustc` from the desktop
  app, while the browser preview has no compiler; untrusted source must not
  become arbitrary compiler flags/paths.
- **Decision:** `build_native` writes to a fixed filename inside the app-data
  `builds/` directory (no user paths/names), passes only fixed allowlisted flags
  selected by an `OptimizationLevel` enum, and captures compiler output. The UI
  only shows build controls in desktop mode; browser mode shows an explicit
  capability notice and bridge methods return E8000 if called. File/network
  helpers produce E8001 compile diagnostics rather than silently missing.
- **Consequences:** No shell injection or arbitrary flag/path control; Windows
  CI compiles and runs generated exes with the runner's Rust toolchain; browser
  E2E asserts the honest notice instead of fake controls.
- **Revisit:** Stage 17 release packaging (toolchain provisioning/signing) and
  Stage 16 security audit of process invocation/timeouts.

## D-0025 — WASM backend via rustc cdylib without wasm-bindgen (Stage 07)

- **Context:** docs/08 requires a third conformance backend that runs languages
  in the browser; the project targets offline Windows builds and keeps core
  crates dependency-light, while the generated Rust runtime is std-only.
- **Options:** (a) add wasm-bindgen/wasm-pack toolchain; (b) compile the same
  generated Rust directly with `rustc --crate-type=cdylib --target
  wasm32-unknown-unknown` and expose a tiny C ABI (`syntaxia_run`,
  `syntaxia_result_ptr/len`, exported `memory`); (c) compile the interpreter
  itself to WASM.
- **Decision:** (b). The generator takes `Target::Wasm` (prints push into
  `__out`; user functions take an extra `__out: &mut Vec<String>`; `run()`
  returns `Result<Vec<String>, String>`), and a small static export wrapper
  writes status + UTF-8 bytes to linear memory. Build uses fixed flags
  `-C opt-level=z -C panic=abort -C codegen-units=1 -C strip=symbols
  -C lto=fat`; no wasm-bindgen/npm WASM tooling is added.
- **Consequences:** One Rust source pipeline and shared conformance fixtures
  cover native and wasm; Salam “سلام” produces a ~37 KB wasm module on the dev
  toolchain. Consumers must decode memory via TextDecoder; the module shares
  the existing dynamic runtime so size/perf trade-offs match Stage 06. Build
  machines need `rustup target add wasm32-unknown-unknown` (CI installs it in
  both jobs); missing target yields friendly E8008 diagnostics with the exact
  install command.
- **Revisit:** Stage 15/19 unboxed fast paths and streaming/bulk-memory tuning
  once budgets exist; host file/network built-ins stay E8001 until stdlib and
  security stages.

## D-0026 — Stateless URL-hash share links and embed widget (Stage 07)

- **Context:** Shareable language links must work in the browser preview and
  desktop app with no account/server or secrets, while keeping project data
  private and recoverable.
- **Options:** (a) upload projects to a hosted paste service; (b) encode the
  compact project JSON into the URL hash; (c) generate standalone HTML files per
  share.
- **Decision:** (b) `#share=<base64url(utf8-json)>` wrapping a minimal
  `ProjectFile` (formatVersion 1, language, playgroundCode, rtlCode; output and
  selection dropped). A 12,000-character cap keeps links practical; decode
  validates the alphabet, UTF-8 and `parseProjectJson` and returns friendly
  E8011–E8014 errors without touching saved work. App boot opens valid shared
  projects in the editor with an explanatory banner and clears the hash so
  autosave continues. `embed.html` reads the same hash and runs the program
  with the browser interpreter so iframes work without builds or network.
  `embed.html` is a second Vite input (`index.html` + `embed.html`).
- **Consequences:** No backend, accounts or data retention; links are
  self-contained and not searchable/indexed (hash is not sent to servers, though
  browser extensions/history are out of scope). Large projects exceed the cap
  and get a clear message to shorten or export the project file instead.
  Clipboard copy failures show a manual-copy hint. Share payload contains the
  language/program by design — documented in the dialog.
- **Revisit:** Stage 12 community gallery can add opt-in hosted links/short
  codes while keeping stateless links as the offline default.

## D-0027 — Single-file offline web widget embedding base64 wasm (Stage 07)

- **Context:** `export_web` should produce something a beginner can double-click
  or paste into a website without a server, bundler or sibling asset files; the
  CSP/offline rules also forbid remote dependencies.
- **Options:** (a) emit `widget.html` + `program.wasm` + JS alongside (requires
  a server/CORS/fetch restrictions under file://); (b) inline the wasm as
  base64 inside one HTML file with vanilla JS; (c) bundle interpreter code and
  source instead of wasm.
- **Decision:** (b). `export_web` runs `build_wasm`, reads `program.wasm`,
  base64-encodes it into `widget.html` along with escaped language name and
  program source, white-gold inline CSS and a vanilla JS Run button labeled
  “Run / اجرا”. Execution uses `WebAssembly.instantiate` on decoded bytes, calls
  the exports and decodes memory with `TextDecoder`; runtime errors display
  “Runtime error:” + bilingual message. `program.wasm` and `program.rs` are
  still written beside the widget for inspection/reuse. Rust tests decode the
  embedded base64 back to wasm magic bytes and run `node --check` on the inline
  script; a live Playwright file:// smoke test confirmed the widget outputs
  `سلام` offline during development, and a raw-string newline bug in the error
  path was caught and fixed.
- **Consequences:** One portable HTML file (~52 KB + base64 growth for Salam
  hello; base64 adds ~33% over wasm size) with zero network. Editing the source
  requires regenerating the widget. The widget shows the program read-only;
  interactive editing/embedding uses the `embed.html` interpreter path.
  Base64 decoding happens on click and is bounded by module size. rustc + wasm
  target are required on the build machine, surfaced via friendly diagnostics.
- **Revisit:** Stage 12/14 can add a size-optimized loader (compression or
  shared wasm URL) and larger widget customization once gallery hosting exists.

## D-0028 — Standard library packs as additive IR flags with a shared registry (Stage 08)

- **Context:** docs/09 requires user-toggleable stdlib packs, each with docs,
  examples, tests and capability flags; old projects must keep working and the
  IR stays the single source of truth.
- **Options:** (a) hide packs behind feature flags only; (b) add a fixed
  `PackFlags` struct to `LanguageDefinition` with serde defaults and a canonical
  JSON registry for UI/copy; (c) load packs from external package files now.
- **Decision:** (b). `PackFlags` has twelve booleans (`core`, `math`, `strings`,
  `json`, `dates`, `files`, `http`, `games`, `ui`, `automation`, `sqlite`,
  `crypto`); ready packs default on, planned packs default off. Existing
  `features.files`/`features.network` remain independent gates for permission
  prompts so legacy projects keep identical behavior and fixtures. The registry
  `examples/fixtures/pack-registry.json` drives the Library packs card and is
  mirrored by Rust tests; TS normalization (`src/projectFile.ts`) fills defaults
  and rejects invalid flag shapes with E2005.
- **Consequences:** Old projects open unchanged; turning a pack off produces
  friendly E6020 (runtime) / E8015 (codegen) instead of silent no-ops; planned
  packs are visibly tracked instead of fake toggles. The IR grows by one
  additive field (`irVersion` stays 1). Localized builtin aliases are deferred
  and documented in the capability matrix.
- **Revisit:** Stage 11/12 package manager and gallery can add user-installed
  packs using the same flag ids; Stage 13/16 flip planned packs to ready with
  their stages; a later i18n stage can add Persian function-name aliases.

## D-0029 — Deterministic stdlib semantics mirrored in interpreter, native and WASM (Stage 08)

- **Context:** docs/09 and docs/28 require runnable examples, tests and parity
  across backends; stdlib functions must behave identically in the browser
  preview, native executables and WebAssembly widgets.
- **Options:** (a) implement stdlib only in the interpreter and reject native/
  WASM; (b) implement independent per backend and rely on spot tests; (c) define
  deterministic semantics once and mirror them in Rust interpreter, TS
  interpreter/typechecker and the generated-Rust runtime template, locked by
  shared fixtures and three-way conformance.
- **Decision:** (c). Deterministic rule set: `round` halves away from zero;
  `len`/`substring` count Unicode scalar values; JSON output is compact with
  sorted keys, JSON parser is strict with depth limit 64 and `\uXXXX` surrogate
  handling; Jalali dates use validated arithmetic conversion returning
  `YYYY/MM/DD`; Base64 validates alphabet/padding/UTF-8; SHA-256 is pure
  implementation returning lowercase hex; error codes E6020/E6022/E6023/E6024/
  E6025 with bilingual messages. TS typechecker and Rust typechecker share
  builtin signatures (fixtures). `examples/stdlib/` examples run in CI; new
  interpreter/type/conformance fixtures and codegen/WASM tests cover all
  backends. Native/WASM file/http built-ins are intentionally not emitted
  (friendly E8001) because generated programs have no permission-prompt sandbox.
- **Consequences:** More generated-Rust runtime template code (golden snapshot
  regenerated, WASM module still under the 400 KB test bound); zero network/
  time/randomness keeps conformance deterministic; browser mirror and Rust
  interpreter stay in lockstep via 13 new runtime fixtures and 2 type fixtures.
- **Revisit:** Stage 13/16 packs (games/UI/automation/SQLite) with explicit
  permissions; Stage 15 performance pass for JSON/SHA256 and unboxed fast
  paths; later localized aliases share the same canonical function table.

## D-0030 — VS Code extension generated in Rust from the IR with a golden example (Stage 09)

- **Context:** docs/11 requires a VS Code extension per language with syntax
  highlighting, snippets, diagnostics, formatter, debugger hook and one-click
  publishable package, generated from the single source of truth IR on Windows
  with no account/secrets.
- **Options:** (a) shell out to `yo code`/`vsce` and require npm network tools;
  (b) implement generation in TypeScript only; (c) add a pure-Rust
  `syntaxia-vscode` crate producing all files and a deterministic VSIX, exposed
  through Tauri IPC, CLI and golden files.
- **Decision:** (c). `generate_extension` produces LF-normalized JSON/JS/MD
  files from the IR: active-language keywords in the TextMate grammar, enabled
  operator groups, Persian/Arabic-Indic digits, Unicode identifiers; snippets
  use the language's own active keywords and indentation/braces style;
  dependency-free `extension.js` implements basic bracket/string diagnostics
  (toggleable), a whitespace formatter, a New File command and a
  `registerDebugHook` debug configuration provider. `export_extension` validates
  the language first with `validate_language` (refuses errors with bilingual
  diagnostics), writes `<slug>-vscode/` and a deterministic stored-ZIP
  `<slug>-<version>.vsix` with `extension.vsixmanifest` and
  `[Content_Types].xml` into app-data `builds/vscode/`. The golden example
  `examples/vscode/salam/` locks output; tests run `node --check` and execute
  diagnostics in Node with a minimal `vscode` stub; a stored-ZIP reader test
  verifies every VSIX entry. Browser preview shows honest E9000 notice.
- **Consequences:** No external generators/dependencies; VSIX installs offline
  with `code --install-extension`; CI runs tests on Ubuntu and Windows. Richer
  diagnostics/debugging formatter can later reuse the compiled WASM core and a
  full DAP server; these limits are documented honestly in docs/vscode.md and
  the capability matrix. Marketplace publishing still requires the user's own
  publisher/token and is therefore an explicit user-run step, never stored.
- **Revisit:** Stage 07 WASM module could power full diagnostics in the
  extension host; Stage 14/18 can add DAP adapter and `vsce` packaging option.

## D-0031 — Deterministic stored-ZIP VSIX without external dependencies (Stage 09)

- **Context:** VSIX packages are ZIP archives; adding the `zip` crate or calling
  `vsce package` introduces network/toolchain dependencies and non-deterministic
  timestamps, while CI must test packaging offline on Windows and Ubuntu.
- **Options:** (a) depend on `zip` crate; (b) write a minimal stored-entry ZIP
  writer in pure Rust; (c) skip VSIX and output only a folder.
- **Decision:** (b). `write_stored_zip` emits local file headers, central
  directory and EOCD with method 0 (stored), CRC32, UTF-8 filename flag and fixed
  DOS timestamp/date (1980-01-01), in a fixed entry order
  (`extension.vsixmanifest`, `[Content_Types].xml`, then sorted generator file
  order). Tests compare `build_vsix` across two calls for byte equality, parse
  local headers back into entries, assert manifest/content-types and every
  `extension/...` file matches `generate_extension`, and verify CRC32 against
  the standard vector. A Node/golden test verifies generated files are valid.
- **Consequences:** VSIX generation is dependency-free, fast and deterministic;
  packages are slightly larger than deflated zips but tiny (~20–30 KB for a
  typical language) and valid for `code --install-extension`. If a future VSIX
  needs compression or signatures, the writer is isolated in one function.
- **Revisit:** Stage 17 release/signing can add compression or Marketplace
  publishing workflow if the owner supplies a publisher token.

## D-0032 — Generated docs and examples executed at generation time (Stage 10)

- **Context:** docs/13 requires every language to automatically get
  documentation with getting started, reference, runnable cookbook and animated
  tutorials, with examples tested in CI so they never rot, in English and
  Persian from the same source of truth.
- **Options:** (a) hand-write static docs per template; (b) generate prose from
  IR only without executing examples; (c) add `syntaxia-docs` which generates
  adaptive Markdown + offline HTML + example files and validates every example
  by type checking and running it with the real interpreter, mirrored by a TS
  generator locked to Rust golden output.
- **Decision:** (c). `generate_examples` derives candidates from capabilities
  (`hello`, `variables`, `conditions` always; `loops` with operators; `functions`
  with functions+arithmetic and strict annotations; `math-pack`/`strings-pack`
  from packs), adjusts keywords/syntax style/typing, runs type checker when not
  dynamic and interpreter, keeps only passing examples and records real output.
  `generate_docs` emits README/README.en/README.fa, getting-started, reference
  (quick facts, keyword table, enabled pack functions from the shared registry,
  quick sample), cookbook, example source + `.output.txt` files and a script-free
  white-gold `index.html` with EN/FA RTL sections, dark mode, prefers-reduced-
  motion and HTML escaping. `export_docs` validates the language first, writes
  `<slug>-docs/` deterministically and refuses invalid languages with bilingual
  diagnostics. The 14th Tauri IPC command `export_docs` writes to app-data
  `builds/docs/`; CLI `syntaxia-docs` prints the folder. `examples/docs/salam/`
  is the byte-compared golden example.
- **Consequences:** Docs cannot drift because CI regenerates, compares golden
  files and runs all examples; every built-in language gets valid strict/braces/
  indentation examples; Tauri/browser UI share adaptive rules via `src/docs.ts`
  (Salam sources and outputs locked to Rust golden files through
  `import.meta.glob` tests). Prose is template-generated; free-form/AI prose and
  video tutorials are explicit future work.
- **Revisit:** Stage 14 AI copilot can enrich prose; Stage 13/18 can add richer
  syntax/interactive tutorials; later i18n aliases extend code examples.

## D-0033 — In-app docs panel with live tutorial/cookbook and offline HTML site (Stage 10)

- **Context:** docs/13 asks for animated tutorials in-app and beautiful docs;
  the browser preview must work without Rust while desktop exports files.
- **Options:** (a) only export files from desktop; (b) in-app docs require the
  Rust IPC for every view; (c) build the in-app Guide/Reference/Cookbook panel
  in TS from IR and execute examples via the existing interpreter bridge, while
  Rust handles folder/HTML export.
- **Decision:** (c). `DocsPanel` has accessible tabs (Guide/Reference/Cookbook),
  an animated step card (CSS fade/slide disabled under reduced-motion, progress
  dots, Previous/Next, Run this step), a reference tab with fact tiles, keyword
  table highlighting the active language, operator/feature lists and pack
  functions, and a cookbook tab of adaptive examples with Run example and live
  output/diagnostics from `bridge.runProgram` (browser TS mirror or desktop Rust
  interpreter). Desktop adds **Export documentation** calling `export_docs`
  with validation diagnostics, folder path, file/example counts and elapsed ms;
  browser shows an honest notice (E9100 from bridge) with no fake export button
  while keeping all in-app tabs fully functional.
- **Consequences:** Beginners can learn and run examples immediately on any
  platform; experts get live docs reflecting edits to the language definition;
  the offline `index.html` is script-free and portable. Duplicate adaptive rules
  between Rust and TS are guarded by `src/docs.test.ts` comparing Salam examples
  and outputs to `examples/docs/salam/`, and by Rust tests running all templates.
  Animations are CSS transitions only, not video.
- **Revisit:** Stage 13/14 could add richer interactive tutorials or generated
  screenshots; HTML site could gain a search index if docs grow beyond one page.

## D-0034 — Offline bundled package catalog with Rust/TS resolver parity (Stage 11)

- **Context:** docs/12 requires a package manager for libraries written in user
  languages with versioning and security scanning, plus docs/examples/tests,
  while the product must work offline on Windows without accounts or secrets.
- **Options:** (a) remote registry HTTP downloads with auth; (b) directories of
  code with no manifest/version/security; (c) add `crates/syntaxia-packages`
  with a bundled catalog (`examples/packages/registry.json`), semver resolver,
  lockfile and static security scan, mirrored in TS for browser preview and
  locked by shared fixtures.
- **Decision:** (c). Packages are bilingual manifest JSON with `id`, semver
  `version`, `languageId`, dependencies (`constraint`), `functions`, `source`
  (top-level function declarations in the target language) and `example`.
  `resolve_install` resolves dependency-first, detects cycles/missing/version
  conflicts (E1101–E1106), is idempotent and preserves existing installed
  entries; lockfile `{formatVersion:1, packages:[{id,version}]}` sorted by id is
  written atomically to app-data `packages/lock.json` (desktop) or localStorage
  key `syntaxia.studio.v1.packages` (browser). Security scan flags `fetch(`,
  `readFile(`, `writeFile(` sources as `W1101` and blocks install unless the user
  explicitly opts in after review; sources >20 KB get `W1102`. Tauri commands
  15–17 (`list_packages`, `install_package`, `uninstall_package`) wrap tested
  inner functions; browser returns same result structures. Shared fixtures
  `package-cases.json` (14 cases) run in Rust and TS; package examples are
  executed with combined installed sources by both interpreters' tests.
- **Consequences:** Fully offline, deterministic and safe-by-default; no remote
  downloads/accounts. Catalog is bundled; custom user languages without bundled
  packages show a friendly empty state. Static pattern scanning is a review aid,
  not a sandbox; runtime permission prompts still guard file/network helpers.
- **Revisit:** Stage 12 gallery adds offline-first community sharing/import of
  packages/languages; Stage 16 can extend scanning and signing.

## D-0035 — Package UI: Try example and Insert helpers instead of implicit injection (Stage 11)

- **Context:** Packages contain top-level function declarations for the target
  language; automatically prepending hidden code on every run would surprise
  users and break the rule that visible workspace state is the source of truth.
- **Options:** (a) silently inject all installed packages into every playground
  run; (b) require manual file imports (no module system yet); (c) provide
  explicit **Try example** (combined installed sources + package source +
  example run through the active bridge with live output) and **Insert helpers**
  (prepend installed sources into the playground editor as an undoable,
  autosaved edit).
- **Decision:** (c). The **Library packages** card (FA کتابخانه‌های کد) lists
  packages for the current language with install/uninstall, dependency and
  function details, a gold-tinted security panel and explicit consent checkbox
  for W1101 packages, **Try example** via `combined_example_source`, and
  **Insert helpers** dispatching `setPlaygroundCode` with undo/autosave.
  Uninstall protection surfaces E1105 with dependent names; successful removes
  update installed state and drop stale example output. Storage failures E1109
  leave state unchanged. Browser and desktop share the same UX through bridge
  methods; Playwright covers install/live output/reload persistence/E1105/Persian
  RTL/sensitive opt-in with axe scans.
- **Consequences:** No hidden code execution in user programs; beginners get
  one-click runnable examples and can insert helpers with a visible, undoable
  edit; experts can inspect source/functions and dependency constraints.
  Packages target starter language ids; there is no import syntax yet.
- **Revisit:** Stage 18 advanced language features could add module/import
  syntax and then enable opt-in automatic imports; Stage 12 gallery can share
  package catalogs.

## D-0036 — Offline-first gallery with bundled catalog, local ratings and bundle sharing (Stage 12)

- **Context:** docs/12 asks for a public gallery of languages with ratings,
  examples and one-click install; the project has no backend/accounts and must
  work offline on Windows, while tests must keep catalog languages/examples
  honest.
- **Options:** (a) build a hosted gallery service with accounts and global
  ratings; (b) bundle a JSON catalog with local per-device ratings and
  clipboard share bundles; (c) generate gallery entries only from the six
  starters at runtime with no metadata.
- **Decision:** (b)+(c). `examples/gallery/languages.json` is the canonical
  bundled catalog: six starters plus two community showcase languages (`nava`
  English inferred indentation, `mina` Persian poetry braces), each with a full
  `LanguageDefinition`, bilingual description, author/license, tags, editorial
  baseline rating, featured flag and runnable examples with expected output. A
  TS library (`src/gallery.ts`) validates every language via
  `parseProjectJson`+`validateLanguage`, runs examples in tests with the browser
  interpreter/type checker, shows live Runs, lets users rate 1–5 stars (local
  rating persists; displayed average includes it), installs with one click
  (project builder + autosave; safe replace confirmation when a project is
  open), and copies/imports JSON bundles
  `{formatVersion:1,kind:'syntaxia-language',entry}` with friendly bilingual
  validation errors and duplicate-id rejection. Ratings/imported entries persist
  locally: localStorage `syntaxia.studio.v1.gallery` in browser, app-data
  `gallery/state.json` on desktop via Tauri commands 18–19
  `load_gallery_state`/`save_gallery_state` (atomic temp+rename, generic JSON
  object validation, Windows CI test). TopBar opens a large accessible Gallery
  modal; keyboard shortcuts pause while open.
- **Consequences:** No accounts, servers or network; gallery works identically
  in browser preview and Windows app. Ratings are per-device and baseline counts
  editorial; community sharing happens by bundle copy/paste. Imported bundles
  are re-validated on load so corrupted storage cannot inject invalid languages.
  Hosted global ratings/moderation remain a future option requiring owner
  infrastructure.
- **Revisit:** Stage 17 release could add an opt-in hosted gallery if the owner
  provides infrastructure; Stage 16 could add bundle signing.

## D-0037 — Language bundle format and safety validation (Stage 12)

- **Context:** Sharing a language between users needs a portable format that
  cannot silently import broken or unsafe definitions.
- **Options:** (a) share raw `LanguageDefinition` JSON; (b) wrap full gallery
  entry in an envelope with format/kind; (c) only share URL hash links (size
  limited, no examples metadata).
- **Decision:** (b). Bundle format
  `{formatVersion:1,kind:'syntaxia-language',entry}` where `entry` is a
  `GalleryEntry` (language, author, license, tags, rating, featured, examples).
  `parseGalleryBundle` validates JSON, envelope version/kind, id pattern
  `^[a-z0-9-]+$`, author/license/tags, rating range/count, at least one example
  with bilingual title/description/source/text output lines, runs
  `parseProjectJson` for structural normalization and `validateLanguage` for
  zero errors; errors are friendly bilingual messages and nothing is imported
  on failure. Duplicate ids (against builtin or imported) are rejected with a
  friendly error. `exportGalleryBundle` produces pretty JSON used by Copy share
  bundle; clipboard failure falls back to filling the import textarea so nothing
  is lost. `normalizeGalleryState` re-validates imported entries on every load.
- **Consequences:** Portable, offline, diffable text bundles with examples;
  imports fail closed and explain why in EN/FA; `buildProjectFromGalleryEntry`
  sets playground code to the first example and RTL code for Persian keywords.
  Bundles are unsigned (integrity is user-reviewed via examples); signing can
  arrive with security hardening.
- **Revisit:** Stage 16 security hardening can add optional signatures; Stage
  10 docs generator could export docs alongside bundles.

## D-0038 — Games 2D pack as pure deterministic geometry + scene descriptors (Stage 13)

- **Context:** docs/09 lists a games 2D pack; Syntaxia languages run in the
  sandboxed interpreter, native Rust and WASM widget with no rendering host
  abstraction yet, and all three backends must stay byte-identical.
- **Options:** (a) add side-effectful canvas draw calls and a host scene channel
  across interpreter/codegen/WASM; (b) implement deterministic geometry and
  scene-descriptor builders that return ordinary maps, serializable with
  `toJson`; (c) defer the pack again.
- **Decision:** (b). `games` becomes a ready pack with `distance`, `lerp`,
  `sign`, `rectOverlap` (8 numbers), `circleOverlap` (6 numbers, negative radius
  E6022) and `sprite(x, y, size, color, label)` returning
  `{kind:"sprite", x, y, size, color, label}` (size ≤ 0 E6022). Descriptors are
  BTreeMap-backed sorted maps so display and JSON output are identical in
  interpreter, TS mirror, native exe and WASM. Defaults are on for ready packs
  (legacy projects get games/ui true via serde/TS defaults and template JSON);
  toggling off yields E6020 runtime / E8015 codegen. Type checkers return
  `number`/`boolean` and `map<any>` for descriptors.
- **Consequences:** Game logic, collision math and scene data work everywhere
  including WASM and codegen; 8 runnable stdlib examples (games.syntaxia),
  4 new fixtures and a three-way conformance program lock parity; golden
  runtime/docs regenerated. A live canvas renderer and input/game-loop host API
  remain future work (documented honestly in capability matrix); descriptors can
  feed future previews or exported apps.
- **Revisit:** Stage 18/19 or a dedicated UI stage can add a renderer consuming
  sprite/UI descriptors; input/randomness would need host injection for
  determinism.

## D-0039 — UI windows pack as descriptor maps and unlocking planned packs (Stage 13)

- **Context:** docs/09 lists UI windows pack; Stage 08 registered games/ui as
  planned with no toggles; Stage 13 should make both usable with tests/docs
  while keeping planned honesty for automation/SQLite.
- **Options:** (a) build full window creation in the Tauri shell; (b) provide
  deterministic window-descriptor maps (`panel`, `button`, `textInput`,
  `checkbox`) usable in all backends; (c) leave UI planned.
- **Decision:** (b). `ui` becomes ready with `panel(title, width, height)`,
  `button(label, x, y, width, height)` (non-positive sizes E6022),
  `textInput(label, value)` and `checkbox(label, checked)` (non-boolean second
  argument E6002), returning sorted map descriptors with `kind` values
  `panel`/`button`/`input`/`checkbox`. Type checkers validate `text`/`number`/
  `boolean` arguments and return `map<any>`. Registry status/stage/functions
  and `PackFlags` defaults updated; PacksPanel shows Ready switches and function
  chips for games/ui while automation/SQLite keep Stage 16 planned badges and no
  fake toggles. Tests cover pack-off E6020, helper outputs, descriptor JSON,
  Persian UI labels and axe.
- **Consequences:** Layouts can be described, serialized and tested across all
  backends today; actual native window rendering is not included and is listed
  honestly in the capability matrix. Each ready pack increases default-pack
  docs/capability surface, so docs golden was regenerated.
- **Revisit:** A future desktop UI renderer could consume panel/button/input
  descriptors inside a sandboxed preview window; automation/SQLite remain
  Stage 16 with permission/bundled-driver requirements.

## D-0040 — Copilot is offline and deterministic; cloud LLM providers deferred (Stage 14)

- **Context:** docs/21 asks for an optional AI copilot that suggests keywords,
  explains errors, generates examples and stdlib bindings, and reviews language
  design, explicitly “never required; works offline without it”; the app ships
  with strict CSP and no accounts/secrets.
- **Options:** (a) integrate a cloud LLM requiring an API key/network/CSP
  changes; (b) ship an optional offline deterministic assistant built from IR
  analysis, diagnostics, docs examples and pack metadata; (c) skip the stage.
- **Decision:** (b). `src/copilot.ts` implements pure local functions with no
  network/telemetry/keys: keyword alternatives from curated EN/FA pools filtered
  against current words; design review heuristics (unimplemented classes/async
  toggles, files/http feature vs pack mismatches, long active keywords, short
  bilingual descriptions, strict/inferred reminders) with warning/advice/tip
  severities; adaptive examples reusing `buildCookbookExamples`; keyword-correct
  runnable binding samples per enabled pack; problem-area + next-step advice for
  W/E1–E9; EN/FA intent routing and deterministic answers. `CopilotDialog`
  presents five quick actions + question box and applies changes through normal
  reducer actions (`setKeyword`, `setPlaygroundCode`, `applyFix`) so everything
  is undoable/autosaved. Problem explanations combine validation diagnostics,
  `bridge.parseProgram` and `bridge.checkTypes` (non-dynamic). Tests run every
  template's binding samples through the interpreter and cover UI flows/axe in
  EN/FA. Cloud providers are intentionally not wired; the capability matrix
  records the deferred requirements (user secret, CSP connect-src expansion,
  egress consent, provider-specific error handling).
- **Consequences:** The stage is fully usable offline on Windows with zero new
  secrets, dependencies, IPC commands or crates; privacy promise and strict CSP
  remain intact. Answers are heuristic/deterministic rather than generative;
  intent matching is keyword-based and curated pools cover the nine built-in
  keyword roles. Users who want generative AI can use external tools without
  the studio sending data anywhere.
- **Revisit:** A future opt-in “bring your own provider” stage could add
  explicit per-request consent, local-only key storage and CSP network allowance
  while keeping the offline copilot as the default.

## D-0041 — Copilot integrates as an editor-only modal over existing reducer actions (Stage 14)

- **Context:** Copilot needs beginner-friendly actions (apply keyword, insert
  code, run samples, fix issues) without duplicating editing logic or cluttering
  the already-rich editor canvas.
- **Options:** (a) permanent side panel; (b) separate command palette; (c)
  editor-only top-bar modal using existing reducer actions and bridges.
- **Decision:** (c). **Copilot** appears in the top bar when editing; the modal
  is accessible (focus trap, Escape/backdrop, Done), shows a green privacy pill,
  and never mutates state directly: keyword suggestions dispatch `setKeyword`,
  examples/binding samples dispatch `setPlaygroundCode`, fixes dispatch
  `applyFix`, so undo/redo and autosave work unchanged. Problem explanations
  reuse the existing validation, parser and type bridges; Try sample uses
  `runProgram`. Applied feedback is a non-blocking green status. Tests cover
  applying a Persian keyword into the editor, inserting an example, running a
  Core binding demo live, chat review, parse error explanation and applying an
  E1005 fix; Playwright verifies EN/FA/RTL/axe and screenshots.
- **Consequences:** No hidden editor commands or duplicate code; copilot remains
  optional and closable. It adds a modal surface consistent with Gallery,
  Preferences and Shortcuts; keyboard shortcuts pause while open.
- **Revisit:** Stage 18 advanced language features could let copilot suggest
  modules/imports; a future docs/UI pass could surface inline hints in editor
  fields.

## D-0042 — Native unboxed numeric fast path with exact dynamic fallback (Stage 15)

- **Context:** docs/14 sets a budget of native loops 50–100× Python; Stage 06
  benchmarks showed native loops at 141 ms (0.42× Node, 3.2× Python) because
  every value was boxed in `Value` and checked with `Result`. Stage 15 must
  harden performance with honest measurements and no semantic drift.
- **Options:** (a) micro-optimize boxed runtime helpers only; (b) add a separate
  unboxed numeric codegen path for a strict pure-numeric subset and fall back to
  the dynamic generator for anything else; (c) fully typed codegen across all
  values now (deferred to Stage 19).
- **Decision:** (b). `crates/syntaxia-codegen/src/fast_numeric.rs` statically
  recognises programs using only f64 numbers, `+ - *`, numeric comparisons
  `== != < <= > >=`, boolean `and/or/not`, top-level `let` (no nested lets),
  assignments to declared numeric vars, numeric `print`, `if`, `while` with
  boolean conditions, and top-level numeric functions (all paths return via
  final return or returning if/else) with numeric arguments. These emit direct
  `f64` Rust with no `Value`/`Result`, prefixed with an explicit “Fast numeric
  path” comment; division/modulo, strings, lists, maps, builtins, truthy-number
  conditions, nested lets, nested functions, unknown names/arity and any failed
  check fall back to the existing dynamic generator so errors (E8001–E8015,
  runtime errors, diagnostics) are untouched. WASM keeps the dynamic generator
  (its conformance suite still proves parity). Rust tests compare fast-path
  loop/fib outputs with the interpreter, verify fallbacks, and keep the golden
  Salam string snapshot on the dynamic path.
- **Consequences:** Loops benchmark improves from 141.42 ms to 4.18 ms (107×
  Python, 15× Node; exceeds the 50–100× budget), recursion 41.05→3.21 ms (26×
  Python), no loss to Node on any published workload; binary sizes slightly
  smaller (~362 KB). Semantic safety is preserved because unsupported constructs
  never enter the fast path. Boxed dynamic/allocation-heavy workloads remain
  slower; full typed-function codegen is Stage 19.
- **Revisit:** Stage 19 typed/unboxed functions, strings/collections fast paths
  and larger benchmarks; Stage 16/17 HTTP/file suites and Windows timings.

## D-0043 — Performance budgets enforced in CI plus windowed large-project UI (Stage 15)

- **Context:** docs/14 requires budgets (cold start <1.5s, designer smooth with
  5,000 blocks, playground <100ms, native loops 50–100× Python) and says
  regressions block the stage; CI cannot measure Windows desktop start on
  Linux, and rendering 5,000 type blocks would freeze the DOM.
- **Options:** (a) publish numbers only; (b) add explicit gates where reliably
  measurable (Linux native benchmarks, Rust/TS interpreter timings, browser
  cold-start, large-project validation/reducer/windowed DOM) and document
  unmeasured gaps honestly; (c) fake/claim Windows numbers.
- **Decision:** (b). `benchmarks/check_budgets.py` runs the honest harness
  (outputs already verified identical) and gates loops ≥50× Python, recursion
  ≥10×, strings ≥2×, json_parse ≥2×, each binary ≤2 MB; Ubuntu CI runs it on
  every push. Rust tests gate small-program median <100 ms and validation of a
  5,000-struct language <250 ms; `src/performance.test.tsx` gates browser
  interpreter <100 ms, validation <250 ms, reducer update <50 ms and verifies
  `TypesEditor` windows 5,000 structs to 40 DOM blocks then 80 after “Show
  more”. Playwright gates browser-preview interactive welcome <1.5 s. New
  `json_parse` benchmark added (native 2.80 ms vs Python 37.21/Node 53.36).
  `TypesEditor` adds localized “Showing X of Y” hint and Show more buttons per
  kind (40-block step). BENCHMARKS.md publishes the new baseline and explicitly
  lists gaps: Windows native timings, Tauri exe cold start, HTTP server/file
  IO/sorting/hash-map suites, and automated 60 fps profiling.
- **Consequences:** Regressions in loops/recursion/strings/JSON and the
  timings/DOM size fail CI instead of drifting silently; honest losses/gaps are
  documented rather than hidden. Budget thresholds are conservative relative to
  current Linux measurements to tolerate CI variance; cold-start test retries
  once on CI. Windowed list keeps large custom-type languages responsive while
  showing everything on demand.
- **Revisit:** Stage 16/17 release and Stage 19 extreme performance will add
  Windows measurements, larger suites and possibly full virtualization if
  profiling shows a need.

## D-0044 — Defense-in-depth sandbox path rules and consent-gated supply-chain scans (Stage 16)

- **Context:** docs/15 requires sandboxed playgrounds/packages, permission
  prompts and supply-chain checks; Stage 04 already had a relative-path +
  canonical-root sandbox and Stage 11 static package scanning, but hostile
  names/paths, Trojan Source bidi controls and gallery imports needed hardening.
- **Options:** (a) rely on canonicalization alone; (b) add explicit cross-platform
  path-name/prefix rules, symlink tests, hidden bidi control detection across
  packages and gallery bundles, all behind existing explicit consent/validation
  gates; (c) integrate external AV/signing services (network/accounts).
- **Decision:** (b). `SandboxHost::resolve_relative` rejects empty/whitespace
  paths, NUL, colon (NTFS ADS/drive), leading `/` or `\\`, non-Normal path
  components, and Windows reserved device names (CON/PRN/AUX/NUL/COM1–9/
  LPT1–9, case-insensitive, with extensions) while still allowing Unicode/
  Persian filenames; canonical-root checks block symlink escapes for reads and
  symlinked targets/parents for writes; 1 MB limits enforced. `tests/security.rs`
  verifies traversal, absolute/UNC/drive/ADS/NUL/reserved names, outside files
  untouched, symlink file/dir escapes, default permission denial, size
  boundaries, network unavailability and Persian names. `scan_package` (Rust +
  TS mirror) adds `W1103` for hidden bidirectional control characters
  (U+061C/200E/200F/202A–202E/2066–2069) in source/example/names/descriptions/
  author/function metadata; Persian ZWNJ (U+200C) and emoji ZWJ (U+200D) are
  explicitly allowed. Both W1101 and W1103 block installs unless the user ticks
  the explicit review checkbox (distinct label for hidden controls), with
  edge-bidi fixtures blocking/allowing. Gallery bundle import rejects any entry
  JSON containing bidi controls before parse/validation; imported state is
  re-validated on load. No network/accounts/signing keys introduced; limits
  (no package signatures/AV, style-src unsafe-inline for React, no signed
  updates yet) are documented in docs/security.md.
- **Consequences:** Stronger cross-platform sandbox and Trojan Source defenses
  with deterministic, testable behavior and no new dependencies/secrets; users
  still explicitly consent to risky packages and runtime permission prompts
  remain. Static scans are review aids, not proofs.
- **Revisit:** Stage 17 release signing/auto-update keys (owner-provided) and
  Stage 19 performance of scans; future package signatures need key management.

## D-0045 — Machine-enforced CSP, capabilities and secret hygiene in CI (Stage 16)

- **Context:** Security promises in docs/configs can silently regress; CI should
  enforce the Tauri CSP, minimal capabilities, offline built assets and absence
  of tracked secrets.
- **Options:** (a) manual review only; (b) add `scripts/security_checks.py` in
  Ubuntu CI; (c) add external security SaaS scanners (network/accounts).
- **Decision:** (b). `scripts/security_checks.py` parses
  `src-tauri/tauri.conf.json` and fails unless `default-src 'self'`,
  `script-src 'self'` only, no `'unsafe-eval'`, `object-src/base-uri/frame-src/
  worker-src 'none'`, connect-src limited to `'self'`, `ipc:`,
  `http://ipc.localhost` (devCsp only localhost dev origins);
  `capabilities/default.json` permissions must equal `["core:default"]` with no
  shell/fs/http/dialog/process/clipboard/global-shortcut entries; built
  `dist/index.html` and `dist/embed.html` must have no remote scripts/styles,
  frames/objects or inline script bodies; tracked text files are scanned for
  private key blocks and GitHub/AWS/OpenAI-style tokens; tracked `.env` files
  fail. The production CSP was hardened with the extra none/self directives
  (keeping `style-src 'unsafe-inline'` only for React inline style props; WASM
  widget stays outside the Tauri webview). CI runs the script after
  `npm run build`.
- **Consequences:** Policy regressions fail CI immediately; no external
  services/secrets; developer feedback is explicit PASS/FAIL per rule. The
  script is a static guard—not a penetration test—and Windows clean-VM manual
  security walkthrough/artifact signing remain Stage 17 release evidence.
- **Revisit:** Stage 17 release signing verification and any future HTTP or
  provider integrations must update CSP/capabilities and these checks consciously.

## D-0046 — Deterministic release manifest and versioned artifacts generated in Windows CI (Stage 17)

- **Context:** docs/20 requires NSIS installer, WebView2 handling, Windows CI
  builds and EN/FA release notes; release artifacts need integrity metadata and
  must not depend on secrets or non-deterministic tooling.
- **Options:** (a) rely on raw uploaded exe/installer without checksums/names;
  (b) add a Node release script (Node already set up on Windows CI) that
  verifies version consistency, copies bilingual notes/license/security file and
  writes `SHA256SUMS.txt` + `release-manifest.json` with versioned artifact
  names; (c) use a third-party release service/CLI needing tokens.
- **Decision:** (b). `scripts/build_release_manifest.mjs` reads
  `package.json` + `src-tauri/tauri.conf.json`, fails on version mismatch or
  missing/empty exe artifacts, copies `docs/releases/<version>.{en,fa}.md`,
  `LICENSE`, `SECURITY.md`, recursively hashes files with SHA-256 and writes
  `SHA256SUMS.txt` and `release-manifest.json` (name, version, commit, builtAt,
  platform, requirements, signing `codeSigned:false` note + file bytes/hashes).
  The Windows CI Collect step names outputs
  `syntaxia-studio_<version>_x64.exe` and `..._x64-setup.exe` and fails if the
  NSIS installer is missing; the metadata step runs on every Windows build and
  everything uploads as `windows-app`. `workflow_dispatch` allows manual builds.
  WebView2 relies on Tauri's default `downloadBootstrapper` (Windows 10/11 ship
  WebView2; no bundled runtime bloat). `src/release.test.ts` exercises temp
  directories including nested files, notes/license copying, checksum lines and
  friendly failures.
- **Consequences:** Artifacts are versioned, hash-verifiable and documented in
  EN/FA without new dependencies/secrets; CI logs list file hashes. Static notes
  are matched to version; signing/updater remain owner-only steps.
- **Revisit:** Stage 17 signing/updater (owner keys), GitHub Release publishing,
  and clean-VM manual evidence before public distribution.

## D-0047 — Honest unsigned public artifacts; signing and auto-update documented as owner-only (Stage 17)

- **Context:** docs/20 lists code signing and auto-update; both require
  certificate/private keys, publisher accounts and hosted endpoints, which are
  secrets/accounts the repo cannot contain and the user asked to stop only on a
  real blocker/secrets. Signing with self-signed certs or shipping broken
  updater config would be misleading/insecure.
- **Options:** (a) fake/self-sign and claim signed; (b) generate unsigned
  artifacts with clear manifest signing status, provide complete owner-run
  signing/updater path + verification checklist, and leave auto-update disabled
  until keys/endpoint exist; (c) block the stage waiting for certificates.
- **Decision:** (b). `release-manifest.json` records `signing.codeSigned=false`
  and note; release notes EN/FA and README/FA state unsigned/auto-update-off
  clearly. `docs/RELEASE-CHECKLIST.md` documents verifying SHA256 with
  `Get-FileHash`, owner-only Authenticode signing via GitHub secrets + Tauri
  `bundle.windows.certificateThumbprint`/digest/timestamp or custom signing,
  verified with `Get-AuthenticodeSignature`; future updater path using
  `tauri-plugin-updater` with offline keypair stored only in GitHub secrets
  (`TAURI_SIGNING_PRIVATE_KEY[_PASSWORD]`), HTTPS `latest.json`, and N→N+1 VM
  update test; GitHub Release creation remains explicit owner action. An
  18-step Windows 10/11 clean-VM walkthrough template records exact verification
  steps; honest status notes automated CI is green on windows-latest but
  interactive Win10/11 evidence is pending owner hardware.
- **Consequences:** No secrets in repo, no false security claims; users can
  verify integrity via hashes/manifest; release process is auditable and ready
  for owner signing/inspection. Manual clean-VM walkthrough remains a tracked
  release gate before public distribution.
- **Revisit:** When owner supplies certificate/updater secrets and runs
  checklist, flip `codeSigned` truthfully (computed/verified, not hardcoded),
  enable updater, publish release; add signed artifact verification to release
  CI if desired.

## D-0048 — Mutable list/map index assignment with three-backend parity (Stage 18)

- **Context:** Capability matrix previously listed “lists/maps read-only indexing”
  as a missing execution feature; docs require advanced language features with
  tests/docs and no weakening of earlier stages or backend parity.
- **Options:** (a) add collection mutation builtins (push/set) only in the
  interpreter; (b) add `name[index] = value` statements to grammar/AST with
  in-place mutation semantics across Rust/TS parsers, interpreters, type
  checkers, native codegen runtime and WASM; (c) implement a full class/closure
  runtime in one stage.
- **Decision:** (b). New `Statement::IndexAssign { name, index, value }` (TS
  `indexAssign`). Parsers recognize identifier followed by `[`, parse index,
  require `]`/`=` with friendly E5005 diagnostics and respect the assignment
  operator flag. Semantics: lists require finite whole indices `0 <= i < len`
  (E6012 same friendly message/hint as out-of-range reads, E6002 bad index type)
  and replace in place without resizing; maps require text keys (E6002) and
  insert/overwrite; scalar/text targets produce E6002 “Only lists and maps can
  be updated by index.”; unknown variables E6001 (runtime/codegen) or E7004
  (type checker). Type checkers enforce list/map element types (E7008,
  E7020 index/key type, E7021 non-collection target). Native/WASM runtime adds
  `value_index_set(&mut Value, &Value, Value)`; generated code calls it after
  checking declaration (E8007); the numeric fast path refuses IndexAssign and
  falls back to dynamic runtime. Evaluation order is index then value; errors
  leave existing data unchanged. Parser/interpreter/type fixtures and a
  three-way conformance program lock Rust, TS mirror, native exe and WASM.
- **Consequences:** Real in-place collections are usable everywhere (maps can
  grow with new keys) while preserving deterministic sorted BTreeMap display,
  existing error codes/messages and backend byte-identical outputs; golden
  runtime template regenerated. No closures/classes were introduced in this
  change.
- **Revisit:** Stage 19 can optimize collection updates/typed hot loops; classes,
  closures, generic custom types and flow narrowing remain separately tracked.

## D-0049 — Advanced scope boundary: ship index assignment, keep unimplemented features honest (Stage 18)

- **Context:** Stage 18 must deliver “Advanced Language Features” without
  weakening earlier gates; adding full classes/async runtime objects, closures,
  generic custom types, flow narrowing and localized builtin aliases in one
  stage would be a large, risky rewrite across four backends and the designer.
- **Options:** (a) claim partial features or leave `classes`/`async` toggles
  silently doing nothing; (b) implement one complete cross-backend advanced
  feature (mutable collections) with tests/docs and explicitly document the
  remaining scope as deferred, keeping validation/copilot honesty; (c) rush
  incomplete class/closure runtime.
- **Decision:** (b). Index assignment is complete and parity-tested; the
  capability matrix, README/FA, docs/advanced-features.md and copilot design
  review continue to state honestly that class/async runtime objects, generic
  custom types, first-class closures/anonymous functions, flow-sensitive
  narrowing and Persian builtin aliases are not implemented. Existing copilot
  `reviewDesign` already warns when `classes`/`async` toggles are on, and
  capability matrix rows were updated to show list/map mutation as supported
  while keeping the remaining gaps explicit. No fake controls or silent drops
  were added; no new IPC/UI strings were required (parser diagnostics are
  bilingual from Rust/TS parsers).
- **Consequences:** Users get a safe, useful advanced feature today across all
  backends, with clear expectations about the rest; no half-working runtime
  objects. Tests grew to 286 Vitest (fixture loops) plus new Rust parser/
  interpreter/type/codegen conformance coverage; E2E/axe suite unchanged and
  green.
- **Revisit:** Future stages can implement classes/closures with dedicated
  design, or trim unimplemented feature toggles from the designer if they stay
  deferred; Stage 19 extreme performance will revisit typed/unboxed function
  results and larger benchmarks.

## D-0050 — Extreme benchmark scaling, tightened regression gates and temp-evaluation fix (Stage 19)

- **Context:** Stage 15 budgets measured small workloads where process startup
  dominates; Stage 19 (“Extreme Performance”) should stress native output more
  heavily, keep honest methodology and catch regressions, without changing
  language semantics for benchmark gains.
- **Options:** (a) cherry-pick microbenchmarks or alter algorithms (e.g.,
  memoize fib) to inflate ratios; (b) scale workloads substantially, add a
  mutable-collections benchmark, tighten CI gates conservatively and fix issues
  the benchmarks expose; (c) add risky typed/boxed rewrites.
- **Decision:** (b). Workloads scaled: loops 5M, recursion fib(32), 10k string
  appends, 2,000 JSON parses, plus `list_update` (5,000 indexed list writes).
  Final Linux medians: loops 132.5× Python / 8.0× Node; recursion 31.8× / 5.1×;
  strings 2.3× / 3.3×; JSON 4.3× / 5.1×; list updates 1.4× / 2.5×, with raw
  outputs verified identical. CI gates (`benchmarks/check_budgets.py`): loops
  ≥75× Python, recursion ≥20×, strings ≥1.2×, json_parse ≥1.25×, list_update
  ≥0.75×, binaries ≤2 MB — deliberately below medians for CI variance. The new
  list benchmark exposed generated-code borrow error for `xs[k] = xs[k] + 1`:
  `translate_statement` now emits scoped temporaries (`__index_value`,
  `__new_value`) before `value_index_set(&mut ident, …)`; conformance case adds
  self-referential update to lock interpreter/native/WASM parity. Historical
  Stage 15 and Stage 06 tables stay in BENCHMARKS.md; honest gaps (O(n²) string
  concat dynamic path, boxed list updates 1.4× Python, Windows timings pending
  owner hardware, HTTP/file/sort/map suites not shipped) are published.
- **Consequences:** Stronger stress evidence and tighter regression protection
  without semantic tricks or unverified Windows claims; benchmark suite runtime
  grows slightly (Python-side ~seconds) but remains fast in CI. Numbers are
  Linux dev-sandbox only and labelled as such.
- **Revisit:** Future typed-list/string-builder codegen and Windows benchmark
  runs on release hardware; add sort/hash-map suites if collections grow.

## D-0051 — Project completion boundary: 20/20 stages shipped with explicit residual gaps (Stage 19)

- **Context:** Continuous autonomous build required completing all 20 stages
  (00–19) with every stage ending in green Ubuntu + Windows CI; final reporting
  must be honest about residual limits and owner-only release steps.
- **Options:** (a) declare everything done and hide gaps; (b) mark project
  complete at stage 19 with comprehensive verification evidence, explicit
  deferred features and owner checklists; (c) continue indefinitely polishing.
- **Decision:** (b). All stages 00–19 are marked complete with green CI
  evidence, stage reports, screenshots, tests (286 Vitest, 32 Playwright flows,
  eight Rust crates, budgets, security checks) and honest capability matrix.
  Residual gaps are explicitly owned and documented: classes/async runtime
  objects, generic custom types, closures, flow narrowing, Persian builtin
  aliases, live canvas/window renderers, boxed collection/string performance
  beyond current wins, HTTP/real networking, hosted gallery/signing, cloud AI
  providers, and owner-only release steps (Authenticode signing, auto-update
  keys/endpoint, fresh Windows 10/11 clean-VM manual walkthrough). The release
  checklist, SECURITY.md and docs/advanced-features.md remain the entry points.
- **Consequences:** The repository is in a releasable, fully tested state with
  repeatable CI artifacts and no hidden claims; owners can pick up deferred
  features or signing without reverse-engineering. Project stops here as all
  requested stages are complete; further work is new scope.
- **Revisit:** Owner-run Stage 17 release checklist + signing/updater, future
  advanced language features/performance stages, and localization of builtin
  aliases.


## D-0052 — v5 radical-clean one-screen shell, legacy workspace lazy behind stored flag (Stages 51–56)

- **Context:** Owner tested v4.0.0: UI extremely messy/cluttered; brain hangs.
  Census measured 4,972px-tall editor, 50 visible buttons, 8 panels and 12%
  canvas at 1280×800. All 48 fewer-feature surfaces still had to stay reachable
  (no silent drops) and existing tests/e2e needed a regression path.
- **Options:** (a) tweak v4 CSS/margins; (b) delete v4 power features; (c) add
  a new one-screen v5 shell (home 3 cards + canvas ≥80% + one floating panel)
  while moving every v4 feature behind one lazy Advanced vault + Ctrl+K palette;
  keep the old expert workspace lazily for the stored advanced flag and old
  tests.
- **Decision:** (c). v5 default is `src/v5/V5App.tsx` + `V5Editor` + `V5Guided`
  + lazy `V5Advanced`; `src/App.tsx` routes `advanced=false` (default) to v5
  and only the explicit stored expert flag to lazy `LegacyApp`. All v4
  components stay reachable inside Advanced or palette; no feature deleted.
  `V5_REACHABILITY` maps 48/48 inventory items; `v5Text.ts` holds bilingual plain
  strings checked for key parity/jargon.
- **Consequences:** Main JS is ~305 KB raw / 88 KB gzip (down from 397 KB);
  first paint is one calm screen; expert paths lazy-load; existing project files
  open unchanged. Old tests that asserted old beginner copy were updated to v5;
  old expert-workspace tests stay green behind the flag.
- **Revisit:** After an owner Windows walkthrough confirms beginners succeed,
  the legacy flag/workspace can eventually be split into a separate “Pro”
  surface or retired.

## D-0053 — v5 performance budgets: cold start <1.5 s, renderer heap and PSS measured honestly (Stage 57)

- **Context:** v5 plan budgets: cold start <1.5 s on weak laptop, idle RAM
  <250 MB, interaction <50 ms, bundle not increased. v4 `perf-budgets.json` had
  coldStartMs 500 and homeIdleHeapMb 10 from the static v4 bundle; v5 lazy shell
  measured median 133 ms cold (worst 499), 10.8 MB renderer heap, 228.1 MB
  Chromium process-tree PSS.
- **Options:** (a) hide the 1.1 MB heap difference; (b) fail CI forever on old
  500 ms/10 MB gates; (c) update gates to the v5 plan (1500 ms, 16 MB heap) and
  publish real measurements + method/caveats in `docs/103-v5-perf.md`/JSON,
  including summed RSS overcount and Windows-WebView2 measurement gap.
- **Decision:** (c). Scripts `v5_perf.mjs` records real numbers; e2e v5
  acceptance asserts cold start <1.5 s; `check_v4_perf.mjs` still enforces
  JS/gzip/chunk budgets. No new runtime dependency was added.
- **Consequences:** Gates are honest and reproducible; heap +0.8 MB is explained
  by v5 shell strings/UI while total initial payload still dropped ~69 KB vs v4.
- **Revisit:** Windows Tauri WebView2 process RAM on clean Windows 10/11 VM;
  replace browser PSS proxy with task-manager/ETW measurement on owner hardware.

## D-0054 — Design System 4.0 token scale scoped to v5/v6 surfaces (Stage 61)

- **Context:** v6 requires one spacious scale (spacing 4/8/12/16/24/32/48,
  type 12/14/16/20/28/40, radius 12/16/20/28+pill, 3 elevations, new semantic
  colours and 8 colour-blind-checked block colours). Changing the root
  `--text-*` / `--radius-*` / `--space-*` values would also restyle the stored
  legacy v4 expert workspace and invalidate 32+ committed Playwright visual
  snapshots unrelated to v6.
- **Options:** (a) change root tokens and regenerate all v4 snapshots
  (risk of hiding legacy regressions, large noisy diff); (b) duplicate all v5
  CSS in a new stylesheet (maintenance debt); (c) keep legacy root values for
  the lazily reachable legacy surface and declare the canonical 4.0 scale
  inside `.v5-app`, keeping one source of truth in `tokens.css`/`tokens.ts`
  with lint/test coverage.
- **Decision:** (c). New semantic colours are additive at `:root`; canonical
  spacing/type/radius/shadow/motion tokens are declared in the `.v5-app` block
  in `tokens.css` and validated by `tokens.test.ts` + token lint. v5/v6
  components and the lazy `/?kit=1` sheet consume only those tokens.
- **Consequences:** legacy v4 visual baselines stay green; v6 surfaces adopt
  the spacious scale; lint rejects magic spacing/radius/font-size values in
  `v5.css` and `v6/kit.css`. Main JS +3.5 KB for the lazy kit import wiring
  (KitPage is a separate 9.8 KB JS / 11.1 KB CSS chunk), still well inside
  bundle budgets.
- **Revisit:** when the legacy flag/workspace is retired (post-v6), collapse
  the `.v5-app` override into `:root` and delete the legacy scale.

## D-0055 — v6 stage 60 baseline budgets locked with honest failing proxies (Stage 60)

- **Context:** v6 plan §6 introduces new gates (canvas ≥88%, ≤3 primary
  actions, home→studio <300 ms, search <16 ms/keystroke, drag frame p95
  ≤16.7 ms under 4× throttle). Stage 60 measured v5: canvas 90.6–92.5%,
  primary max 3, cold start 119 ms median, run 278 ms, but home→studio 500 ms,
  palette DOM proxy 27.3 ms and frame p95 61–100 ms failed.
- **Options:** (a) hide failing proxies until stage 67; (b) lock tight gates
  immediately and leave main red; (c) lock measurable passing gates now
  (canvas ≥88%, primary ≤3, jargon 0, cold start <1.5 s, bundle budgets,
  search pure-function <16 ms) and record failing proxies honestly in
  `docs/perf-budgets.json`/`docs/112-v6-audit.md` as stage 62/63/67 work.
- **Decision:** (c). `e2e/v6-census.spec.ts` gates canvas/primary/jargon/panel
  invariants; `v6Bench.test.ts` gates search function latency; failing
  browser DOM/frame proxies stay recorded with owners (stage 62/63/67), not
  weakened or fabricated.
- **Consequences:** main stays green; later stages diff against truth.
- **Revisit:** tighten home→studio/search/frame gates in CI once stages 62/63/67
  land their fixes.

## D-0056 — Motion foundation: in-app reduce toggle, adaptive fade fallback, honest frame-budget measurement (Stage 63)

- **Context:** v6 plan §5 requires motion tokens 120/200/320 ms,
  transform/opacity only, reduced-motion honoured both via OS media query and
  an in-app Advanced toggle, FPS degrade on weak GPUs, hidden-window pause,
  and p95 ≤16.7 ms under 4× CPU throttle. Stage 60 measured paint-heavy
  transitions and frame p95 far above budget on the 2-core build box.
- **Options:** (a) keep paint transitions and claim animations; (b) disable
  motion globally on weak systems; (c) rewrite default transitions to
  transform/opacity with token durations, add an explicit Reduced-motion
  toggle + adaptive lite mode that only samples frames around interactions,
  pause animations/timers when hidden, and measure frames in-page (rAF) while
  recording honest numbers including where the shared 2-core box still drops
  frames.
- **Decision:** (c). `src/v6/motion.ts` owns preference/visibility/adaptive
  logic; guards in `src/v6/motion.test.ts` + `catalog.test.ts`; celebration
  and mascot moved into the guided success step (main JS +15.2 KB raw /
  +4.4 KB gzip, still within budgets). In-page throttled traces show 0
  animation-attributable long tasks; p50 ~16.7 ms, p95 18.8–33.4 ms on the
  2-core shared box, so p95 gate stays recorded honestly for stage 67/CI
  runner re-measurement (not faked).
- **Consequences:** no paint-heavy transitions remain in default v5/kit CSS;
  reduced-motion guided path passes fa+en; hidden tabs pause animations and
  toast timers; adaptive degrade never overrides `prefers-reduced-motion`.
- **Revisit:** re-run frame traces on GitHub Actions Ubuntu runner and tighten
  the CI gate in stage 67; panel close reverse fade can be added if a stable
  exit-presence hook is worth the complexity.

## D-0057 — 10k-block programs use a lightweight virtual window (Stage 64)

- **Context:** stage 64 requires 10,000-block programs to stay draggable with
  a transform-only ghost and responsive tray/search, but rendering 10k React
  block nodes with per-block buttons is slow on weak laptops.
- **Options:** (a) render all blocks (simple, violates budget); (b) add a
  third-party virtual list dependency (new heavy dependency, layout risk);
  (c) keep the existing flex column for ≤120 blocks and virtualise above that
  with a fixed 64px estimate, 5-block overscan and top/bottom spacers,
  measuring viewport height from `window.innerHeight`.
- **Decision:** (c). `V5Editor` renders all blocks for normal beginner
  programs (unchanged DOM), and switches to the windowed slice only when
  `blocks.length > 120`; structural edits still operate on the full model and
  autosave writes the complete block list. Tested with a 10k fixture in
  `e2e/v6-blocks.spec.ts`.
- **Consequences:** no new dependency; 10k DOM blocks capped at ≤120 nodes;
  estimated row height can be slightly off for variable block editors, but the
  window overscan covers the inspector/editing flow and the test verifies
  edge drops and persistence.
- **Revisit:** replace the estimate with measured row heights if block heights
  diverge significantly in stage 66.

## D-0058 — v7 side rail follows logical direction and mirrors in RTL (Stage 70)

- **Context:** Plan §3.1 asks whether the slim left/right icon rail should
  mirror with `dir` for Persian or stay fixed on the right. Amin's phrase
  "right bar" described the LTR screenshot; the invariant is one slim rail.
- **Options:** (a) keep the rail physically on one side in both languages;
  (b) mirror with logical properties so it sits on the inline-end edge in both
  LTR and RTL; (c) omit the rail in RTL.
- **Decision:** (b). Every other part of Syntaxia mirrors with `dir`; a fixed
  physical side in RTL would be the only asymmetric element on screen. No
  user feedback in the repo contradicts mirroring; stage 72 implements a
  logical inline-end rail (`inset-inline-end`).
- **Consequences:** LTR shows the rail on the right as Amin described; RTL
  shows it on the left, consistently with the rest of the UI. Geometry tests
  run both languages.
- **Revisit:** if Persian user testing shows people expect a fixed right rail,
  change one logical property and record the evidence.

## D-0059 — Slim top bar keeps compact history/overflow controls with real labels (Stage 72)

- **Context:** Stage 72 asks for a ≤44px top bar with project name, save state,
  Run and a quiet overflow. Existing flows and tests also rely on undo/redo
  and the Advanced trigger being reachable from the top bar.
- **Decision:** shrink the top bar to 44px, make undo/redo compact glyph
  buttons with sr-only + aria-label text and shortcut tooltips, and render the
  overflow as a quiet `⋯` button whose accessible name stays “Advanced” while
  its tooltip says “More tools”. Nothing is deleted; depth stays reachable.
- **Consequences:** canvas grows from 90.6% to ≥93.1%; keyboard and screen
  reader names stay stable; old shortcuts work unchanged.
- **Revisit:** if user testing finds the top bar still busy, fold undo/redo
  into the overflow menu with one extra step.

## D-0060 — v7 ships silent; no new sound layer (Stage 74)

- **Context:** Plan §4.5 allows sound only if default-off, mute-first and tiny
  synthesized ticks never needed to understand state. Syntaxia already has an
  optional off-by-default sound preference from v5 and a silent default.
- **Decision:** ship v7 silent. No new sound synthesis or assets are added;
  the existing sound toggle stays off by default and never carries meaning.
- **Consequences:** one fewer weak-system and accessibility risk; nothing to
  explain in onboarding; sound remains an opt-in experimental toggle only.
- **Revisit:** only with user demand and a tiny WebAudio tick design under
  5 KB with a mute-first test.
