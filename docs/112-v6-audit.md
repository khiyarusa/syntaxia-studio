# Stage 60 — v6 truth audit: census, baselines, delete/demote list

Date: 2026-12-23. Measured on the **v5.0.0 production build** (`dist/`, commit
`f8744d8`) with real Playwright Chromium DOM measurements from
`scripts/v6_audit.mjs`, viewports 1280×800 and 1024×640, English and Persian,
light and dark. Raw data: [`docs/112-v6-audit.json`](112-v6-audit.json).
Baseline screenshots: `docs/screenshots/v6-baseline/` (104 PNGs, 7.3 MB:
13 states × 8 language/theme/size combos, animations disabled for deterministic
capture).

## 1. Surface & clutter census

13 states were captured and measured across all 8 combos: home, examples
panel, guided steps 1–5, studio, intent bar results, Ctrl+K palette, Advanced
panel, All-blocks panel, and the Run/result panel. **Every** state passed the
census gates: primary actions ≤ 3, canvas ≥ 80%, zero banned jargon, zero
horizontal overflow, ≤ 1 floating panel.

| State | Visible buttons (range across 8 combos) | Primary actions (max) | Canvas % (range) | Visible dialogs | Jargon hits (text+aria+tooltips) | Icon-only unlabeled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 5 | 3 | 90.6–92.5% | 0 | 0 | 0 |
| Examples panel | 9 | 3 | 90.6–92.5% | 1 | 0 | 0 |
| Guided step 1 (name) | 5 | 1 | 90.6–92.5% | 1 | 0 | 0 |
| Guided step 2 (word) | 6 | 1 | 90.6–92.5% | 1 | 0 | 0 |
| Guided step 3 (block) | 7 | 1 | 90.6–92.5% | 1 | 0 | 0 |
| Guided step 4 (Run) | 6 | 1 | 90.6–92.5% | 1 | 0 | 0 |
| Guided step 5 (output) | 4 | 1 | 90.6–92.5% | 1 | 0 | 0 |
| Studio canvas | 16 | 1 | 90.6–92.5% | 0 | 0 | 0 |
| Intent results | 17–19 | 1 | 90.6–92.5% | 0 | 0 | 0 |
| Ctrl+K palette | 25 | 1 | 90.6–92.5% | 1 | 0 | 0 |
| Advanced panel | 42 | 1 | 90.6–92.5% | 1 | 0 (allowed jargon inside Advanced only) | 0 |
| All blocks panel | 31 | 1 | 90.6–92.5% | 1 | 0 | 0 |
| Run/result panel | 19 | 1 | 90.6–92.5% | 1 | 0 | 0 |

Measured across all 104 state records:
- **Minimum canvas share: 90.6%** (1024×640; 92.5% at 1280×800), fa and en,
  light and dark identical — above the 88% v6 target already.
- **Maximum primary actions: 3** (Home only: the 3 required cards).
- **Total jargon hits: 0** across visible text plus `aria-label`, `title`,
  `placeholder` and `alt` (extended plan §7.3 word list: adds
  compile/compiler, bytecode, opcode, stack trace, exception class names and
  their Persian equivalents). The Advanced panel's internal labels were also
  scanned separately and currently contain no banned jargon either.
- **Icon-only controls without plain labels: 0**; every `×` close button has a
  plain `aria-label`.
- **Zero horizontal overflow** in all 104 records.

### Always-visible chrome inventory (studio)

Default studio chrome: brand mark + project name, `▶ Run` (primary), `Save`
button + save-state dot (live region), `Undo`, `Redo`, fa/en `LanguageToggle`,
quiet `Advanced` button, intent bar, sentence whisper, bottom tray (7 blocks +
`All blocks`), tray hint. Everything else floats. This matches the rule-4
allowlist (Run, save whisper, undo, redo, fa/en, Advanced, intent) plus the
canvas-owned sentence/tray/board.

Notes / candidates found:
- `Save` button and the save-state dot are two adjacent controls for the same
  autosave state (redundant entry point; candidate to merge in stage 62).
- Home language picker is a pair of flag buttons (`V5LangPick`) while studio
  uses `LanguageToggle` — two implementations of one setting (candidate to
  unify in stage 61/62).
- Undo/redo buttons carry no visible shortcut hint yet (stage 62 task).
- Intent results show plain suggestions; `role="option"` buttons are reachable
  by keyboard via Enter on the first result; full arrow-key navigation is a
  stage 62 candidate.
- Palette list uses `role="option"` buttons without arrow-key roving focus
  (candidate stage 62).

### Duplicate entry points / panel depth

- One-panel invariant holds in all records (`maxDialogsOpen = 1`), including
  Advanced opened from the top bar after closing palette.
- Panel depth is 1 from canvas for every panel; Advanced topic views replace the
  topic body inside the same floating panel.
- Duplicate discovery paths still present (all intentional/reachable, census
  confirms they are not simultaneously visible): palette + top-bar Advanced;
  home card 2 + Advanced starters; intent actions + tray; LegacyApp stored
  expert flag + Advanced. No default-surface duplication was added.

## 2. Animation census

Static CSS scan of `src/styles/v5.css` (`animationCensus` in the JSON):
- **15** `transition`/`animation` declarations; **0 layout-affecting** (no
  width/height/top/left/margin/padding/font-size animations).
- **10 paint-heavy declarations** (animated `background`, `border-color` or
  `box-shadow` alongside transform): lines 126, 221, 309, 348, 450, 665, 802,
  886, 975, 1025. None animate layout; stage 63 will replace or keep only the
  transform/opacity parts.
- **4 keyframes** (`v5-fade-in` line 1184, `v5-nudge` 1192, `v5-squash` 1200,
  `v5-shake` 1211): all animate `transform` only.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` exists (line
  1248) and was verified in a Playwright `reducedMotion: 'reduce'` context:
  card transition/animation durations become `1e-05s` (effectively instant).
  Coverage gap: no in-app Advanced reduced-motion toggle yet (stage 63 task).
- **Hidden-window timers:** default v5 sources use only short one-shot
  `setTimeout`s (12 calls across V5App/V5Editor/V5Guided; 0 `setInterval`,
  0 visibility-pause logic); legacy Mascot has no timer. Stage 63 must make
  toast/celebration timers visibility-aware and pause them when hidden.

### Interactive element classification (DOM computed style)

Every visible interactive control was classified as animated (non-zero
transition duration or running animation) vs static. Summary across states:
- Studio: 16/19 controls animated; 3 static (intent label-only input, block
  remove button, and one disabled/plain control).
- Home: 6 animated, 1 static (the screen-reader file input).
- Guided: 4–7 animated per step, 2 static (file input + close-panel text link).
- Gaps against the §5.3 catalog: no press/squash on primary Run, no running
  breath pulse + progress whisper, no spring-from-anchor panel translate/scale,
  no tray stagger, no drag-over socket glow, no guilty-block pulse sequence, no
  toast/undo component, no slider/segmented/toggle components, no mascot states,
  no skeleton shimmer, no export-progress checklist, no window-resize
  re-anchor animation, no celebration confetti/mascot jump (only a text line).
  Stage 63 owns the full catalog; stage 61 supplies the components.

### Frame traces (CDP CPU throttle 4×, 1280×800, en light, 2-core CI proxy box)

| Scenario | Frames sampled | p95 frame ms | Max frame ms | Long tasks (>50ms) | Max long task |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home → guided transition | 12 | 66.6 | 66.6 | 1 | 64 ms |
| Panel open (Ctrl+K) | 1 | 61.0 | 61.0 | 0 | 0 |
| Tray drag across board | 24 | 100.0 | 112.0 | 0 | 0 |
| Run → result | 4 | 100.1 | 100.1 | 1 | 82 ms |

Honest read: on this weak 2-core/2 GB box under 4× throttle the **p95 ≤ 16.7 ms
budget is not met** in any scenario yet (short sample windows and slow frames;
guided transition and Run each show one >50 ms long task). This is the stage 63
baseline to beat, not a pass. No layout-affecting animation was found; the cost
is paint-heavy transitions, mount/screenshot work and the interpreter call.

## 3. Performance baseline

Production preview build (`dist/`), Playwright Chromium headless, 1280×800.

| Metric | Budget | Measured | Verdict |
| --- | ---: | ---: | --- |
| Cold start → interactive home | < 1500 ms | median **119 ms** (max 278 ms) | PASS |
| Home → studio (new language via guide skip) | < 300 ms perceived | median **500 ms** | FAIL — optimize in stage 67 (lazy guide + skip currently builds project + sample) |
| Run → output/error panel visible | < 900 ms | median **278 ms** | PASS |
| Palette keystroke → DOM commit proxy | < 16 ms | median **27.3 ms** (samples 6.1–46.8) | FAIL — instrument/optimize in stage 62/67 |
| Intent keystroke → DOM commit proxy | < 16 ms | median **4.2 ms** | PASS |
| Idle renderer JS heap | < 250 MB | **19.6 MB** | PASS (note: higher than v5's 10.8 MB because measurement included the audit page state after flows) |
| Main JS raw / gzip | ≤ 430,080 / ≤ 128,000 B | **305,136 B / 88,332 B** | PASS (matches v5 baseline) |
| Main CSS raw / gzip | not regressed | **49,612 B / 17,236 B** | PASS |
| Lazy JS chunks | ≥ 15 | **21** lazy (22 total) | PASS |
| Installer size | >10% growth needs DECISIONS | **3,944,068 B** (v5 NSIS baseline) | baseline recorded |
| Screenshot matrix runtime | CI practical | 104 shots captured in this audit run; recorded in CI duration | recorded |
| Autosave atomic/journal | unchanged | existing storage tests cover; no new writes added in stage 60 | PASS (suite) |
| Rust parse/typecheck latency + cancellation | debounced/cancellable | Rust core benches pass `benchmarks/check_budgets.py`; browser Run proxy includes parse+typecheck+run at 278 ms median; UI bound is 1500 ms race + 2000 maxSteps (unit-tested). No dedicated Rust parse/typecheck latency bench yet — stage 67 owns it. | partial, recorded honestly |

Search pure-function latency is gated in unit tests (`src/v6Bench.test.ts`:
palette/intent/blocks search over the full catalog < 16 ms per keystroke); the
browser DOM-commit proxy above includes React render/scheduler cost.

Locked CI gates for v6 (added this stage):
- `e2e/v6-census.spec.ts`: every default/panel state in en-light and fa-dark
  at both sizes must have canvas ≥ 88%, primary actions ≤ 3, zero jargon
  (visible text + aria/title/placeholder/alt), ≤ 1 dialog, zero overflow.
- Existing `e2e/v5-acceptance.spec.ts` keeps the ≥ 80% floor and cold start
  < 1.5 s gates; existing `scripts/check_v4_perf.mjs` keeps bundle/chunk gates.
- `src/v6Bench.test.ts`: search per keystroke < 16 ms on full catalog.
- `docs/perf-budgets.json` extended with v6 proxy budgets (below).

## 4. Depth honesty audit

| Capability | State | Evidence / truth |
| --- | --- | --- |
| Language design (keywords fa/en, typing, 9 features, custom types, grammar import, operators, comments) | **Real** | TS+Rust fixture loops (`typeChecker.test.ts`, `parser.test.ts`, `grammarImport.ts`, Rust crate tests in CI). |
| Language depth gaps | **Honest gap** | No first-class closures/classes/async; lists/maps mutate by index; recursion guarded. Documented in `docs/capability-matrix.md` + `advanced-features.md`. Stage 65 adds optional/maybe, error-handling blocks, more stdlib packs behind Advanced. |
| Standard library packs | **Real (9 of 13 ready flags)** | Core, math, strings, lists/maps, JSON, dates/Jalali, games 2D, UI descriptors, crypto implemented in interpreter + Rust native + WASM; 55 helpers per matrix; `stdlib26.test.ts`, conformance cases. Files/http are sandbox-gated/desktop only; automation/SQLite remain planned (honest badges). |
| Playground Run + errors | **Real** | Bounded interpreter, 200-line cap, plain error card, Show me where highlight, 1500 ms UI timeout; `V5App.test.tsx`, `model.test.ts`, e2e. Cancellation is timeout-bounded, not an explicit user cancel button (stage 66). |
| Visual debugger | **Partial / stub by v6 definition** | Legacy Playground has step trace + time-travel slider (tested in `interpreter.test.ts`), VS Code debug hook is configuration-only; no calm block-by-block visual debugger in v5 default. Stage 66 builds it. |
| Native executable export | **Real (desktop/Windows app)** | Rust codegen + `build_native` via IPC; interpreter↔native conformance in Ubuntu+Windows CI; browser shows honest notice. |
| WASM / web export | **Real (desktop) + honest browser limit** | `export_web` + single-file widget; three-way interpreter/native/WASM conformance in CI; browser shows honest notice E8010. |
| VS Code extension generator | **Real** | Grammar/snippets/extension.js + deterministic VSIX ZIP; golden `examples/vscode/salam/` + Rust tests. Marketplace publish is user-run by design. |
| Docs/examples generator | **Real** | `docs.ts` + Rust `syntaxia-docs`; golden `examples/docs/salam/`; deterministic generation; cookbook examples run in tests. |
| Gallery | **Real (offline bundled)** | 8 bundled languages, every example runs; bundle import/export, ratings persistence, duplicate protection; no hosted global gallery (honest). `gallery.test.ts`. |
| Packages | **Real (offline bundled catalog)** | Semver resolution, dependency locks, security scan opt-in consent, install/uninstall in app-data; no remote registry. `packages.test.ts` + shared fixtures. |
| Old-project losslessness | **Real** | v4 IR2 fixture e2e open/run/save deep-equal; v5 project format unchanged; corrupt recovery covered by storage tests. |
| Reachability map | **48/48 true** | `V5_REACHABILITY` unit test + e2e Advanced 25 entries; no drift found. |
| "Many animations / lively UI" claim | **Not met yet** | Only 15 CSS transitions/keyframes; gaps enumerated in §2. Stage 63 delivers the §5.3 catalog. |
| "Calm canvas ≥88%" claim | **Met** | Measured 90.6–92.5% all 104 records. |
| Mascot / celebration | **Partial** | Guided step 5 celebration is text-only; mascot component exists in legacy surface with no timer. Stage 61/63 ships animated golden fox. |

Corrections made in docs during this stage: none of the capability-matrix rows
were found inflated; the matrix already labels debugger as hook-only, files/http
as gated, gallery/packages as offline-only, and unshipped packs as planned.
Stage 60 adds the above explicit "not met yet" entries for animation/performance
so later stages diff against truth.

## 5. Ordered delete / demote / merge backlog (stages 61–68)

| # | Item | File(s) | Action | Stage |
| --- | --- | --- | --- | --- |
| 1 | One-off palette handling / legacy shared CSS overrides in v5 surfaces | `src/styles/v5.css`, `src/styles/*` | Consolidate into tokens 4.0; delete superseded rules | 61 |
| 2 | Duplicate language pickers (home flags vs studio toggle) | `src/v5/V5App.tsx` (`V5LangPick`), `components/LanguageToggle.tsx` | One tokenized picker component | 61/62 |
| 3 | Save button + save dot redundancy | `src/v5/V5App.tsx` topbar | Merge into one save whisper with retry state | 62 |
| 4 | Paint-heavy transitions (10 declarations listed above) | `src/styles/v5.css` | Rewrite to transform/opacity or remove | 63 |
| 5 | Static control gaps (Run press/squash, panel spring, tray stagger, socket glow, guilty pulse) | `V5Editor.tsx`, `v5.css` | Implement catalog + reduced-motion variants | 63/64 |
| 6 | No toast/undo component; copy/remove hints are ad-hoc | `V5Editor.tsx` | Shared tokenized Toast with Undo | 61/63 |
| 7 | Home→studio 500 ms and palette 27 ms proxies above budget | `V5App.tsx`, `V5Guided.tsx`, `model.ts` | Profile and optimize (lazy work, memo, deferred search) | 62/67 |
| 8 | No visual debugger; trace only in legacy Playground | `src/components/PlaygroundPanel.tsx`, new v6 debugger | Calm block debugger panel behind Advanced | 66 |
| 9 | Playground lacks explicit cancel button; input prompts exist only in legacy | `V5Editor.tsx` | Inline input prompt + cancel in result panel | 66 |
| 10 | Export flows live in legacy Advanced panels with v4 chrome | `V5Advanced.tsx`, `components/*Panel.tsx` | One calm flow each, progress checklist, cancel | 66 |
| 11 | Reduced-motion in-app toggle missing | settings | Add Advanced toggle + e2e | 63 |
| 12 | Timers not visibility-aware | toast/celebration | Pause on `visibilitychange` | 63 |
| 13 | Legacy stored-advanced workspace stays lazily reachable only when flag set | `src/App.tsx`, `LegacyApp.tsx` | Keep lazy (no delete) so no feature is lost; parity test stays | 62+ |
| 14 | Dead v3/v4 default CSS only used by legacy | `src/styles/*` | Keep while LegacyApp reachable; audit each file before any deletion | 61/67 |

## 6. Edge-case register status touched by stage 60

| Row | Status |
| --- | --- |
| Corrupt-file recovery | Existing storage unit tests + v4/v5 fixtures green in CI; no code touched in stage 60. |
| Esc/focus behaviour | Verified in census flow (Escape closes palette/advanced/allblocks/run; dialogs ≤ 1 in all 104 records) and existing v5 acceptance e2e. |
| Language/theme switch mid-action | Covered by fresh per-combo matrix; mid-action switching remains e2e-covered in existing suite and stage 62/68 expansions. |
| Resize to 1024×640 | Measured in full matrix; zero overflow in all 104 records. |
| Reduced motion | Verified in Playwright reducedMotion context (1e-05s durations); in-app toggle pending stage 63. |
| Keyboard-only path | Existing v5 acceptance keyboard-only guided path green; expanded palette/panel keyboard checks in stage 62. |

## 7. Budgets locked / proxies recorded

`docs/perf-budgets.json` now carries a `v6` block: canvas target 88% (floor
80%), primary actions max 3, cold start 1500 ms, home→studio 300 ms, run→output
900 ms, search 16 ms, idle heap 250 MB, main JS/gzip unchanged (430,080 /
128,000 B), installer growth ≤10% over 3,944,068 B, drag frame p95 ≤16.7 ms
under 4× CPU throttle (proxy recorded on this 2-core box as failing baseline to
fix in stage 63/67), idle RAM measurement method noted as browser PSS proxy +
owner Windows VM checklist item (unchanged from v5).
