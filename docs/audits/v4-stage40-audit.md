# Stage 40 — v4 truth audit & foundation

Date: 2026-12-23. Scope: re-verify the v3 (3.0.0) claims before building v4.
Evidence was collected from the repository, CI, local test/build runs and a
production-preview Chromium measurement. No feature claim here is taken from an
earlier PROGRESS line without re-checking the source or CI.

## 1. Repository & CI truth

| Claim | Verified evidence |
| --- | --- |
| v3 release commit 3.0.0 | `65c3eb2 chore(release): stage 39 release 3.0.0...` on `main`; version strings are `3.0.0` in `package.json`, `Cargo.toml`, `src-tauri/tauri.conf.json` and `src/bridge/browser.ts`. |
| v3 CI green on main | GitHub Actions run [`51274100321`](https://github.com/khiyarusa/syntaxia-studio/actions/runs/51274100321) on `65c3eb2`: **success** for both *Web, core & accessibility (Ubuntu)* and *Windows desktop app (Tauri 2)*. |
| v4 plan commit | `15d99a1 docs(v4): mega update plan stages 40-49`; run [`51305721798`](https://github.com/khiyarusa/syntaxia-studio/actions/runs/51305721798): **success** (Ubuntu + Windows). |
| Working tree before Stage 40 | `git status --short` clean; branched from `15d99a1`; `git pull --ff-only` up to date. |
| Windows artifacts | Latest green run `51305721798` uploaded `windows-app` artifact: **8,317,004 bytes** (~7.93 MiB) containing exe + NSIS installer + manifest/checksums. |
| Browser preview build | `dist/` is built by `npm run build`; main JS + lazy chunks and fonts are local (no remote assets), checked by `scripts/security_checks.py`. |
| Dependency audit | `npm audit --omit=dev` → **0 vulnerabilities**; `npm audit` (all deps) → **0 vulnerabilities**. `npm outdated` shows only major upgrades available (see §5). |
| Full unit suite | Run locally on `15d99a1`: see `PROGRESS.md` Stage 40 evidence (baseline 36 files / 367 Vitest tests, all passing; timing ≥3 min in jsdom, CI runs the same suite). |
| Rust/TS suites | On green run `51274100321`, Ubuntu CI executed `cargo clippy` (8 core crates), all Rust unit/integration/property tests, examples, and 54 Playwright flows; Windows CI executed workspace `cargo test --workspace` and `tauri build`. |

### Honest gaps found in the claims

- Earlier `PROGRESS.md` text is long and contains some superseded rows (for
  example the capability matrix lists both "Canvas zoom/minimap deferred" and
  later rows for features added in v2/v3). The capability matrix was not
  rewritten during v3; it is now treated as a historical document and the
  inventory below is the current truth.
- Windows Tauri cold-start/RAM numbers are still not measured on physical
  Windows hardware; only the Chromium preview is measured here.
- The auto-updater and Authenticode signing remain owner-secret items (already
  documented in release notes); they are not claimed as done.

## 2. Current inventory (solid / shallow / broken / confusing)

Legend: **solid** = works end to end and a beginner can succeed; **shallow** =
exists but limited or needs expert reading; **broken** = known defect;
**confusing** = wording or flow risks misunderstanding.

### Screens and panels

| Surface | Status | Notes |
| --- | --- | --- |
| Home (3 choices) | solid | Quiet 3-choice home, Continue disabled with explanation when empty, settings/language toggle. |
| Create / template picker | solid | 6 starter templates + guided wizard entry; template file import/export behind More options. |
| Guided wizard | solid | 5 steps, live preview/test, resumable/skippable, creates real project. |
| Editor shell / About your language | solid | Identity + 9 keywords EN/FA, undo/redo, autosave, More options disclosure. |
| Designer card (typing/syntax/operators/features) | solid | IR-backed, warnings + one-click fixes W1003–W1006. |
| Types editor | solid | Structs/enums/unions with cycle repair and 40-row window. |
| Block studio | shallow | Drag/duplicate/delete/keyboard/tidy/search/favorites work, but canvas is a card inside the editor, no zoom/minimap/floating panels/copy-paste/where-used; slow-ish at 500 blocks (~2.8 s render in preview). Scheduled Stage 42. |
| Parser panel | solid | Live parse, diagnostics, AST/tokens, RTL code toggle, Persian offsets. |
| Playground / trace | shallow | Run, output, variables, trace slider, type gate, permissions; no live debounced run, breakpoints, call-stack description or watch panel. Scheduled Stage 44. |
| Docs panel | solid | Guide/reference/cookbook/tutorial generated from IR, runnable examples. |
| Native build panel | shallow | Works via desktop bridge + rustc; browser honest notice; build UX basic. |
| Web export panel | shallow | WASM widget export via desktop bridge; browser honest notice. |
| VS Code panel | solid | Deterministic folder + VSIX export with honest install hint. |
| Packs panel | solid | 13 packs, 4 planned honestly marked, docs/samples. |
| Packages panel | solid | Offline catalog, semver resolution, security scan, lockfile, insert/run helpers. |
| Gallery dialog | shallow | Bundled offline catalog, search/sort, ratings, bundle import/clipboard; no queue/anti-spam state, no hosted sync. Scheduled Stage 46. |
| Learn dialog (quests/examples) | shallow | 5 quests + example gallery + progress; no certificates, contextual help search or “what is this?” on every panel. Scheduled Stage 45. |
| Copilot dialog | solid | Offline deterministic suggestions/explanations/fixes; no network AI by design. |
| Share dialog | solid | Stateless link + embed snippet; copy buttons; size validation. |
| Preferences/Settings | solid | Simple + More settings, theme, language, numerals, contrast, sound, advanced; no density mode or adaptive quality. Scheduled Stages 41/47. |
| About / Shortcuts / Confirm / Banners | solid | Bilingual, focus-trapped, accessible. |
| Error cards (`HumanErrorCard`) | solid | Plain title/cause/fix, Fix it for me, Show me where, collapsed ELI5/details. |
| First-run wizard component | broken (dead) | `src/components/FirstRunWizard.tsx` was unused since v3; removed in Stage 40. |

### Block families

Let/assign/print/if/else/while/function/return/comment/assert are implemented
and round-trip through `serializeBlocks` → parser/interpreter. The block
family is **shallow** for v4: copy/paste, find, minimap, zoom, usage lookup and
virtualization are missing; nested containers render everything at once.

### Language features

- Lexer/parser (indentation + braces, EN/FA keywords, Unicode/Persian
  identifiers, Persian digits, comments, operators, lists/maps, functions,
  control flow, indexing, member/enum access, type annotations, generics,
  struct literals): **solid**.
- Type checker (dynamic/inferred/strict, primitives, lists/maps, nullable,
  unions, structs/enums, generic functions, cycle diagnostics): **solid**, but
  no flow narrowing/classes/async objects — documented limits.
- Interpreter (bounded steps/depth, variables, functions/recursion, mutable
  lists/maps, stdlib packs, sandboxed file host, trace): **solid/shallow** —
  no closures/classes/async runtime; network honestly unavailable.
- Grammar generation: EBNF emitted from IR; richer grammar metadata
  (associativity, literal formats, comments configuration) not yet in IR —
  scheduled Stage 43.
- Stdlib: 55 functions across core/math/strings/lists/JSON/dates/games/UI/crypto,
  tested across interpreter/native/WASM; depth uneven (some packs have only a
  few helpers) — scheduled Stage 43 audit/deepening.
- Keyword languages: EN and FA spellings per slot, one language selected at a
  time; mixing keyword languages in one language is not yet supported —
  scheduled Stage 43.
- Migration: old fields default safely; no explicit project format migration
  summary yet — scheduled Stage 43.

### Export targets

| Target | Status |
| --- | --- |
| Native executable (Rust transpilation) | solid in desktop + Windows CI; browser honest notice |
| WASM widget / web export | solid in desktop + CI conformance; browser honest notice; share/embed work in browser |
| VS Code extension + VSIX | solid, deterministic, tests |
| Docs site (Markdown + offline HTML) | solid, golden-tested |
| Example pack / language file | solid |
| Gallery bundle | solid parse/validate; shallow ecosystem features (Stage 46) |

## 3. Dead code / duplicate paths

- Removed in Stage 40 (provably safe): `src/components/FirstRunWizard.tsx` —
  no imports anywhere in `src/` or `e2e/`, no tests reference it; it was the
  deleted v1 tour kept as an orphan file.
- Kept and scheduled (not removed because tests or capabilities rely on them
  or they are intentionally reachable expert paths): duplicate legacy rows in
  `docs/capability-matrix.md` (documentation debt), old i18n keys that still
  serve expert dialogs. No other orphan component or source file was found by
  an import scan.

## 4. Baseline metrics (Stage 47 must beat these)

Environment: Linux x86_64 dev box (2 vCPU), headless Chromium 1260, production
`dist/` served by `vite preview`, 1440×960 viewport, local run 2026-12-23.
`docs/audits/v4-stage40-baselines.json` stores the raw medians.
Windows Tauri numbers are NOT claimed here and remain a release-owner check.

| Metric | Baseline | How measured |
| --- | --- | --- |
| Cold start (preview → home heading visible) | **~700 ms** warm (678–717 ms); 2.9 s first-ever server hit | Playwright navigation timer, two warm runs |
| Browser JS heap at idle home | **3.5 MB** | CDP `Performance.getMetrics` `JSHeapUsedSize` |
| Browser JS heap, project loaded (Salam) | **~6.9 MB** | same, after opening saved project |
| Browser JS heap, 500-block project | **~12 MB** | same, after opening project with 500 blocks |
| Installer artifact size (`windows-app` zip on CI) | **8,317,004 B** (~7.93 MiB) | GitHub Actions artifact metadata run `51305721798` |
| Main bundle | **355.92 kB raw / 100.45 kB gzip** (+17 lazy chunks) | Stage 39 build record; re-checked by build |
| Canvas with 500 blocks: cards rendered | 500 cards all mounted; **~2.8–3.2 s** to visible editor | Playwright timer |
| Canvas RAF with 500 blocks | **~50 fps** headless preview (49–52) | 1-second requestAnimationFrame count |
| Playground run click → output visible | **~0.4–0.6 s** including UI + 50 ms settle; interpreter core median **< 100 ms** | Playwright timer + `src/performance.test.tsx` |
| Screen switch budget | < 100 ms target; jsdom guard < 250 ms | `src/optimization.test.tsx` |

## 5. Dependency audit

- npm production + dev audit: **0 vulnerabilities** (2026-12-23).
- Major upgrades deliberately pinned for v4 stability (breaking major, not
  security fixes): TypeScript 5.9 → 7.x, Vite 7 → 8, Vitest 3 → 5, ESLint 9 →
  10, `@eslint/js` 9 → 10, `eslint-plugin-react-hooks` 5 → 7, `jsdom` 26 → 31,
  `@vitejs/plugin-react` 5 → 6, `@testing-library/jest-dom` 6 → 8, `@types/node`
  22 → 26. Reasons: major toolchain churn risks CI or Node 22 runner
  compatibility and is outside the v4 feature mandate; no known vulnerability
  requires them. `typescript-eslint` patch 8.76 → 8.77 is safe to take with a
  lockfile refresh if needed; left pinned in `package-lock.json` to keep Stage
  40 behavior-identical.
- Rust dependencies are locked by `Cargo.lock`; CI runs clippy/tests on the
  locked graph. No advisory scanner is installed locally; owner can run
  `cargo audit` in a network-enabled job later (not claimed as green here).

## 6. Stage 40 acceptance

- [x] Audit document pushed (`docs/audits/v4-stage40-audit.md`) with commit
  SHAs, CI run links, test/inventory/dependency evidence.
- [x] Baseline metrics captured and stored (`docs/audits/v4-stage40-baselines.json`).
- [x] Provably-safe dead file removed (`FirstRunWizard.tsx`); no behavior change.
- [x] CI green on Ubuntu + Windows (recorded in `PROGRESS.md` evidence line).
