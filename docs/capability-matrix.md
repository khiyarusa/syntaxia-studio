# Capability Matrix — Stage 19 Final (Extreme Performance)

The product target is the Tauri 2 Windows 10/11 app. The browser preview exists
for development, tests, share links and the embeddable widget; it is clearly labelled in the
UI so no capability is silently different. Future stages expand this table.

| Capability | Windows app (Tauri 2) | Browser preview | Notes |
| --- | --- | --- | --- |
| Desktop window & offline assets | ✅ | n/a (browser) | Bundled fonts, no network required |
| Six starter languages with kind filter (Education, Scripting, Game, Data, Systems, Web) | ✅ | ✅ | Includes new Webby web starter; JSON single source of truth |
| Designer core: typing strictness slider, syntax blocks, 4 operator groups, 9 feature toggles | ✅ | ✅ | Updates IR, live sample, undo/redo and autosave |
| Guided designer warnings + one-click fixes (W1003–W1006) | ✅ | ✅ | Locked by shared Rust ↔ TS fixtures |
| Backward-compatible projects (missing designer fields → safe defaults) | ✅ | ✅ | Additive `irVersion: 1` fields; tested |
| EBNF grammar generator from IR | ✅ | ✅ | Rust `generate_grammar`; parser demo + tests |
| Lexer/parser for indentation & braces, Unicode/Persian identifiers, Persian digits, comments, functions, lists, maps, operators, else-if | ✅ via IPC `parse_program` | ✅ TS mirror locked by shared fixtures | 18 shared parser fixtures (codes, positions, statement kinds) |
| Friendly parser diagnostics EN/FA with line/column + suggestions and recovery | ✅ | ✅ | Never panics (proptest + prefix fuzzing) |
| Try-your-syntax panel with AST + token views + RTL code option | ✅ | ✅ | `workspace.rtlCode` persisted + undoable |
| Tree-walking interpreter (variables, functions/recursion, lists/maps, indexing, `len`, logic/arithmetic/comparison, short-circuit, step & recursion guards) | ✅ via IPC `run_program` | ✅ TS mirror locked by shared fixtures | 20 shared interpreter fixtures (output, variables, diagnostic code/position/permission) |
| Playground output console, variables inspector, step trace + time-travel slider | ✅ | ✅ | 5,000 step budget; Previous/Next/Latest + range slider; Ctrl/Cmd+Enter to run |
| Permission prompts for file/network built-ins | ✅ prompt + sandbox host | ⚠️ prompt shown; access unavailable with honest message | Allow once / Deny; browser stays fully sandboxed (documented) |
| Sandboxed file read/write | ✅ desktop app-data `sandbox/` folder, relative paths only, 1 MB limit, symlink/traversal guards | ❌ unavailable (friendly E6011) | No OS access arises from interpreter core; `Host` boundary only |
| Sandboxed network access | ⚠️ permission gate + friendly unavailable message | ❌ unavailable | Real network pack arrives Stage 08 / security hardening Stage 16 |
| Gradual type checker (dynamic skipped, inferred, strict) | ✅ via IPC `check_program` | ✅ TS mirror locked by 35 shared type fixtures (v7 re-audited) | Diagnostics with code/line/column, EN/FA message, hint and example |
| Type annotations: primitives, `list<T>`, `map<T>`, nullable `T?`, unions, generic functions `<T>` | ✅ | ✅ | Parsed into AST and checked; nullable requires null-safety feature (E7011) |
| Custom types: structs, enums, unions with designer editor and validation (E1010–E1012, cyclic guided fix) | ✅ | ✅ | Stored in IR `types`; old projects default to empty definitions |
| Runtime values for null, struct literals, struct fields, enum variants | ✅ | ✅ | Displayed in output/variables; runtime guards mirror type rules |
| Playground type gate, inferred type chips, bilingual example snippets | ✅ | ✅ | Run blocked on type errors in Inferred/Strict; Dynamic stays runtime-only |
| Rust source generation from AST (self-contained std-only Rust, dynamic runtime errors, safe string/identifier escaping) | ✅ via IPC `generate_rust` | ❌ honest notice (runs in Windows app) | Golden Rust snapshot + 15 shared conformance programs (v7 stage 75: fa ZWNJ, numeric edges, mixed fa/en stdlib) |
| Native executable build (Debug/Release/Size, strip, panic=abort, static CRT on Windows) | ✅ via IPC `build_native`, requires `rustc` in PATH | ❌ honest notice (no fake buttons) | Outputs in app-data `builds/`; friendly diagnostics + compiler output on failure |
| Interpreter ↔ native conformance (identical output) | ✅ Windows CI + Ubuntu CI compile & run real exes | n/a | 15 conformance cases incl. Unicode/escaping/structs/enums/null/generics/fa ZWNJ/numeric edges/mixed fa-en stdlib |
| WASM Rust generation + compile (`cdylib`, `syntaxia_run`/result ptr+len/memory) | ✅ via IPC `export_web`, requires `rustc` + `wasm32-unknown-unknown` target | ❌ honest notice (E8010 if called) | Size flags opt-level=z/panic=abort/strip/lto=fat; stdlib runtime grows the module (size bound test < 400 KB) |
| Three-way conformance: interpreter ↔ native exe ↔ WASM module | ✅ Ubuntu + Windows CI | ✅ interpreter via TS fixtures | 15 shared cases (incl. stdlib packs) byte-identical; Node `WebAssembly` runner; runtime-error case clean bilingual error without panic |
| Library packs IR (`language.packs`, 13 flags, safe old-project defaults) | ✅ | ✅ | Additive IR field; undoable/autosaved; registry `examples/fixtures/pack-registry.json` |
| Ready packs in interpreter + native + WASM: core, math, strings, lists & maps, JSON, dates/Jalali, games 2D, UI windows, crypto | ✅ all three backends | ✅ TS interpreter mirror (fixtures) | 55 functions incl. lists/maps helpers, seeded `random`/`randomInt`, `assert`/`error` (E6026); Unicode/Persian/emoji-aware; deterministic; shared fixtures + conformance cases; plain EN/FA per-function docs in-app and in docs/stdlib.md |
| Files/HTTP pack toggles | ✅ gate desktop sandbox built-ins (`files`/`http` flags) | ⚠️ toggles stored; access unavailable with honest E6011 | Native/WASM file/fetch stay friendly E8001; real HTTP pack later |
| Disabled pack diagnostics | ✅ E6020 runtime / E8015 codegen, bilingual | ✅ E6020 | Calls into off packs never silently no-op |
| Games 2D pack helpers (`distance`, `lerp`, `sign`, `rectOverlap`, `circleOverlap`, `sprite`) | ✅ pack toggle default on; E6020 when off; native/WASM parity | ✅ | Deterministic descriptors; validated sizes/radii E6022 |
| UI windows pack helpers (`panel`, `button`, `textInput`, `checkbox`) | ✅ pack toggle default on; E6020 when off; native/WASM parity | ✅ | Descriptor maps with boolean validation E6002; sizes E6022 |
| Planned packs (automation, SQLite) | ⚠️ listed with Stage 16 badges, no fake toggles | ⚠️ same | Remain honestly planned for Stage 16 |
| Live 2D canvas / window renderer | ❌ descriptors only (maps + toJson) | ❌ | Future preview/export consumer can render descriptors |
| VS Code extension generator (grammar, config, snippets, extension.js, README/LICENSE, golden example) | ✅ via IPC `export_vscode_extension` into app-data `builds/vscode/` | ❌ honest notice (E9000 if called) | Generated from IR; golden `examples/vscode/salam/` compared byte-for-byte |
| Deterministic VSIX package (stored ZIP + `extension.vsixmanifest` + `[Content_Types].xml`) | ✅ ready to install with `code --install-extension`, offline, no external zip/vsce dependency | ❌ | Unit tests verify ZIP entries, CRC32 and deterministic bytes |
| VS Code diagnostics & formatter | ✅ basic bracket/string diagnostics (setting to disable) + whitespace formatter | n/a | Honest limits documented; richer diagnostics can use compiled WASM later |
| Debugger hook | ⚠️ configuration provider hook `registerDebugHook` registered | n/a | Full Debug Adapter Protocol server not shipped yet |
| VS Code Marketplace publishing | ⚠️ generated folder/VSIX + instructions; `npx @vscode/vsce publish` is a user-run network step | n/a | Needs user's own publisher account/token; never requested/stored |
| Auto-generated docs from IR (README, getting started, reference, cookbook; EN + FA) | ✅ Markdown + offline HTML site exported via IPC `export_docs` into `builds/docs/` | ✅ In-app docs generated live from IR (`src/docs.ts`) | Golden `examples/docs/salam/` compared byte-for-byte; examples verified by parser/type-checker/interpreter |
| Runnable cookbook examples tested so they never rot | ✅ Generated examples checked and executed during generation; golden output files | ✅ Cookbook/tutorial Run buttons execute via bridge/interpreter with live output | Adaptive to keywords, braces/indentation, strict annotations, operators and packs |
| Animated in-app tutorial | ✅ Step-by-step guide with progress dots, transitions, Run this step | ✅ | CSS animation disabled under reduced-motion; EN/FA narration |
| Offline HTML docs site | ✅ Single-file white-gold `index.html` with EN + Persian RTL, dark mode, escaped text, no remote assets/scripts | n/a | Subtle CSS animation with prefers-reduced-motion; no JS required |
| Docs folder export | ✅ via IPC `export_docs`; validation refusal; paths/counts/elapsed shown | ❌ honest notice (E9100 if called); in-app tabs still work | Browser never shows fake export button |
| Free-form/prose docs or video tutorials | ❌ template-generated prose from IR/registry | same | Honest limit; AI prose can come in Stage 14 |
| Offline package catalog + install/uninstall (libraries written in user languages) | ✅ via IPC `list_packages`, `install_package`, `uninstall_package`; atomic lockfile in app-data `packages/` | ✅ TS mirror + localStorage lock; same 14 shared fixtures | Bundled catalog `examples/packages/registry.json` (Salam/Pixel/Core); packages target starter language ids |
| Semver constraints + dependency resolution | ✅ `*`, exact, `^`, `~`, `>=`, `<=`, `>`, `<`; dependency-first; cycle/missing/conflict diagnostics E1101–E1106 | ✅ locked by fixtures | Idempotent installs; uninstall blocked for dependents E1105 |
| Security scanning + explicit opt-in | ✅ W1101 file/network helpers block install until reviewed checkbox; W1102 large source warning; E1109 storage error | ✅ same | Static pattern scan; runtime permission prompts still apply |
| Package UI: Try example + Insert helpers | ✅ installed sources + example run through active bridge with live output; insert prepends source to playground (undoable/autosaved) | ✅ | Friendly empty state for languages with no packages |
| Remote package registry / publishing | ❌ offline bundled catalog only | ❌ | Stage 12 gallery covers community discovery offline-first; no accounts/network required |
| Bundled community gallery of languages + examples | ✅ `examples/gallery/languages.json` (8 entries incl. Nava, Mina) + Gallery modal | ✅ same catalog; all examples run via TS interpreter | Every bundled language validated; every example runs with type checking when active and matches expected output |
| Search, sort, live example runs, one-click install | ✅ search/sort featured-rating-name; Run example with live output; Use this language builds autosaved project (confirm when replacing) | ✅ | Imported/installed projects autosave like starter templates |
| Ratings | ✅ 5-star control, averaged with baseline, persisted in app-data `gallery/state.json` via IPC `load_gallery_state`/`save_gallery_state` | ✅ localStorage persistence, corruption-safe normalization | Per-device ratings; baseline editorial count; click same star clears |
| Share/import language bundles | ✅ Copy bundle JSON; validated import with duplicate protection + Imported badge persisted | ✅ | Validation: JSON/shape/slug/rating/examples/IR parse/zero validation errors; bilingual errors |
| Hosted gallery / moderation / global ratings | ❌ offline-first bundled catalog + clipboard bundles only | ❌ | No accounts/server/network; future hosted option would need owner infra |
| Optional offline copilot (suggest keywords, explain errors, generate examples, binding demos, design review) | ✅ top-bar Copilot modal; deterministic local IR/diagnostic analysis; no network/keys/telemetry | ✅ identical TS implementation + bridge calls | Applies keywords/code/fixes via normal reducer (undoable/autosaved); EN/FA intent chat |
| Copilot keyword alternatives | ✅ curated EN/FA alternatives filtered against current words | ✅ | Apply per English/Persian word with feedback; empty message when no ideas |
| Copilot problem explanations | ✅ design validation fixes + parser + type diagnostics with area, location, hints, examples, next step | ✅ | Healthy programs show positive message; one-click fixes reuse Checks actions |
| Copilot binding demos & examples | ✅ ready packs with keyword-correct samples; live Try sample; adaptive runnable examples | ✅ | Tests run every template's binding sample through the interpreter |
| Cloud LLM provider (bring your own key) | ❌ intentionally not wired | ❌ | Needs user secret, CSP network permission, egress consent + provider handling; local copilot covers documented actions offline |
| Copilot design review | ✅ warning/advice/tip findings (classes/async unimplemented, file/http pack mismatch, long keywords, short description, typing tips) | ✅ | Heuristic advice; validation remains blocking source of truth |
| Sandbox path hardening | ✅ relative paths inside app-data sandbox only; traversal/absolute/UNC/drive/ADS/NUL/reserved Windows names blocked; symlink read/write escapes blocked; 1 MB cap; Unicode/Persian names allowed | ⚠️ browser preview has no host file access (permission shown, E6011) | `crates/syntaxia-interpreter/tests/security.rs` + host tests |
| Package supply-chain scanning | ✅ W1101 file/network helpers, W1102 large source, W1103 hidden bidirectional controls (Trojan Source; Persian ZWNJ allowed), all gated by explicit consent checkbox; E1101–E1106 hard validation errors | ✅ identical TS mirror + shared fixtures incl. edge-bidi | Static scan is review aid; no cryptographic signatures yet |
| Gallery bundle security | ✅ IR/project validation, zero validation errors, duplicate-id rejection, hidden bidi controls rejected with bilingual error | ✅ same | Imported entries re-validated on every load |
| Webview CSP & capabilities | ✅ self-only scripts, IPC-only connect, no unsafe-eval, object/base/frame/worker/media none; capabilities only `core:default` | n/a (browser preview uses normal origin) | `scripts/security_checks.py` enforced in CI |
| Secret hygiene & CI policy checks | ✅ tracked `.env` forbidden; private key/GitHub/AWS/OpenAI token pattern scan; built HTML asset origin checks | n/a | Runs every Ubuntu CI push |
| Signed packages/auto-updates & clean-VM security audit | ❌ no signing keys/secrets in repo | ❌ | Tracked for Stage 17 Windows release (owner keys required) |
| Windows release artifacts (portable exe + NSIS current-user installer) | ✅ Windows CI builds both; versioned names `syntaxia-studio_0.1.0_x64[_setup].exe` | n/a | NSIS built by Tauri 2; WebView2 bootstrapper default |
| Release checksums & manifest | ✅ deterministic `SHA256SUMS.txt` + `release-manifest.json` with version/commit/sizes/hashes/signing status; notes EN/FA + LICENSE/SECURITY copied | n/a | `scripts/build_release_manifest.mjs` tested in Vitest; upload as `windows-app` artifact |
| Bilingual release notes | ✅ `docs/releases/0.1.0.en.md` + `.fa.md` copied to artifacts | n/a | Listed in manifest/checksums |
| Authenticode code signing | ❌ public 0.1.0 artifacts unsigned (owner certificate secret required) | n/a | Path/flags documented in docs/RELEASE-CHECKLIST.md; never store certs |
| Auto-update | ❌ not enabled in 0.1.0 (owner updater keypair + HTTPS manifest endpoint required) | n/a | Documented path/requirements in checklist; honest status |
| Clean-VM manual walkthrough Windows 10/11 | ⚠️ template (18 steps) + pending owner evidence; Windows CI runs on windows-latest | n/a | `docs/RELEASE-CHECKLIST.md` records exact verification/signing procedure |
| Localized builtin aliases (Persian function names) | ❌ deferred | ❌ | Builtin names are English identifiers; UI/diagnostics/docs fully EN/FA; tracked for a later stage |
| Single-file offline web widget (`widget.html`) | ✅ written to app-data `builds/web/` with `program.wasm` + `program.rs` | n/a | Wasm embedded as base64; no network; widget inline JS syntax-checked with `node --check`; widget size ~52 KB for Salam hello |
| Shareable language links (stateless URL hash) | ✅ `#share=` base64url project payload | ✅ same in preview | Drops derived output; size limit 12,000 chars; friendly E8011–E8014; hash cleared after opening; autosave continues |
| Embeddable playground widget (`embed.html`) | ✅ built by Vite; runs browser interpreter | ✅ | Editable source, Run, output/errors, Persian RTL labels, invalid-link screen; tested in Playwright incl. axe |
| Web export panel | ✅ **Export web widget** with busy/success/diagnostics/wasm size/paths/compiler output | ❌ honest capability notice (share/embed still work) | Desktop-only compilation; browser never shows dead buttons |
| Native/WASM file/network built-ins | ❌ friendly E8001 compile diagnostic | ❌ | Wasm shares the same E8001 gate; arrives with stdlib/security stages (08/16) |
| Nested function declarations in native builds | ❌ friendly E8004 diagnostic | ❌ | Top-level functions supported; hoisting planned later |
| Native unboxed numeric fast path (pure numeric programs; exact fallback otherwise) | ✅ f64 Rust for numbers/+ - */comparisons/bool/let/if/while/numeric functions; 107× Python loops | n/a | Semantics/errors preserved by falling back for strings/lists/maps/builtins/division/truthy-number |
| Benchmarks vs Python/JS published honestly (loops/recursion/strings/JSON/list updates) | ✅ Stage 19 scaled Linux baseline in BENCHMARKS.md; all five win vs Python and Node (loops 132×/8×, recursion 31.8×/5.1×, strings 2.3×/3.3×, JSON 4.3×/5×, list updates 1.4×/2.5×) | n/a | CI gates loops ≥60×, recursion ≥15×, strings ≥1.2×, JSON ≥1.25×, list updates ≥0.75×, binaries ≤2 MB |
| Scaled extreme workloads | ✅ loops 5M, fib(32), 10k appends, 2k JSON parses, 5k indexed list updates; outputs verified identical | n/a | Self-referential index-update borrow bug found & fixed via temporaries + conformance lock |
| Boxed mutable collections / string builder fast paths | ❌ dynamic runtime only (list update 1.4× Python, strings 2.3×) | n/a | Honest gap documented; future typed-list/rope optimizations |
| Windows native timings, Tauri exe cold start, clean-VM evidence | ⚠️ CI windows-latest build/tests + checksummed artifacts; manual timing/walkthrough pending owner hardware | ✅ browser preview cold start <1.5 s gate | Tracked in docs/RELEASE-CHECKLIST.md; no fabricated Windows numbers |
| Small playground program < 100 ms | ✅ Rust test median < 100 ms | ✅ Vitest browser interpreter median < 100 ms | Typical loop program |
| 5,000-block language smoothness | ✅ validation < 250 ms; reducer update < 50 ms; Custom Types list windowed (40 DOM blocks + Show more) | ✅ same | Actual 60 fps Windows profiling not automated yet |
| Cold start < 1.5 s | ⚠️ Windows Tauri executable timing remains Stage 17 release evidence | ✅ Playwright browser preview interactive welcome < 1.5 s | Measured in CI E2E |
| Full suites (HTTP server, file IO, sorting, hash maps) + Windows native timings | ❌ future Stage 16/17/19 | n/a | Requires stdlib file/network/collections caps; documented |
| Mutable lists & maps by index assignment (`xs[0] = 5`, `m["k"] = value`) | ✅ parser, type checker (E7004/E7008/E7020/E7021), interpreter, native codegen runtime helper, WASM | ✅ TS parser/interpreter/type checker fixtures | List whole/in-range E6012/E6002; map insert/overwrite text keys; failed writes leave data untouched; three-way conformance program |
| Parser diagnostics for index assignment | ✅ friendly bilingual E5005 for missing `]`/`=`; assignment operator flag gated | ✅ mirror | Examples suggest `items[0] = 5` |
| Type system not yet supported | classes/async runtime objects, generic custom types, first-class closures, flow-sensitive narrowing | same | Explicitly deferred and documented in docs/advanced-features.md + D-0049 |
| Execution features not yet supported | no closures/first-class functions, no class objects, bare `return` yields null; lists/maps now mutable by index/key | same | Explicitly deferred and documented |
| Execution features not yet supported | lists/maps read-only indexing, no closures/first-class functions, no class objects, bare `return` yields null | same | Documented clearly; later stages extend |
| Canvas zoom, minimap, snap guides | ❌ deferred (documented, no fake controls) | ❌ deferred | Visual block canvas work; tracked here until its dedicated increment |
| Share link + embed snippet | ✅ Share dialog | ✅ | Stateless URL hash, copy buttons |
| Community language gallery | ❌ planned Stage 12 | ❌ | Not shown as fake controls |
| Versioned IR (`irVersion: 1`) & project wrapper (`formatVersion: 1`) | ✅ | ✅ | Same JSON shapes; shared Rust/TS fixtures |
| Six starter languages (Salam, Bolt, Pixel, DataFlow, Core, Webby) | ✅ | ✅ | Same JSON files embedded/imported |
| Language identity editor (name, taglines, 9 words EN/FA, code word language) | ✅ | ✅ | Updates IR live |
| Validation + friendly EN/FA diagnostics + one-click fixes | ✅ | ✅ | Rust canonical + TS mirror; shared fixtures |
| Undo/redo (100 steps) + keyboard shortcuts | ✅ | ✅ | Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y |
| Autosave | ✅ atomic files + journal | ✅ localStorage mirror | Browser uses synchronous localStorage; desktop uses fsync'd atomic renames |
| Crash recovery + backup fallback + damaged-file preservation | ✅ project folder files | ✅ localStorage keys | Desktop: `project.json`, `autosave.journal.json`, `project.backup.json`, `*.corrupt.json` |
| Expert view of Language Definition IR | ✅ | ✅ | Read-only JSON expander |
| White & gold design, mascot, reduced motion, WCAG AA | ✅ | ✅ | axe + contrast tests in CI |
| English + full Persian RTL, Vazirmatn + IBM Plex Sans Arabic + Inter + JetBrains Mono, Persian numerals, Jalali dates | ✅ | ✅ | Fonts bundled via `@fontsource` |
| Native Windows executable / NSIS installer | ✅ build pipeline (`tauri build`) | ❌ | Native build tools belong to the desktop app |
| Compiler/interpreter/playground execution | ✅ | ✅ | Interpreters + WASM backend implemented; see rows above |
| WASM export | ✅ via IPC `export_web` + single-file widget | ⚠️ share/embed widget runs TS interpreter; compilation needs desktop + Rust wasm target | Honest notice in Web export panel; no fake compile button in browser |
| Auto-updater & code signing | ❌ planned Stage 17 | n/a | Needs owner account/secrets at that stage |

## Error handling

Both modes map storage, parse, template and unexpected errors to friendly
bilingual messages. No raw stack traces are shown. Browser localStorage failures
produce the same `E3002` friendly save error plus a retry button; desktop write
failures keep the journal for recovery.

## v6 Stage 65 — Hidden language depth truth

- **Persian keyword ZWNJ / letter variants (v6):** both the Rust lexer
  (`normalize_keyword_word`) and the TypeScript mirror normalise ZWNJ/ZWJ
  formatting characters and Arabic ي/ك spellings when matching keywords, so
  `چاپ‌کن` / `چاپ‌كن` resolve to the same keyword role while ZWNJ inside
  ordinary identifiers stays an identifier. Tested in `src/parser.test.ts` and
  `crates/syntaxia-compiler/tests/parser_cases.rs`.
- **Existing depth (verified by existing suites):** numbers (f64), Unicode/
  Persian text, lists/maps with index assignment, functions/recursion guards,
  gradual typing (dynamic/inferred/strict), 9 ready stdlib packs (core, math,
  strings, lists/maps, JSON, dates/Jalali, games 2D, UI descriptors, crypto),
  plain fa/en error catalog with Show-me-where, block↔text round-trip tests,
  interpreter/native/WASM conformance, corrupt-file and old-format tests.
- **Honest gaps (not shipped in 6.0.0; candidate v7):** first-class closures/
  classes/async, dedicated `maybe`/optional type syntax, `break`/`continue`
  and try/catch block faces (error handling today is via stdlib `assert`/
  `error` helpers), automation/SQLite packs, real network pack. These are
  explicitly listed here and in PROGRESS rather than silently stubbed.


## v6.0.0 release status

Version 6.0.0 ships the calm/alive/light/deep update: measured canvas 90.6–92.5%, animation catalog with reduced-motion toggle, visual debugger, keyboard block reorder, floating inspector, 10k-block virtualisation, Persian ZWNJ keyword normalization, and v6 perf gates. Honest gaps and owner-only signing blocker are listed in `docs/113-v6-acceptance.md` and `docs/releases/6.0.0.en.md`.

## v7 (7.0.0) capability diff vs v6 — stage 78

Nothing from v6 was removed or silently hidden; new surface is canvas-first and
older depth stays behind the quiet More door / command palette.

| Capability | v7 status | Notes |
| --- | --- | --- |
| Canvas-first shell: 44px top bar, 56px logical rail (mirrors in RTL), floating overlay panels, focus mode | ✅ added | Panels never resize canvas; one panel at a time; size remembered per project in UI state (not IR). Min canvas 93.1% measured. |
| Contextual tips engine (6 triggers, one at a time, two-step dismissal, per-project persistence) | ✅ added | en/fa strings ≤90 chars; tip catalogue locked by tests. |
| Block canvas depth: 25–400% transform zoom, fit, pan (drag/space/keys/wheel), minimap overlay, status whisper | ✅ added | 200/500/10k block tests; quality tiers under 4× throttle. |
| Design system 5.0 (white-gold evolved + night workshop dark tokens, text-layout primitives, 16/16 AA contrast) | ✅ added | Bilingual vertical-text regression matrix + CSS/contrast lints in CI. |
| Gold-thread motion catalog + reduced motion + quality tiers (Auto/Full/Light/Minimal) | ✅ added | Transform/opacity only; silent (no sound added). |
| Requires/ensures contracts + property tests + lexer round-trip + three-backend runtime-error parity test | ✅ added | 15-case conformance corpus remains green; no generated-code stubs. |
| Creator corner in About (“Made by Amin” / «ساختهٔ امین», Telegram: @mozrd, LTR-isolated, plain text) | ✅ added | Reached from overflow, palette and Quick settings; hidden from home/canvas. |
| Human copy pass + blocking copy lint (en/fa) + rewritten READMEs | ✅ added | 0 banned patterns in 25 scanned files; catalogue parity enforced. |
| v7 weak-system gates (initial JS+CSS gzip vs v6+5%, font payload, lazy chunks, cold/heap/run/typing/frame budgets) | ✅ added | `scripts/check_v7_perf.mjs` in both CI jobs; guide wizard lazy chunk keeps initial bundle +2.6% vs v6. |
| Closures/classes/async, inline ask stdin, hosted gallery, Authenticode signing, clean-VM walkthrough | ⚠️ unchanged honest limits | Same as v6; not silently claimed. |
