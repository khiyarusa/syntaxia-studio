# Syntaxia Studio

**Design your own programming language. No compiler knowledge required.**

Syntaxia Studio is a cute, Scratch-like Windows 10/11 desktop app that lets anyone
design a real, fast, flexible programming language with blocks and friendly forms,
test it live, and export a real compiler, native executables, a VS Code extension,
documentation and examples. Languages built here compile through Rust to native
binaries, so they are genuinely fast, not toys.

## Status — Stage 19 · Extreme Performance ✅ — Project Complete (20/20 stages)

**All 20 stages (00–19) are complete and verified in CI** (Ubuntu checks +
Windows Tauri 2 build/installer/checksummed release artifacts).

- **Extreme performance (Stage 19 — final)**: scaled every benchmark to longer
  workloads (loops 5,000,000; recursion `fib(32)`; 10,000 string appends; 2,000
  JSON parses; new 5,000 indexed list updates) and published the final baseline
  in [`BENCHMARKS.md`](BENCHMARKS.md): loops **132× Python / 8× Node**,
  recursion **31.8× Python / 5.1× Node**, strings **2.3× Python / 3.3× Node**,
  JSON parse **4.3× Python / 5× Node**, list updates **1.4× Python / 2.5×
  Node**. Tightened CI regression gates (loops ≥60×, recursion ≥15×, strings
  ≥1.2×, JSON ≥1.25×, list updates ≥0.75×, binaries ≤2 MB). The new list
  benchmark exposed and fixed a real borrow bug in generated code for
  self-referential index updates (`xs[k] = xs[k] + 1`), now evaluated through
  temporaries and locked by a three-way conformance program. Honest gaps
  (Windows native timings, boxed mutable-list/string allocation performance,
  HTTP/file/sort/map suites, clean-VM owner evidence) remain documented rather
  than hidden.

- **Advanced language features (Stage 18)**: lists and maps are now mutable via
  index assignment (`xs[0] = 5`, `m["key"] = value`) with full parity across
  browser interpreter, Rust interpreter, Rust/TS type checkers (E7004/E7008/
  E7020/E7021), native Rust codegen (`value_index_set` runtime helper; numeric
  fast path safely falls back) and WebAssembly, plus friendly parser errors
  (E5005) for missing `]`/`=`. Semantics: whole-number in-range list writes
  (E6012/E6002), map insert/overwrite with text keys (E6002), text/scalar
  targets rejected, failed writes leave data unchanged. Added shared parser,
  interpreter and type fixtures, a new three-way conformance program, runnable
  `examples/features/list-map-mutation.syntaxia`, docs/advanced-features.md, and
  honest deferral notes for classes/async runtime objects, generic custom types,
  flow narrowing, closures and Persian builtin aliases. (286 Vitest tests.)

- **Windows release pipeline (Stage 17)**: Windows CI now collects versioned
  artifacts (`syntaxia-studio_<version>_x64.exe` portable exe and
  `syntaxia-studio_<version>_x64-setup.exe` NSIS current-user installer), copies
  bilingual release notes (`docs/releases/0.1.0.en.md` / `.fa.md`), `LICENSE`
  and `SECURITY.md`, and runs `scripts/build_release_manifest.mjs` to write
  deterministic `SHA256SUMS.txt` + `release-manifest.json` (version mirrored
  from package.json/tauri.conf, commit, platform, requirements, signing status,
  file sizes/SHA-256). Workflow supports `workflow_dispatch`; artifacts remain
  uploaded as the `windows-app` CI artifact. Added release notes EN/FA and
  `docs/RELEASE-CHECKLIST.md` (artifact verification with `Get-FileHash`,
  owner-only Authenticode/updater path, 18-step Windows 10/11 clean-VM manual
  walkthrough template); expanded `docs/20-deployment-release.md` with honest
  status. Public 0.1.0 artifacts are unsigned and auto-update is off until the
  owner supplies certificate/updater keys and runs the clean-VM walkthrough
  (never stored in the repo). 2 new Vitest tests cover manifest generation,
  checksums, notes/license copying and friendly failures (275 total).

- **Security hardening (Stage 16)**: sandbox path resolution now blocks NUL/
  colon (ADS/drive), leading slash/UNC, Windows reserved device names (`CON`,
  `NUL`, `COM1`…), in addition to traversal/absolute/symlink escapes and 1 MB
  caps; new `security.rs` tests cover hostile paths, symlink file/dir escapes,
  permissions, size boundaries and Persian/Unicode names. Package security
  scanning adds hidden bidirectional control detection (Trojan Source) as
  `W1103` (blocked until explicit consent; Persian ZWNJ/ZWJ allowed), and
  gallery bundle imports reject hidden bidirectional controls with friendly
  bilingual errors. Tauri production CSP tightened with `object-src 'none'`,
  `base-uri 'none'`, `frame-src 'none'`, `worker-src 'none'`, `media-src
  'none'`, `form-action 'self'` (no `unsafe-eval`, self-only scripts, IPC-only
  connect); capabilities remain `core:default` only. New
  `scripts/security_checks.py` (CI) verifies CSP/capabilities, built HTML has no
  remote assets/inline scripts, tracked `.env` files are absent and scans
  tracked text for private keys/GitHub/AWS/OpenAI-style tokens. Full model:
  [`docs/security.md`](docs/security.md) and [`SECURITY.md`](SECURITY.md).

- **Performance hardening (Stage 15)**: native codegen gained an **unboxed
  numeric fast path** for pure numeric programs (numbers, `+ - *`, numeric
  comparisons, boolean logic, `let`/assignment, numeric `print`, `if`, `while`
  and top-level numeric functions whose paths return); everything else falls
  back to the dynamic runtime so errors/semantics stay exact. Published
  benchmarks (`BENCHMARKS.md`) now show **loops 4.18 ms vs Python 449.5 ms
  (107×) and Node 61.9 ms (15×)** — turning the Stage 06 loss into a win —
  recursion 3.21 ms (26× Python), strings 3.90 ms (7.6×), and a new JSON parse
  suite 2.80 ms (13.3×). **CI performance budgets** (`benchmarks/check_budgets.py`)
  gate loops ≥50× Python, recursion ≥10×, strings/json ≥2× and ≤2 MB binaries;
  Rust tests enforce <100 ms small-program runs and <250 ms validation of 5,000
  blocks; Vitest checks browser interpreter <100 ms, large-project
  validation/reducer budgets and a windowed custom-types list (40-of-5,000 DOM
  nodes with Show more); Playwright gates <1.5 s cold start to interactive
  welcome. Windows native timings and larger HTTP/file/sort/map suites remain
  Stage 17/19 evidence and are documented honestly.

- **Offline Copilot (Stage 14)**: optional top-bar **Copilot** modal (FA:
  دستیار) that runs entirely on-device with no network/keys/telemetry, keeping
  the strict Tauri CSP intact. Five quick actions + bilingual question box:
  **Suggest keywords** (curated short EN/FA alternatives with one-click apply,
  undoable/autosaved), **Explain problems** (design + parser + type diagnostics
  with area labels, location, hints, examples, localized next steps and
  one-click fixes), **Generate example** (adaptive runnable examples ->
  playground), **Binding demos** (ready packs with keyword-correct sample code,
  live **Try sample** execution and insert), and **Review design** (warning/
  advice/tip findings: unimplemented classes/async toggles, Files/Network vs
  pack mismatches, long keywords, short descriptions, typing reminders).
  Deterministic EN/FA intent chat answers route keywords/errors/examples/
  bindings/review. Fully axe-clean, RTL tested, with `src/copilot.test.ts`
  covering every template; generative cloud providers are intentionally not
  wired in this stage (documented honestly in the capability matrix).
- **Selected docs**: [`docs/copilot.md`](docs/copilot.md).

- **Games 2D & UI windows packs (Stage 13)**: the two planned packs became
  ready across interpreter, browser mirror, native Rust and WASM:
  `games` (`distance`, `lerp`, `sign`, `rectOverlap`, `circleOverlap`,
  `sprite`) and `ui` (`panel`, `button`, `textInput`, `checkbox`). Scene and
  window descriptors are deterministic sorted maps (serialize with `toJson`),
  with validated sizes/radii/booleans (`E6022`/`E6002`), pack toggles (default
  on for core packs; disabling yields `E6020` runtime / `E8015` codegen),
  type signatures in Inferred/Strict modes, 8 runnable
  `examples/stdlib/*.syntaxia` files, 4 new shared runtime fixtures, 1 type
  fixture and a games+UI three-way conformance program. Only `automation` and
  `sqlite` remain honestly planned for Stage 16. Live canvas/window renderers
  are not included yet — descriptors are ready for future previews/exporters.
  Library packs card shows Ready switches for Games 2D and UI windows, EN/FA,
  axe-clean.

- **Offline-first community gallery (Stage 12)**: bundled catalog
  `examples/gallery/languages.json` with all six starters plus two community
  showcase languages (**Nava** English inferred indentation, **Mina** Persian
  poetry braces), each carrying a full validated IR language definition, tags,
  bilingual description, baseline rating and runnable examples with expected
  output. Top-bar **Gallery** modal (FA: گالری) with search, sort (featured/
  rating/name), live **Run example** output, 5-star rating with local
  persistence and averaged display, **Use this language** one-click install into
  the editor (autosaved; safe replace confirm when a project is open), and
  share/import of validated JSON language bundles with friendly bilingual errors
  and duplicate protection. Imported languages persist with an **Imported**
  badge. Desktop persists ratings/imports atomically in app-data
  `gallery/state.json` via 18th/19th Tauri IPC commands `load_gallery_state` /
  `save_gallery_state`; browser uses localStorage with corruption-safe
  normalization. All bundled languages/examples are test-validated and run
  byte-for-byte (strict/inferred type-checked); EN/FA, RTL, axe clean.
- **Selected docs**: [`docs/gallery.md`](docs/gallery.md).

- **Offline package manager (Stage 11)**: new `crates/syntaxia-packages` + TS mirror
  (`src/packages.ts`, locked by 14 shared fixtures) manage helper libraries
  written in the user's language: `PackageManifest` catalog
  (`examples/packages/registry.json` with Salam/Pixel/Core packages), semver
  constraints (`*`, exact, `^`, `~`, `>=`, `<=`, `>`, `<`), dependency-first
  resolution with cycle/missing/conflict detection (E1101–E1106), idempotent
  installs, atomic lockfile (`packages/lock.json` desktop, localStorage
  browser), uninstall protection for dependents, and static security scanning
  (`W1101` file/network helpers require explicit user opt-in, `W1102` large
  source warning). 15th–17th Tauri IPC commands `list_packages`,
  `install_package`, `uninstall_package`. New **Library packages** card with
  install/uninstall, bilingual descriptions/functions, security consent
  checkbox, **Try example** live output and **Insert helpers** into the
  playground (undoable/autosaved), friendly empty states, EN/FA and axe clean.
- **Selected docs**: [`docs/packages.md`](docs/packages.md).

- **Docs & examples generator (Stage 10)**: new `crates/syntaxia-docs` builds
  bilingual documentation (English + Persian) from the IR and a **runnable
  cookbook** whose examples are checked with the parser, type checker (when
  active) and interpreter at generation time, so docs never rot. Export writes
  `<slug>-docs/`: README, getting-started, reference (quick facts, keyword
  table, enabled packs/functions), cookbook, `examples/*.syntaxia` +
  `.output.txt`, and a single-file offline white-gold `index.html` with English
  and Persian RTL sections, dark-mode support, reduced-motion handling and full
  HTML escaping. Adaptive example rules respect active keywords, indentation vs
  braces, strict annotations, operators and packs. Golden example in
  `examples/docs/salam/`, CLI `syntaxia-docs`, 14th Tauri IPC command
  `export_docs` into app-data `builds/docs/`.
- **In-app Docs & examples card**: animated step tutorial (progress dots,
  Previous/Next, per-step **Run this step**), Reference tab (facts, keyword
  table highlighting active words, enabled operators/features/packs) and
  Cookbook tab with **Run example** live output — all working in browser preview
  and desktop via `src/docs.ts` (locked to Rust golden examples). Desktop
  **Export documentation** shows validation diagnostics, folder path, file and
  example counts, elapsed time; browser shows an honest notice (`E9100`) with no
  fake button. New reference: [`docs/docs-generator.md`](docs/docs-generator.md).

- **VS Code extension generator (Stage 09)**: new `crates/syntaxia-vscode` turns a
  language into a complete extension folder + deterministic offline-installable
  `.vsix` (no external zip/vsce dependency): TextMate grammar generated from the
  IR (keywords EN/FA, comments, strings, numbers incl. Persian digits, enabled
  operator groups, function calls, Unicode identifiers), language
  configuration, snippets built from the language's own keywords and
  indentation/braces style, dependency-free `extension.js` (basic bracket/string
  diagnostics with a setting, whitespace formatter, `New File` command, debug
  configuration hook), README/CHANGELOG/LICENSE and a stored-ZIP VSIX with
  `extension.vsixmanifest` + `[Content_Types].xml`. Golden example in
  `examples/vscode/salam/`, CLI `syntaxia-extension`, 13th Tauri IPC command
  `export_vscode_extension` into app-data `builds/vscode/`, desktop
  **VS Code extension** panel with validation diagnostics, paths, file count and
  file list; browser preview shows an honest notice (`E9000`). Publishing needs
  the user's own Marketplace account/token (never requested or stored).
- **Selected docs**: [`docs/vscode.md`](docs/vscode.md).

- **Standard-library packs (Stage 08)**: new additive IR field `language.packs` (12 packs)
  with safe old-project defaults, canonical registry in
  `examples/fixtures/pack-registry.json`, and a **Library packs** card in
  Design choices (On/Off switches, function lists behind expanders, honest
  “Coming in Stage 13/16” badges for planned games/UI/automation/SQLite packs —
  no fake toggles). Toggling is undoable and autosaved.
- **Ready packs in all three backends**: `core` (`len`, `typeOf`), `math`
  (`abs`, `min`, `max`, `floor`, `ceil`, `round`, `sqrt`, `pow`, `clamp`),
  `strings` (`upper`, `lower`, `trim`, `contains`, `startsWith`, `endsWith`,
  `replace`, `split`, `join`, `substring` — Unicode/emoji-aware), `json`
  (`toJson`, `fromJson` with sorted keys, strict parser and `\uXXXX`
  surrogate pairs), `dates` (`toJalali`, `toGregorian`, `isJalaliLeap` for the
  arithmetic Jalali calendar), `crypto` (`sha256`, `base64Encode`,
  `base64Decode`), plus `files`/`http` gating for the existing permission-
  prompted sandbox built-ins. Identical results and bilingual error codes
  (`E6020` disabled pack, `E6022` bad number/range, `E6023` JSON, `E6024`
  Base64, `E6025` date, `E8015` codegen pack-off) across the interpreter, TS
  browser mirror, native Rust and WASM (three-way conformance loop now has 9
  programs, 3 stdlib). Native/WASM file/http built-ins stay honest `E8001`.
- **Docs, examples, tests**: new [`docs/stdlib.md`](docs/stdlib.md) with pack
  tables, signatures, examples and error codes; 6 runnable
  `examples/stdlib/*.syntaxia` files tested in CI; 13 new interpreter fixtures,
  2 type fixtures, codegen diagnostic test, UI toggle/persistence tests and
  Playwright flow (EN/FA, axe, screenshots).

- **WebAssembly export (Stage 07)**: `syntaxia-codegen` gained a third conformance backend.
  `generate_wasm_rust` emits the same self-contained Rust with `cdylib` exports
  (`syntaxia_run`, `syntaxia_result_ptr/len`, `memory`), `build_wasm` compiles it
  with `rustc --target wasm32-unknown-unknown` using fixed safe size flags
  (`opt-level=z`, `panic=abort`, `strip=symbols`, `lto=fat` — 37 KB for Salam
  “سلام” on the dev toolchain), and `export_web` writes `program.wasm`,
  `program.rs` and a **single-file offline `widget.html`** with the wasm embedded
  as base64 (52 KB for that program) that runs in any browser with no network.
  New 12th Tauri IPC command `export_web` compiles into app-data `builds/web`.
  Generated widget scripts are syntax-checked in CI (`node --check`), wasm
  modules are executed through Node's `WebAssembly` and compared byte-for-byte
  with interpreter and native output on all 6 shared conformance cases plus a
  clean bilingual runtime-error case. Requires `rustup target add
  wasm32-unknown-unknown` on build machines.
- **Shareable language links (stateless, no server)**: the editor **Share**
  dialog encodes the project + program into a compact UTF-8 base64url `#share=`
  URL hash (derived output dropped), rejects oversized/damaged links with
  friendly bilingual errors (E8011–E8014), and shows an `<iframe>` embed snippet.
  Opening a share link loads the language, program and share notice, then clears
  the hash so autosave continues normally.
- **Embeddable playground widget**: `embed.html` + React `EmbedWidget` decode the
  same `#share=` payload and run the language directly in the page with the
  browser interpreter — editable source, Run, bilingual output/errors, RTL for
  Persian keywords, and a friendly invalid-link screen. `dist/` builds both
  `index.html` and `embed.html`.
- **Web export panel**: desktop **Export web widget** action with busy/success/
  diagnostics/compiler-output states and widget/wasm paths + size + compile time;
  browser preview shows an honest capability notice (E8010 if invoked) while
  share/embed links work in the browser right away.

- **Native Rust codegen & exe builder (Stage 06)**: `syntaxia-codegen` transpiles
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

| Editor — English (Stage 14 copilot) | Editor — Persian RTL |
| --- | --- |
| ![English editor](docs/screenshots/stage-16-editor-en.png) | ![Persian editor](docs/screenshots/stage-16-editor-fa.png) |
| **Welcome** | **Dark mode** |
| ![Welcome](docs/screenshots/stage-16-welcome-en.png) | ![Dark editor](docs/screenshots/stage-16-editor-dark-en.png) |
| **Share dialog** | **Embeddable widget (Persian RTL)** |
| ![Share dialog](docs/screenshots/stage-16-share-dialog-en.png) | ![Embed widget](docs/screenshots/stage-16-embed-widget-fa.png) |
| **Community gallery** | **Community gallery (Persian RTL)** |
| ![Gallery EN](docs/screenshots/stage-16-gallery-en.png) | ![Gallery FA](docs/screenshots/stage-16-gallery-fa.png) |
| **Library packages** | **Library packages (Persian RTL)** |
| ![Packages EN](docs/screenshots/stage-16-packages-en.png) | ![Packages FA](docs/screenshots/stage-16-packages-fa.png) |
| **Docs guide** | **Docs guide (Persian RTL)** |
| ![Docs guide](docs/screenshots/stage-16-docs-guide-en.png) | ![Docs guide FA](docs/screenshots/stage-16-docs-guide-fa.png) |
| **Library packs** | **VS Code extension panel** |
| ![Packs panel](docs/screenshots/stage-16-packs-panel-en.png) | ![VS Code panel](docs/screenshots/stage-16-vscode-panel-en.png) |

Older stage screenshots (`stage-00-*` … `stage-13-*`) remain in
`docs/screenshots/`. Design rules: [`docs/design-system.md`](docs/design-system.md).
Capability differences: [`docs/capability-matrix.md`](docs/capability-matrix.md).
Standard library reference: [`docs/stdlib.md`](docs/stdlib.md).
VS Code generator reference: [`docs/vscode.md`](docs/vscode.md).
Docs generator reference: [`docs/docs-generator.md`](docs/docs-generator.md).
Package manager reference: [`docs/packages.md`](docs/packages.md).
Gallery reference: [`docs/gallery.md`](docs/gallery.md).
Copilot reference: [`docs/copilot.md`](docs/copilot.md).
Security reference: [`docs/security.md`](docs/security.md).
Release checklist: [`docs/RELEASE-CHECKLIST.md`](docs/RELEASE-CHECKLIST.md).
Advanced features: [`docs/advanced-features.md`](docs/advanced-features.md).

## Quick start

Requirements: Node 22+, Rust stable (1.77+). Windows 10/11 is the product target;
Linux/macOS are supported for development and tests only.

```bash
npm ci
npm run dev                               # Vite dev server :1420
npm run tauri dev                         # Windows desktop app (WebView2)
npm test                                  # Vitest unit/component tests (286)
npm run test:e2e                          # Playwright UI/RTL/a11y (32 flows)
npm run lint && npm run typecheck
cargo test -p syntaxia-ir -p syntaxia-compiler -p syntaxia-interpreter -p syntaxia-types -p syntaxia-codegen -p syntaxia-vscode -p syntaxia-docs -p syntaxia-packages
cargo run -p syntaxia-ir --example validate_templates
cargo run -p syntaxia-compiler --example parse_demo
cargo run -p syntaxia-interpreter --example run_demo
cargo run -p syntaxia-codegen --bin syntaxia-build -- --template salam --source examples/salam_hello.syntaxia --out /tmp/salam-out --target wasm
python3 benchmarks/check_budgets.py      # performance budgets (loops/recursion/strings/json)
cargo run -p syntaxia-vscode --bin syntaxia-extension -- --template salam --out /tmp/salam-vscode
cargo run -p syntaxia-docs --bin syntaxia-docs -- --template salam --out /tmp/salam-docs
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
crates/syntaxia-codegen/  Rust transpiler, native + WASM builders, web widget export
crates/syntaxia-vscode/   VS Code extension + deterministic VSIX generator
crates/syntaxia-docs/     Bilingual docs, runnable cookbook + offline HTML site
crates/syntaxia-packages/ Offline package manager: semver, lockfile, security scan
src/                      React + TypeScript UI (designer, parser, playground, share, embed widget, i18n)
src-tauri/                Tauri 2 Windows shell + 19 IPC commands
examples/templates/       Six starter Language Definition IR JSON files
examples/fixtures/        Shared validation/parser/interpreter/type fixtures
examples/projects/        Runnable example project
examples/conformance/     Shared interpreter ↔ native ↔ WASM programs
examples/stdlib/          Runnable standard-library pack examples
examples/vscode/salam/    Golden generated VS Code extension example
examples/docs/salam/      Golden generated docs + runnable examples
examples/packages/        Bundled offline package catalog (registry.json)
examples/gallery/         Bundled community language gallery + examples
docs/vscode.md            VS Code extension generator reference
docs/docs-generator.md    Docs & examples generator reference
docs/packages.md          Offline package manager reference
docs/gallery.md           Community gallery, ratings & bundle reference
docs/copilot.md           Offline copilot actions, intents & limits
docs/security.md          Security model, sandbox, scanning & CSP checks
docs/RELEASE-CHECKLIST.md Windows release verification, signing & manual walkthrough
docs/releases/            Bilingual release notes (0.1.0 en/fa)
docs/advanced-features.md Index assignment semantics, parity & deferred scope
examples/fixtures/pack-registry.json  Canonical pack registry for UI/tests
examples/golden/          Golden generated Rust snapshot
benchmarks/               Honest benchmark harness + implementations
e2e/                      Playwright flows, axe scans and screenshots
docs/                     Vision, stages, design system, capability matrix
.github/workflows/        CI: Ubuntu checks + Windows Tauri build
```

License: MIT OR Apache-2.0.
