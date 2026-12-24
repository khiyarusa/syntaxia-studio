# Syntaxia v7 acceptance — Stage 78

Date: 2026-12-25 · Candidate: 7.0.0 (stage 78 code commits `f9b270b` + `6f0f6d5`) · Plan:
`docs/120-v7-mega-plan.md` §1, §8.4, §11, §12, §15.

Evidence comes from the CI run on the stage-78 commit `6f0f6d5`
(Ubuntu + Windows both green):

- CI run: [`51685193418`](https://github.com/khiyarusa/syntaxia-studio/actions/runs/51685193418)
- Automated matrix: `e2e/v7-acceptance.spec.ts` (24 combos × 14 screens =
  336 geometry + axe + screenshot states, plus machine-written PNGs under
  `docs/screenshots/v7/stage78/`).
- Screens: home, workspace with tip, workspace with blocks, workspace empty,
  Blocks panel, Words panel, Try/run panel, Share/export panel, More panel,
  About (creator corner), Quick settings, Gallery, error state (broken block
  value + run), long mixed fa/en project name.
- Matrix: fa/en × RTL/LTR × light/dark × 1024×640, 1280×800, 1920×1080 ×
  100% and 200% root text scale.

## §1 rule-by-rule verdicts

| # | Rule | Verdict | Evidence |
|---|------|---------|----------|
| 1 | Canvas ≥ 85% of window in workspace, closed and with any single panel | ✅ | `v7-shell` geometry gate min **93.1%** across 12 combos; stage-78 matrix asserts ≥85% on every workspace screen incl. every panel; canvas box invariant under panels (`v7-shell`, `v7-copy-geometry`, `v7-acceptance`). |
| 2 | Slim bars: top ≤44px, side rail ≤56px | ✅ | `v7-shell` + every stage-78 matrix state asserts top ≤44px and rail ≤56px; rail collapses to 52px bottom bar under 900px (CSS token + `v7-shell`). |
| 3 | Max 3 primary choices in default states | ✅ | Stage-78 matrix asserts `[data-primary-action]` ≤3 on all 336 states; stage-70 audit max 3; `v6-census` home/workspace/jargon gate green. |
| 4 | One floating panel at a time; panels overlay, never shrink canvas | ✅ | `v7-shell` panel lifecycle + stage-78 matrix asserts ≤1 visible panel/dialog and identical canvas box; Esc closes topmost, focus returns to canvas. |
| 5 | No vertical-letter text anywhere, fa/en, RTL/LTR | ✅ | `textGeometry` probe in all 336 matrix states (0 violations, 0 overflow), `v7-copy-geometry` 16 combos incl. long fa/en name, `v7-text-geometry` fixture catches deliberate vertical text; CSS lint bans break-all/anywhere/vertical. |
| 6 | No AI-marketing copy | ✅ | `npm run lint:v7` copy lint: **0 hits in 25 files** (stage-70 before: 1 `unlock`); copy/parity unit tests green; human read-through recorded in stage 77 PROGRESS entry. |
| 7 | White-gold identity, evolved, not Pythonia | ✅ | Design system 5.0 tokens/contrast 16/16 AA (`lint:v7`), kit screenshots/axe `v7-design`, not-a-copy checklist in `docs/122-v7-audit.md` + `docs/design-system.md`. |
| 8 | Animation lively but transform/opacity only, reduced motion honoured | ✅ | `v7 CSS lint` (transform/opacity only), catalog lock tests, `v7-motion` reduced-motion en/fa + quality tiers, `v6-motion` 4× throttle no long tasks + heap check; 0 animation-attributable long tasks. |
| 9 | Weak-system budgets are gates | ✅ with recorded waiver notes | `v4-perf`, `v6-motion`, `v7-canvas`, `v7-acceptance` weak budgets and new `perf:v7` bundle gate wired into both CI jobs; numbers below. |
| 10 | IR source of truth; interpreter/Rust/WASM agree; compiler never panics | ✅ | 15-case three-way conformance + new three-backend runtime error parity test (`three_backends_report_same_runtime_error`), Rust property suites (IR migration/round-trip, parser/type arbitrary text, interpreter step budget, lexer round-trip), all green in CI. |
| 11 | Autosave journal + atomic writes; old projects open losslessly | ✅ | `foundation` interrupted-journal recovery + corrupt-file preservation; core storage tests (unit/atomic/journal); v3/v4 fixture migration properties; v4 IR2 project open/run/save E2E (`v5-acceptance`). |
| 12 | Creator corner exact, discreet | ✅ | `v7-about` fa/en exact strings, LTR handle geometry/direction, absent from home/canvas, reachable from palette + Quick settings; stage-78 matrix asserts About in all 24 combos; screenshots `stage78/*-about.png`. |
| 13 | Every stage: pushed commit + green CI Ubuntu + Windows + PROGRESS evidence | ✅ | CI run [`51685193418`](https://github.com/khiyarusa/syntaxia-studio/actions/runs/51685193418) on `6f0f6d5`, Ubuntu + Windows both success; PROGRESS stage-78 entry records the same run. |
| 14 | Beginner success and expert power both pass | ✅ | Stage-78 beginner journeys (mouse + keyboard, fa/en) finish in seconds vs 3-minute limit; Advanced/palette/depth specs (`v5-acceptance`, `v6-depth`, `v6-blocks`, `v7-shell`) green. |
| 15 | No feature silently dropped; hiding ≠ deleting | ✅ | Capability matrix v7 diff below; Advanced/palette reachability (48/48) tests green; generated docs/exports unchanged or honestly labelled browser limits. |

## Beginner acceptance (scripted first success)

Scripted in `e2e/v7-acceptance.spec.ts` (mouse and keyboard-only, fa + en):
home → 3 choices → name language → keyword → place block → Run → visible
output. Assertion: each path ≤ 180,000 ms. Local timings before CI:

| Path | Local time | CI time |
|---|---|---|
| mouse en | 2,354 ms (3,764 ms re-run after lazy guided chunk) | **1,697 ms** |
| keyboard en | 843 ms | **948 ms** |
| mouse fa | 1,854 ms | **1,699 ms** |
| keyboard fa | 502 ms | **935 ms** |

All four CI paths finish in under 2 seconds, far below the 3-minute limit.

Friction found and fixed in stage 78: main bundle exceeded v6+5% by 385 B
after v7 additions; moved `V5Guided` behind a lazy chunk (`src/v5/guideDraft.ts`)
so initial JS+CSS gzip returned to +2.6% over v6 and beginner path still
works in the matrix/beginner tests. No dead ends found; errors in the matrix
show title + plain why + next-step fix (`v5-error-card`).

## Full screenshot / geometry / a11y matrix

- **336 states** = 24 combos × 14 screens; every state asserts:
  `measureTextGeometry` returns `[]` (vertical-column + overflow), no
  horizontal overflow, ≤3 primary actions, ≤1 visible panel/dialog, canvas
  ≥85%, top ≤44px, rail ≤56px; axe WCAG 2.0/2.1 A+AA critical/serious = 0.
- Screenshot index pattern:
  `docs/screenshots/v7/stage78/{lang}-{theme}-{width}x{height}-text{scale}-{state}.png`
  where lang ∈ {en,fa}, theme ∈ {light,dark}, size ∈
  {1024x640,1280x800,1920x1080}, scale ∈ {100,200}, state ∈ the 14 screens
  listed above. Beginner screenshots:
  `docs/screenshots/v7/stage78/beginner-{mouse,keyboard}-{en,fa}-done.png`.
- Screenshots are produced by the CI Playwright run and attached in the
  `web-evidence` artifact; the stage-78 commit copies the CI-produced PNGs
  into `docs/screenshots/v7/stage78/`.

## Accessibility & i18n

- Axe: 0 critical/serious across all 336 matrix states (fa/en, light/dark,
  3 sizes, 100%/200%). Focus visible ring is styled in tokens; keyboard-only
  beginner path + block pick/move/drop/cancel (`v6-blocks`) + palette
  (`v5-acceptance`) + panel Esc/focus return (`v7-shell`) pass.
- Reduced motion: OS + in-app toggle tested en/fa (`v6-motion`,
  `v7-motion`), gold-thread collapses to static highlight/≤80ms fade.
- Screen-reader names: bilingual catalogue parity test + census jargon scan
  (text, aria-label, title, placeholder, alt) green; live regions for save,
  run output and block announcements tested.
- Contrast: `v7_contrast.mjs` 16/16 pairs pass AA light + dark; no hard-coded
  hex outside tokens (`lint:tokens` 47 palette colors token-only).
- RTL: rail mirrors with `dir` (DECISIONS D-0058); logical properties lint
  in `v7_css_lint.mjs`; mixed fa/en long project name and `@mozrd` handle
  pass geometry/bidi checks in all matrix combos.

## Weak-system budgets vs stage-70/v6 baselines

| Budget | Baseline | Stage-78 gate | Result |
|---|---|---|---|
| Initial frontend JS+CSS gzip | v6 measured 116,403 B (JS 96,233 + CSS 20,170) | ≤ +5% = 122,223 B | **119,383 B (+2.6%)**; main JS 96,958 B (v6 96,233, +0.8%), CSS 22,425 B (v6 20,170; v6 absolute budget 30,720) |
| Font payload | v6 Fontsource bundle 110 files / 1,805,296 B | unchanged | **110 files / 1,805,296 B** (no fonts added/removed) |
| Lazy chunks | v6 24 chunks | Advanced/gallery/export/guided lazy, no preload | **28 chunks**, V5Advanced/V5Guided/GalleryDialog lazy (CI `perf:v7`) |
| Cold start to home | v6 CI gate 1,500 ms (local baseline 129 ms median) | ≤1,500 ms | **68 ms median** on CI (stage-78 weak-budget test); previous v4-perf gate 88 ms |
| Idle RAM / heap | v6 idle heap 10.6 MB; gate ≤16 MB (v4) | ≤16 MB | **8.8 MB** renderer JS heap on CI (stage-78 test); v4-perf 4.9 MB |
| Simple run to output | plan ≤300 ms | ≤300 ms | **51 ms** on CI |
| Typing keyword → parse diagnostics | plan ≤150 ms debounce-to-result | median & max ≤150 ms | **median 31 ms, p95 37 ms** on CI (samples 32,37,31,26,20,21 ms; local median 91 ms) |
| Canvas pan/zoom, 200 blocks, 4× CPU throttle | stage 73 local p50 33.3 / p95 83.4 ms (waiver) | ≥30 fps target, no long task >100 ms | **CI p50 16.7 ms, p95 16.7 ms (60 fps), maxLongTask 0 ms** in stage-78 weak-budget test; stage-73 test 33.4 ms p95 in the prior run; gate p95 <100 ms, max long task <200 ms |
| Block drag | transform-only, 1:1 | no layout thrash | drag ghost transform test (`v6-motion`/`v6-blocks`), 200/500/10k virtualisation tests |
| Idle CPU | ~0, no animation loops | hidden timers paused, no loops | `src/v6/motion.test.ts` hidden-timer pause + `timers.ts`; no always-running animation loops; 60 s OS sampler not available on GitHub runner (see waivers) |
| Installer size | v6 3,957,015 B | ≤ +5% = 4,154,866 B | stage 79 reports final artifact size from Windows CI |
| Conformance/storage | 15 cases + properties | unchanged/green | green in CI; no feature removed |

## Depth still alive / capability diff

- **Capability diff vs v6:** added v7 canvas-first shell (44px top bar, logical
  56px rail, floating panels with per-project size memory, contextual tips,
  focus mode), block canvas pan/zoom 25–400%/minimap/keyboard, design system
  5.0 tokens/primitives, gold-thread motion + quality tiers, requires/ensures
  contracts + property tests + 15-case three-way conformance + runtime error
  parity test, copy lint + human bilingual copy, creator corner, v7 perf gate.
  **Nothing removed or silently hidden:** Advanced vault, 9 stdlib packs,
  type checker, native/WASM/VS Code/docs/packages/gallery/export/copilot/
  debugger remain behind the quiet door; feature reachability tests green.
  Honest limits unchanged from v6: closures/classes/async not implemented,
  inline `ask` stdin prompt absent, panel close reverse fade, hosted gallery
  not shipped, unsigned Windows artifacts + owner clean-VM checklist.
- **Old projects:** v3 IR1 → current migration unit/property tests, v4 IR2
  E2E open/run/save lossless (`v5-acceptance`), corrupt-data recovery and
  interrupted autosave journal (`foundation`).
- **Conformance:** 15 shared cases on interpreter/native/WASM byte-identical;
  new `three_backends_report_same_runtime_error` asserts E6003 interpreter
  code + identical bilingual division-by-zero words on native and WASM.

## Bug sweep & edge drills

- Full suites in CI run [`51685193418`](https://github.com/khiyarusa/syntaxia-studio/actions/runs/51685193418):
  **62 Vitest files, 477 passed + 1 todo (478)**; **163 Playwright passed
  (16.2m)** including the 24-combo matrix, 4 beginner journeys, typing latency
  and weak-budget traces; Rust core + workspace, clippy/fmt, security checks,
  benchmarks (loops 108.84× Python, binaries 361,784–417,192 B), compiler
  profile (1000 statements: parse 11.408 ms, typecheck dynamic 0.006 ms,
  codegen 16.383 ms, 118,535 generated bytes), and `perf:v7` gates green on
  Ubuntu + Windows. Windows built exe + NSIS installer (`windows-app` artifact
  8,485,248 B zip).
- Drills covered by existing tests re-run in the same CI: interrupted
  autosave journal + corrupt project preservation (`foundation`), denied
  permission path + scoped allow (`foundation` permission test), offline
  bundled gallery (no network, CSP self-only, gallery examples run locally),
  language/theme switch mid-edit (`v7-motion`), panel/tip race states and
  resize extremes (`v7-shell`, matrix 1024/1920 + 200% text), reduced motion
  journey fa/en (`v6-motion`, `v7-motion`), 10k blocks virtualised
  (`v6-blocks`), 500 blocks open (`v7-canvas`), crash recovery storage tests.
- No flaky tests deleted; retries remain CI=1 only; thresholds not lowered.

## Waivers (honest, with evidence)

1. **Canvas p95 at 4× throttle:** stage 78 CI measured p50 16.7 ms / p95
   16.7 ms with 0 long tasks (60 fps target met in this run); the stage-73
   variant measured p95 33.4 ms on an earlier shared runner. Gate stays p95
   <100 ms and max long task <200 ms; quality tiers engage automatically.
2. **Cold-start target −15%:** stage 78 CI measured 68 ms median to home,
   well under the 1,500 ms gate and under the 129 ms local v6 baseline, but
   cross-host comparison to the local baseline is not apples-to-apples; we
   gate the absolute v6 budget and report the CI number honestly rather than
   claiming a machine-independent −15%.
3. **Idle CPU 60 s sampler:** GitHub runners do not expose a stable idle-CPU
   sampler; we verify no idle loops/timers (`timers.ts` test, hidden pause,
   no animation loop in CSS/catalog) and keep clean-VM Windows walkthrough as
   the owner checklist item.
4. **Windows clean-VM walkthrough + Authenticode signing:** owner-only
   (certificate secrets/hardware); Windows CI builds/tests exe + NSIS
   installer and stages artifacts, signing remains off and labelled unsigned.
5. **Installer +5% gate:** measured at stage 79 from the Windows CI artifact.

Stage-78 screenshots were downloaded from CI artifact `web-evidence`
(126,588,493 B zip) of run `51685193418` and copied to
`docs/screenshots/v7/stage78/` (340 PNGs). The stage-78 code commit is
`6f0f6d5`; release 7.0.0 packaging lives in stage 79.
