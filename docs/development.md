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

The Playwright suite (32 flows) writes fresh Stage 19 screenshots to
`docs/screenshots/` and HTML reports to `playwright-report/` (ignored by git).
CI uploads both as artifacts. The tests use `prefers-reduced-motion` emulation
to verify animations stop, and axe-core tags `wcag2a`, `wcag2aa`, `wcag21a`,
`wcag21aa` on English, Persian, dark-mode, share-dialog, embed, packs, VS Code panel, docs, packages, gallery and copilot screens. Vitest runs 286 tests
across validation/parser/interpreter/type fixture parity, reducer/history,
browser storage/project normalization, i18n/formatting, tokens/contrast,
theme helpers and App flows. Rust runs `syntaxia-ir` tests,
`syntaxia-compiler` parser tests, `syntaxia-interpreter` fixtures/sandbox/trace
tests, `syntaxia-types` checker fixtures and `syntaxia-codegen` golden,
conformance, runtime-error and optimization build tests (which compile and run
real executables with rustc in both Ubuntu and Windows CI).

### Native Rust codegen (Stage 06)

`generate_rust(language, source)` parses, runs the type checker (so Inferred/
Strict programs with type errors are rejected with E7xxx diagnostics), then
transpiles the AST to a self-contained Rust file using only `std`. Generated
code includes a compact dynamic `Value` runtime that mirrors interpreter
display/truthiness/equality/operator/indexing/member semantics; strings are
emitted with Rust Debug escaping, identifiers are sanitized to safe ASCII, and
dynamic runtime errors print a bilingual `Runtime error:` message and exit 1
without panicking. Nested function declarations (E8004), unsupported file/
network built-ins (E8001), wrong arity (E8002), unknown functions (E8003),
invalid struct literals/enum variants (E8005/E8006), undefined variables
(E8007) and duplicate function names (E8009) produce friendly compile-time
diagnostics. `build_native(language, source, output_dir, optimization)` writes
`program.rs` into the app-data `builds/` folder and invokes `rustc` with fixed
flags (`opt-level=0` Debug; `opt-level=3`/strip/panic=abort Release; `opt-level=z`
+ strip + thin LTO Size; `+crt-static` on Windows). The build command returns
friendly E8008 diagnostics plus truncated compiler output on failure. The
browser preview shows an honest capability notice; native flows are covered by
Rust/Windows CI tests and the fake-desktop UI test. Conformance:
`examples/conformance/cases.json` programs must match interpreter output byte-
for-byte (6 cases); `examples/golden/salam_hello.rs` is the golden snapshot.
Benchmarks live in `benchmarks/` and are published in `BENCHMARKS.md`.

### WebAssembly export and share links (Stage 07)

`generate_wasm_rust(language, source)` reuses the same parser, type gate and
transpiler with a `Target::Wasm`: top-level functions take an extra
`__out: &mut Vec<String>` parameter, print pushes display strings instead of
`println!`, and `run()` returns `Result<Vec<String>, String>`. A small export
wrapper exposes `syntaxia_run() -> i32`, `syntaxia_result_ptr()`,
`syntaxia_result_len()` and `memory`; status 0 carries newline-joined stdout,
status 1 carries a bilingual runtime error and never panics.
`build_wasm(language, source, output_dir)` writes `program.rs` and invokes
`rustc --edition=2021 --crate-type=cdylib --target wasm32-unknown-unknown`
with fixed safe size flags (`-C opt-level=z -C panic=abort -C codegen-units=1
-C strip=symbols -C lto=fat`). `export_web` builds the module and writes
`widget.html`, a single offline file with the wasm embedded as base64 and an
inline vanilla-JS Run button (English/Persian) that instantiates the module,
calls the exports and decodes the result from linear memory. Rust tests in
`crates/syntaxia-codegen/tests/wasm_conformance.rs` compile every shared
conformance case to WASM, run it through Node's `WebAssembly` via
`tests/wasm_runner.mjs`, compare output with interpreter/native, verify a clean
runtime error, assert size bounds, decode the embedded base64 back to a valid
wasm module and syntax-check the inline widget script with `node --check`.

The CLI can build either target:
`cargo run -p syntaxia-codegen --bin syntaxia-build -- --template salam --source examples/salam_hello.syntaxia --out /tmp/salam-out --target wasm`
prints the `widget.html` path (requires the wasm target; install it with
`rustup target add wasm32-unknown-unknown`). The desktop IPC command is
`export_web` (12th command), writing into app-data `builds/web` and returning
friendly E8008-style diagnostics + truncated rustc output on failure; browser
preview returns E8010 with an honest capability notice.

Share links are stateless: `src/share.ts` encodes a compact `ProjectFile`
(formatVersion 1, language, program source, rtlCode; derived output and
selection dropped) as UTF-8 JSON → base64url in `#share=`. Decode validates
size (12,000 char cap), base64url alphabet, UTF-8 and `parseProjectJson`,
returning friendly E8011–E8014 errors. `App` checks `window.location.hash` on
boot, loads a valid shared project with a notice, and clears the hash so
autosave continues. `ShareDialog` offers the link and an `<iframe>` snippet
pointing at `embed.html#share=…`. `embed.html` (Vite multi-page input) mounts
`EmbedWidget`, which decodes the same payload and runs the program locally with
the browser interpreter; its labels and direction follow the language keyword
language (Persian keywords → Persian RTL). Tests cover share round-trips,
damaged/oversized payloads, App boot with valid/invalid links, dialog copy,
Playwright share-open round-trip, embed execution, invalid embed link, axe on
EN/FA dialogs and embed.

### Standard-library packs (Stage 08)

`examples/fixtures/pack-registry.json` is the canonical UI/copy registry for the
12 packs (id, localized name/description, status, stage, function names) and is
imported by `src/packs.ts` and asserted against the Rust `PackFlags` fields in
tests. The IR additive field `language.packs` (`PackFlags` in
`crates/syntaxia-ir/src/ir.rs`, mirrored in `src/bridge/types.ts` with
`defaultPackFlags()` and normalized by `src/projectFile.ts`) defaults ready
packs (`core`, `math`, `strings`, `json`, `dates`, `files`, `http`, `crypto`)
on and planned packs off. `PacksPanel` dispatches the reducer action `setPack`
(undoable, autosaved); `features.files` / `features.network` still gate
permission prompts independently.

The runtime implementation lives in three synchronized places with shared
fixtures locking behavior:

- Rust interpreter: `crates/syntaxia-interpreter/src/stdlib.rs`
  (rounding, SHA-256, Base64 UTF-8, arithmetic Jalali calendar) plus JSON
  stringify/parser and `call_builtin` in `interpreter.rs`; `require_pack`
  produces `E6020`, and `readFile`/`writeFile`/`fetch` also call
  `require_pack("files")`/`require_pack("http")`.
- Browser mirror: `src/stdlib.ts` helpers + `callBuiltin` in
  `src/interpreter.ts`; `src/typeChecker.ts` checks builtin signatures via
  `checkBuiltinCall` (mirrored by `check_builtin_call` in
  `crates/syntaxia-types/src/lib.rs`).
- Native/WASM runtime template: `crates/syntaxia-codegen/src/runtime_template.txt`
  (`std_*` helpers incl. JSON parser/stringifier, SHA-256, Base64, Jalali) and
  `translate_call` maps builtins with arity checks; disabled packs produce
  codegen diagnostic `E8015`. `examples/golden/salam_hello.rs` was regenerated
  for the extended template.

Determinism rules: `round` rounds halves away from zero everywhere; string
lengths and `substring` count Unicode scalar values (characters); JSON output is
compact with sorted keys and strict parsing depth limit 64; dates validate
real Gregorian/Jalali days (`E6025`); Base64 validates alphabet, padding and
UTF-8 (`E6024`); JSON errors `E6023`; numeric/range errors `E6022`. Shared
fixtures (`interpreter-cases.json`, `type-cases.json`, `cases.json`) include
stdlib programs so any divergence fails Ubuntu/Windows CI. Native/WASM file and
network built-ins remain friendly `E8001`. Planned packs are represented in the
registry with `status: "planned"` and rendered without switches.

### VS Code extension generator (Stage 09)

`crates/syntaxia-vscode` exposes `generate_extension(language)` (pure list of
LF-normalized `ExtensionFile`s), `build_vsix(language)` (deterministic stored-ZIP
writer with CRC32, fixed DOS timestamps, `extension.vsixmanifest` and
`[Content_Types].xml`) and `export_extension(language, output_dir)` (validates
the language with `validate_language`, refuses errors, writes
`<slug>-vscode/` + `<slug>-<version>.vsix` into the app-data `builds/vscode/`
folder and returns folder/VSIX paths, sizes, file list and elapsed ms). The
grammar uses the active keyword language, enabled operator groups, comments
`#`/`//`, strings with escapes, ASCII + Persian/Arabic-Indic numbers, function
calls and Unicode identifiers. `extension.js` is dependency-free CommonJS with
bracket/string diagnostics, whitespace formatting, a new-file command and a
debug configuration provider hook; it is syntax-checked and executed in Node
tests with a tiny `vscode` stub. The 13th Tauri command
`export_vscode_extension` wraps `export_vscode_inner`; browser bridge returns
`E9000` with an honest notice. `syntaxia-extension` CLI prints the VSIX path and
`examples/vscode/salam/` is a golden generated extension checked byte-for-byte.

### Docs & examples generator (Stage 10)

`crates/syntaxia-docs` depends on IR + types + interpreter and exposes
`generate_examples(language)` (adaptive candidates filtered by type check and
actual interpreter execution, capturing real output), `generate_docs(language)`
(Markdown files for EN/FA + `index.html` + example files), `export_docs(language,
output_dir)` (validates language, writes `<slug>-docs/` into app-data
`builds/docs/`, returns folder/files/example_count/elapsed_ms) and
`summary_json`. Example candidates mirror `src/docs.ts`:
`hello`, `variables`, `conditions` always; `loops` with arithmetic/comparison/
assignment; `functions` with functions+arithmetic (strict annotations); `math-pack`
and `strings-pack` when those packs are on. The HTML site is script-free with
inline CSS, white-gold + dark-mode variables, RTL Persian section, HTML-escaped
text and prefers-reduced-motion disable. `examples/docs/salam/` is the golden
output; `syntaxia-docs` CLI prints the folder path. The 14th Tauri command
`export_docs` wraps `export_docs_inner`; browser bridge returns `E9100`.

In-app, `DocsPanel` uses `src/docs.ts` (`buildCookbookExamples`,
`buildTutorialSteps`, `activeKeyword`) with tabs Guide/Reference/Cookbook:
animated tutorial steps run through `bridge.runProgram`, cookbook examples run
live with output/error regions, reference shows facts, keywords (active column
highlighted), operators/features and enabled packs from `PACKS`. Tests
`src/docs.test.ts` compare Salam sources/outputs to the Rust golden files and
run every template's examples through `runProgramLocal`/`checkTypesLocal`.

### Package manager (Stage 11)

`crates/syntaxia-packages` defines `PackageManifest`, `LockEntry`,
`PackageDiagnostic` (error/warning bilingual), `PackageActionResult`,
`PackageCatalogResult`, semver `satisfies`, `scan_package`,
`resolve_install`/`resolve_uninstall`, lockfile parse/serialize/load/save and
`combined_example_source`. Error codes: E1101 invalid manifest, E1102 missing
dependency, E1103 dependency cycle, E1104 version conflict, E1105 uninstall
blocked by dependent, E1106 unknown/not-installed package; warnings W1101
sensitive file/network helper (blocks unless `allow_sensitive`), W1102 large
source; E1109 storage write failure in Tauri/browser adapters. Installs are
dependency-first, idempotent and keep existing installed packages; locks are
sorted by id and saved atomically to app-data `packages/lock.json`. The 15th–17th
Tauri commands `list_packages`, `install_package`, `uninstall_package` wrap
`*_inner` functions with Windows CI tests. `src/packages.ts` mirrors the same
logic for browser preview with a localStorage lock under
`syntaxia.studio.v1.packages`; shared fixtures
`examples/fixtures/package-cases.json` run in both `package_cases.rs` and
`src/packages.test.ts` (with edge registry
`examples/fixtures/package-edge-registry.json`). `PackagesPanel` lists packages
for the current language, renders warnings/consent, installs/uninstalls, runs
`combined_example_source` through the bridge for **Try example**, and prepends
sources via **Insert helpers** (dispatch `setPlaygroundCode`, undoable). Tests
cover example execution through the interpreter, sensitive opt-in in UI/E2E,
lock persistence across reload and E1105 uninstall protection.

### Community gallery (Stage 12)

`examples/gallery/languages.json` is the canonical gallery catalog: full
`LanguageDefinition` entries (six starters + community `nava` English inferred
indentation and `mina` Persian poetry braces) with author/license/tags/baseline
rating/featured flag and runnable examples carrying expected output.
`src/gallery.ts` provides `BUILTIN_GALLERY`, `emptyGalleryState`,
`normalizeGalleryState` (filters ratings to whole 1–5 and re-validates imported
entries), `allGalleryEntries`, `parseGalleryBundle` / `exportGalleryBundle`
bundle format `{formatVersion:1,kind:'syntaxia-language',entry}` validated via
`parseProjectJson` + `validateLanguage` with bilingual errors,
`addImportedEntry` duplicate protection, `displayedRating` averaging baseline
+ user rating, and `buildProjectFromGalleryEntry` (code from first example,
rtlCode for Persian keywords). `GalleryDialog` implements search/sort, star
ratings, live example runs via `bridge.runProgram`, bundle copy/import and
`Use this language`; `App` handles one-click project load or safe-replace
confirmation and autosaves. Bridge methods `loadGalleryState`/`saveGalleryState`
persist JSON state: browser localStorage key `syntaxia.studio.v1.gallery`
(corruption-safe fallback), desktop Tauri commands 18–19
`load_gallery_state`/`save_gallery_state` atomically writing app-data
`gallery/state.json` (tested in Windows CI). TopBar exposes the Gallery button
and keyboard shortcuts are disabled while the gallery is open. Tests:
`src/gallery.test.ts`, 2 App tests, Playwright Stage 12 flow with axe and
EN/FA screenshots.

### Games 2D and UI windows packs (Stage 13)

`games` and `ui` are ready packs (registry status stable, stage 13, defaults on
for old and new projects; `PackFlags` and template JSON updated). Functions are
implemented in the Rust interpreter (`call_builtin`), TS mirror
(`src/interpreter.ts`), type checkers (`syntaxia-types` + `src/typeChecker.ts`)
and the generated-Rust runtime template (`std_*` helpers in
`runtime_template.txt` + `translate_call`). Geometry helpers:
`distance`, `lerp`, `sign`, `rectOverlap` (8 numeric args), `circleOverlap` (6
numeric args; negative radius E6022). Descriptor builders return maps:
`sprite(x, y, size, color, label)` → `{kind:"sprite", …}` (size ≤ 0 E6022),
`panel(title, width, height)`, `button(label, x, y, width, height)` (non-positive
size E6022), `textInput(label, value)`, `checkbox(label, checked)` (non-boolean
checked E6002), all with `kind` keys so `toJson` output is deterministic sorted
JSON. Pack toggles yield E6020 runtime / E8015 codegen; unknown arity E8002.
Tests: 4 new interpreter fixtures (games helpers/descriptors, UI descriptors,
disabled games/UI packs, negative radius), 1 inferred type fixture, an 8th/9th
runnable `examples/stdlib/games.syntaxia` and `ui.syntaxia` (stdlib_examples
expects 8 files), a games+UI three-way conformance program (10 total), golden
Rust runtime regenerated, docs golden `examples/docs/salam/` regenerated (new
enabled pack function lists), Playwright Stage 13 flow (helpers run, pack toggle
E6020, Persian labels, axe, packs screenshot). Live canvas/window rendering is
documented as future work; descriptors serialize via `toJson`.

### Offline copilot (Stage 14)

`src/copilot.ts` is a pure deterministic module (no network/telemetry/model):
`suggestKeywords(language)` (curated EN/FA alternatives per keyword role,
filtered against current words/duplicates), `reviewDesign(language)` (findings
with severity warning/advice/info for classes/async toggles, files/http pack
mismatches, long active keywords, short bilingual descriptions, strict/inferred
typing reminders), `exampleSuggestions(language)` (reuses docs
`buildCookbookExamples`), `bindingSuggestions(language)` (keyword-correct
runnable samples per enabled pack), `problemArea(code)` and
`nextStepAdvice(code)` (W/E1–E9 bilingual area + next step), `detectIntent`
(EN/FA keyword routing for keywords/errors/examples/bindings/review/help) and
`answerCopilotQuestion`. `CopilotDialog` (top-bar **Copilot** button, editor
only) shows a privacy pill, five quick actions, live panels and an Ask box:
keywords apply via `dispatch(setKeyword)`, examples/binding samples replace
playground code via `dispatch(setPlaygroundCode)`, problem explanations combine
`validateLanguage` diagnostics (with one-click `applyFix` buttons),
`bridge.parseProgram` and `bridge.checkTypes` for non-dynamic modes, and
binding Try sample runs through `bridge.runProgram`. All changes are normal
undoable/autosaved reducer actions; no new IPC commands or crates. Tests:
`src/copilot.test.ts` (all templates' binding samples run through interpreter,
keyword/review/intent/answer behavior), 2 App tests (keyword apply, example
insert, live binding demo, chat review, parse error explanation, E1005 one-click
fix) and Playwright Stage 14 flow (EN + FA, axe, screenshots). Cloud providers
are intentionally not wired (documented in capability matrix).

### Performance hardening (Stage 15)

Native codegen (`crates/syntaxia-codegen/src/fast_numeric.rs`) detects pure
numeric programs before the general dynamic generator: numbers, `+ - *`, numeric
comparisons `== != < <= > >=`, boolean `and/or/not`, top-level `let` (no nested
lets), assignment to declared numeric variables, numeric `print`, `if`, `while`
with boolean conditions, and top-level numeric functions (all parameters
numeric, all paths return via final `return` or returning if/else) with numeric
calls. Qualifying programs emit direct `f64` Rust (`// Fast numeric path`) with
no `Value` boxing or `Result` checks; anything else (strings incl. `+` text,
lists, maps, builtins, `/` `%`, truthy-number conditions, nested lets, unknown
names/arity, nested functions) falls back to the dynamic generator so
diagnostics and runtime errors are unchanged. Tests cover fast-path loops/fib
matching interpreter outputs, fallback for division/strings/truthiness/unknown
functions, and golden `salam_hello.rs` stays on the dynamic path. Benchmarks:
`benchmarks/run.py` now includes `json_parse` and writes `BENCHMARKS.md`;
`benchmarks/check_budgets.py` gates loops ≥50× Python, recursion ≥10×,
strings/json ≥2× and ≤2 MB binaries; `.github/workflows/ci.yml` runs it on
Ubuntu. Performance tests: `crates/syntaxia-interpreter/tests/performance.rs`
(small program median <100 ms), `crates/syntaxia-ir/tests/performance.rs`
(validate 5,000-block language <250 ms), `src/performance.test.tsx` (browser
interpreter <100 ms, validation <250 ms, reducer update <50 ms, windowed
TypesEditor renders 40 then 80 blocks for 5,000 structs) and Playwright cold
start <1.5 s. `TypesEditor` windows each kind to 40 visible blocks with a
“Show more (X of Y)” button and a localized hint. Honest gaps (Windows native
timings, HTTP/file/sort/map suites, Tauri exe start timing, 60 fps profiling)
are documented in BENCHMARKS.md and the capability matrix.

### Security hardening (Stage 16)

`SandboxHost::resolve_relative` (`crates/syntaxia-interpreter/src/host.rs`)
rejects NUL, colon (ADS/drive), leading `/`/`\\`, path components other than
`Normal`, and Windows reserved device names (`CON`/`PRN`/`AUX`/`NUL`/`COM1..9`/
`LPT1..9`, case-insensitive, with extensions); existing canonical-root checks
block symlink escapes for reads and symlink targets/parents for writes, and the
1 MB cap is enforced for content/read size. `tests/security.rs` adds hostile-
path, symlink, permission, size-boundary and Persian/Unicode filename tests.
`crates/syntaxia-packages` + `src/packages.ts` add `contains_bidi_controls`
(U+061C/200E/200F/202A–202E/2066–2069; ZWNJ/ZWJ allowed) and scanning `W1103`
across source/example/names/descriptions/author/functions; W1101 and W1103
require `allow_sensitive` to install. Edge registry/fixtures add `edge-bidi`
blocked/allowed cases. `src/gallery.ts` rejects bundle JSON containing hidden
bidi controls before parsing/import. `PackagesPanel` shows a hidden-controls
consent label when only W1103 applies. `src-tauri/tauri.conf.json` CSP adds
`object-src/base-uri/frame-src/worker-src/media-src 'none'` and
`form-action 'self'`; capabilities remain `core:default`.
`scripts/security_checks.py` runs in Ubuntu CI after `npm run build`: validates
CSP directives/no unsafe-eval/no remote connect, capabilities allowlist, built
`dist/index.html` + `embed.html` (no remote scripts/styles, frames/objects, or
inline script bodies), tracked text secret patterns, and absence of tracked
`.env` files. Docs: docs/security.md + SECURITY.md; decisions D-0044/D-0045.

### Windows release pipeline (Stage 17)

`.github/workflows/ci.yml` supports `workflow_dispatch`; the Windows job's
Collect step reads version from `package.json` and copies the portable exe and
NSIS installer to `artifacts/syntaxia-studio_<version>_x64.exe` and
`..._x64-setup.exe`, failing if either is missing. The next step runs
`node scripts/build_release_manifest.mjs --dir artifacts --version 0.1.0`,
which verifies `package.json` and `src-tauri/tauri.conf.json` versions match,
copies `docs/releases/<version>.{en,fa}.md`, `LICENSE` and `SECURITY.md`,
computes SHA-256/bytes for all artifact files and writes deterministic
`SHA256SUMS.txt` + `release-manifest.json` (name, version, commit, builtAt,
platform, requirements, signing `codeSigned: false` note, files). The upload
step includes all of it in `windows-app`. `src/release.test.ts` runs the script
against a temp artifact folder (nested paths, bilingual notes, checksum formats,
version mismatch/missing dir/no-exe failures). `docs/RELEASE-CHECKLIST.md`
documents file-hash verification, the owner-only Authenticode/updater path and
an 18-step Windows 10/11 clean-VM walkthrough; `docs/20-deployment-release.md`
records honest current status (unsigned artifacts, auto-update off pending owner
keys/hardware, manual walkthrough pending). No secrets or release tokens exist
in the repo.

### Advanced language features (Stage 18)

`Statement::IndexAssign { name, index, value, line, column }` (AST Rust + TS
`indexAssign`) supports `xs[0] = 5` / `m["k"] = v`. Parsers (Rust
`parse_index_assign` + TS mirror) dispatch on `Identifier` followed by `[`,
give friendly E5005 diagnostics for missing `]`/`=` and respect the
`assignment` operator flag. Rust interpreter helper `assign_index_value` and TS
`case 'indexAssign'` mutate lists/maps in place with E6012 out-of-range list,
E6002 wrong index/key/scalar target, E6001 unknown variable; failed writes do
not change data. Type checkers (Rust + TS) add E7004/E7008/E7020/E7021 checks
for variable existence, collection kind, index/key types and element/value
types. Native/WASM codegen adds `value_index_set` to `runtime_template.txt` and
`translate_statement` emits `value_index_set(&mut ident, &idx, value)?;`;
`fast_numeric` rejects IndexAssign and falls back to the dynamic generator.
Golden `examples/golden/salam_hello.rs` was regenerated for the template change.
Fixtures: parser case (`indexAssign` statement kinds), 5 interpreter cases, 5
type cases, one three-way conformance program; runnable
`examples/features/list-map-mutation.syntaxia` tested in `stdlib_examples.rs`.
Docs/advanced-features.md documents semantics, errors, parity and honest
deferred features (classes/async runtime, generic custom types, closures, flow
narrowing, Persian builtin aliases) tracked in capability matrix/D-0049.

### Extreme performance (Stage 19 — final)

Benchmarks in `benchmarks/impl/` were scaled: loops 5,000,000; recursion
`fib(32)`; strings 10,000 appends; JSON 2,000 parses; new `list_update` (5,000
indexed list writes, also exercises Stage 18 mutations). `benchmarks/run.py`
runs all five against Python and Node with verified identical outputs;
`benchmarks/check_budgets.py` gates loops ≥75× Python, recursion ≥20×, strings
≥1.2×, json_parse ≥1.25×, list_update ≥0.75× and binaries ≤2 MB (thresholds
below measured medians to absorb run-to-run variance; the CI step runs every
Ubuntu push). The new list benchmark exposed a generated-code borrow error for
self-referential index assignment; `translate_statement` now evaluates index
and value into scoped temporaries (`__index_value`, `__new_value`) before
`value_index_set(&mut ident, …)`, and the conformance suite includes
`xs[1] = xs[0] + xs[1]` to lock native/WASM/interpreter parity. Final Linux
baseline and honest gaps (boxed list/string allocation, Windows timings,
HTTP/file/sort/map suites, clean-VM owner evidence) are published in
BENCHMARKS.md (Stage 15/06 historical baselines retained). All 20 stages 00–19
are complete; Vitest 286, Playwright 32 flows, eight Rust crates.

### Type system semantics (Stage 05)

Modes: `dynamic` skips static checking; `inferred` checks expressions,
operators, calls, assignments, indexing, struct/enum access, annotations and
inferred variable types; `strict` additionally requires explicit annotations on
variables (E7001) and function parameters (E7002). Annotations support
`number`, `text`, `boolean`, `any`, `null`, `list<T>`, `map<T>`, nullable
`T?` (requires the null-safety feature, else E7011), unions `A | B`, custom
structs/enums/unions, and generic type parameters declared on functions
(`function identity<T>(value: T): T`). Unannotated function parameters are
treated as `any`; unannotated return types are `any` until annotated (documented
in D-0019). Custom type definitions live in IR `types` and are validated with
E1010–E1012 including cyclic detection with one-click `setTypes` repair.
Error codes: E7001 missing variable type, E7002 missing param type, E7003
unknown type, E7004 undefined variable, E7005 undefined function, E7006
arity, E7007 argument type, E7008 assignment type, E7009 operator type, E7010
null-safety violation, E7011 nullable without null-safety, E7012 struct
literal/field, E7013 member/variant access, E7014 return type, E7016 type
argument arity, E7020 indexing. Diagnostics include hint + example and are
locked by 25 shared `examples/fixtures/type-cases.json` fixtures.

### Interpreter & sandbox semantics (Stage 04)

The interpreter consumes the shared AST. Values are numbers, text, booleans,
lists, maps, functions and internal null (only produced by bare `return`).
Truthiness: false/0/empty text/empty list/empty map/null are false; functions
are true. `and`/`or` short-circuit and return booleans; `+` adds numbers or
concatenates two strings; comparisons work on two numbers or two strings.
Scopes are a stack of call frames with global lookup (top-level + active call
frames); functions are recursive and arity-checked, but first-class closures
are not supported yet. Built-ins: `len` (text in Unicode scalars, list, map),
`readFile(path)`, `writeFile(path, text)` (returns true), `fetch(url)`. Host
access goes only through the `Host` trait / `Permissions`; `DefaultHost` asks
for permission then reports unavailable if granted, while desktop `SandboxHost`
serves files from `<app-data>/sandbox` with relative-only paths, symlink and
`..` rejection and a 1 MB limit (network always unavailable until Stage 08/16).
Step trace: `let`, `assign`, `print`, `if`, `while` (each condition check),
`function`, `return`, and `call`; each step snapshots visible non-function
variables and `outputCount`; 5,000 step default budget (configurable) and 100
call-depth cap produce friendly `E6008`/`E6016` errors. Shared fixtures
`examples/fixtures/interpreter-cases.json` (20 cases) keep Rust and the TS
mirror aligned on output, final variables and diagnostic code/line/column/
permission.

### Parser semantics (Stage 03)

The grammar is derived from `LanguageDefinition`: primary `keywordLanguage`
spellings form keywords, `syntaxStyle` chooses indentation (INDENT/DEDENT
blocks) or braces, `operators` flags enable arithmetic/comparison/logic/
assignment operators (`and`, `or`, `not` for logic), and `features` gate
functions, lists and maps with friendly `E5006` errors. `let` declarations and
`print` statements always work; comments use `//` or `#`; postfix indexing
`expr[index]` reads lists/maps/text. Statements carry line/column for runtime
diagnostics. Parser diagnostics use `E5001`–`E5012` with 1-based line/column
and bilingual messages plus hints. Both Rust and TypeScript parsers run
`examples/fixtures/parser-cases.json` (20 cases) for acceptance, statement
kinds, diagnostic codes and positions; Stage 07 will unify them through WASM.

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
crates/syntaxia-interpreter/ Sandboxed runtime
  ├─ host.rs               Host trait, Permissions, DefaultHost, SandboxHost
  └─ interpreter.rs        tree-walker, trace/time-travel, runtime diagnostics
crates/syntaxia-types/     Gradual type checker (dynamic/inferred/strict),
                           type resolution, inference, generics, examples
crates/syntaxia-codegen/   Rust transpiler (native + WASM targets), runtime
                           template, rustc build orchestration (Debug/Release/
                           Size), WASM builder and single-file widget exporter
crates/syntaxia-vscode/    VS Code extension generator (grammar, snippets,
                           extension host script) + deterministic VSIX writer
crates/syntaxia-docs/      Bilingual docs, runnable cookbook + offline HTML
crates/syntaxia-packages/  Offline package manager (semver, lockfile, scan)
src-tauri/                 Tauri 2 shell + 19 IPC commands (app_info,
                           list_templates, create_project, load_project,
                           save_project, validate_project, parse_program,
                           run_program, check_program, generate_rust,
                           build_native, export_web, export_vscode_extension,
                           export_docs, list_packages, install_package,
                           uninstall_package, load_gallery_state,
                           save_gallery_state)
src/                       React + TypeScript UI
  ├─ bridge/               ProjectBridge: Tauri IPC or browser preview adapter
  ├─ validation.ts         instant UI mirror locked to Rust by shared fixtures
  ├─ state/                reducer with 100-step undo/redo + serialized autosave
  ├─ i18n/                 EN/FA dictionaries, RTL, Persian digits, Jalali,
  │                         theme + numerals preferences provider
  ├─ keywordCategories.ts  jewel-colored word categories + favorites storage
  ├─ design/               tokens + WCAG contrast helpers + theme helpers
  ├─ share.ts              stateless #share= base64url payload + embed snippet
  ├─ docs.ts               adaptive cookbook examples + tutorial steps
  ├─ packages.ts           package resolver/security mirror + lock helpers
  ├─ gallery.ts            gallery catalog, bundles, ratings + project builder
  ├─ copilot.ts            offline keyword/error/example/binding/review helpers
  ├─ stdlib.ts             browser stdlib helpers (sha256, base64, Jalali)
  ├─ packs.ts              pack registry import for the Library packs UI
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
custom keywords. Browser preview keeps the TS mirrors (locked by shared
fixtures) alongside the Rust core; the Stage 07 WASM backend is a third
conformance target for the shared programs, while the embed widget runs the
browser interpreter so it works in any page without a build step.

### IPC capability surface

Nineteen allowlisted commands are exposed (no shell, filesystem or network
plugin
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
