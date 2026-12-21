# Capability Matrix — Stage 06 (Rust Codegen Native)

The product target is the Tauri 2 Windows 10/11 app. The browser preview exists
for development, tests and the future web export; it is clearly labelled in the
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
| Gradual type checker (dynamic skipped, inferred, strict) | ✅ via IPC `check_program` | ✅ TS mirror locked by 25 shared type fixtures | Diagnostics with code/line/column, EN/FA message, hint and example |
| Type annotations: primitives, `list<T>`, `map<T>`, nullable `T?`, unions, generic functions `<T>` | ✅ | ✅ | Parsed into AST and checked; nullable requires null-safety feature (E7011) |
| Custom types: structs, enums, unions with designer editor and validation (E1010–E1012, cyclic guided fix) | ✅ | ✅ | Stored in IR `types`; old projects default to empty definitions |
| Runtime values for null, struct literals, struct fields, enum variants | ✅ | ✅ | Displayed in output/variables; runtime guards mirror type rules |
| Playground type gate, inferred type chips, bilingual example snippets | ✅ | ✅ | Run blocked on type errors in Inferred/Strict; Dynamic stays runtime-only |
| Rust source generation from AST (self-contained std-only Rust, dynamic runtime errors, safe string/identifier escaping) | ✅ via IPC `generate_rust` | ❌ honest notice (runs in Windows app) | Golden Rust snapshot + 6 shared conformance programs |
| Native executable build (Debug/Release/Size, strip, panic=abort, static CRT on Windows) | ✅ via IPC `build_native`, requires `rustc` in PATH | ❌ honest notice (no fake buttons) | Outputs in app-data `builds/`; friendly diagnostics + compiler output on failure |
| Interpreter ↔ native conformance (identical output) | ✅ Windows CI + Ubuntu CI compile & run real exes | n/a | 6 conformance cases incl. Unicode/escapes/structs/enums/null/generics |
| Native file/network built-ins | ❌ friendly E8001 compile diagnostic | ❌ | Arrives with stdlib/security stages (08/16); interpreter prompts remain |
| Nested function declarations in native builds | ❌ friendly E8004 diagnostic | ❌ | Top-level functions supported; hoisting planned later |
| Benchmarks vs Python/JS published honestly (loops/recursion/strings) | ✅ Linux baseline in BENCHMARKS.md incl. loop loss to Node | n/a | Full Windows suite/regression gates Stage 15/19 |
| Type system not yet supported | classes/async runtime objects, generic custom types, first-class closures, flow-sensitive narrowing | same | Documented; Stage 18/08 extend language features |
| Execution features not yet supported | lists/maps read-only indexing, no closures/first-class functions, no class objects, bare `return` yields null | same | Documented clearly; later stages extend |
| Canvas zoom, minimap, snap guides | ❌ deferred (documented, no fake controls) | ❌ deferred | Visual block canvas work; tracked here until its dedicated increment |
| Build button / share / gallery | ❌ planned Stage 06/12 | ❌ planned Stage 12 | Not shown as fake controls |
| Versioned IR (`irVersion: 1`) & project wrapper (`formatVersion: 1`) | ✅ | ✅ | Same JSON shapes; shared Rust/TS fixtures |
| Five starter languages (Salam, Bolt, Pixel, DataFlow, Core) | ✅ | ✅ | Same JSON files embedded/imported |
| Language identity editor (name, taglines, 9 words EN/FA, code word language) | ✅ | ✅ | Updates IR live |
| Validation + friendly EN/FA diagnostics + one-click fixes | ✅ | ✅ | Rust canonical + TS mirror; shared fixtures |
| Undo/redo (100 steps) + keyboard shortcuts | ✅ | ✅ | Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y |
| Autosave | ✅ atomic files + journal | ✅ localStorage mirror | Browser uses synchronous localStorage; desktop uses fsync'd atomic renames |
| Crash recovery + backup fallback + damaged-file preservation | ✅ project folder files | ✅ localStorage keys | Desktop: `project.json`, `autosave.journal.json`, `project.backup.json`, `*.corrupt.json` |
| Expert view of Language Definition IR | ✅ | ✅ | Read-only JSON expander |
| White & gold design, mascot, reduced motion, WCAG AA | ✅ | ✅ | axe + contrast tests in CI |
| English + full Persian RTL, Vazirmatn + IBM Plex Sans Arabic + Inter + JetBrains Mono, Persian numerals, Jalali dates | ✅ | ✅ | Fonts bundled via `@fontsource` |
| Native Windows executable / NSIS installer | ✅ build pipeline (`tauri build`) | ❌ | Native build tools belong to the desktop app (Stage 06 expands codegen) |
| Compiler/interpreter/playground execution | ❌ planned Stage 04+ | ❌ planned Stage 04+ | Not present yet — no fake buttons |
| WASM export | ❌ planned Stage 07 | ❌ planned Stage 07 | Browser preview is a UI preview, not WASM output |
| Auto-updater & code signing | ❌ planned Stage 17 | n/a | Needs owner account/secrets at that stage |

## Error handling

Both modes map storage, parse, template and unexpected errors to friendly
bilingual messages. No raw stack traces are shown. Browser localStorage failures
produce the same `E3002` friendly save error plus a retry button; desktop write
failures keep the journal for recovery.
