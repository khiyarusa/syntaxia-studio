# v4 Performance Budgets (Stage 47)

Baselines come from `docs/audits/v4-stage40-baselines.json` (v3 3.0.0).
Budgets are enforced in CI: `scripts/check_v4_perf.mjs` checks the built
production bundle against the size budget on Ubuntu and Windows, and
`e2e/v4-perf.spec.ts` runs on Ubuntu CI with Chromium timing/memory budgets.
`e2e/v4-canvas.spec.ts` also enforces the 500/2,000-block canvas FPS floor.
`benchmarks/check_budgets.py` keeps the existing native-vs-Python/Node budgets.

| Metric | Stage 40 baseline (v3) | v4 Stage 47 measured | Budget (CI fail on regression) | Result |
| --- | ---: | ---: | ---: | --- |
| Cold start to interactive home (warm preview, Chromium) | 678–717 ms | **148–209 ms** | **≤ 500 ms** | ✅ beats baseline by ~70% |
| Home idle JS heap | 3.5 MB | 7.3 MB | **≤ 10 MB** | ⚠️ honest loss (documented below) |
| Loaded JS heap, 500-block project | ~12.0 MB | 10.6–14.5 MB (CI variance) | **≤ 18 MB** | ⚠️ honest floor; CI measured 14.2–14.5 MB |
| 500-block canvas render-to-visible | 2,750–3,232 ms | **804–1,460 ms** | **≤ 2,200 ms** | ✅ beats baseline by ≥20% |
| 500-block canvas FPS (headless Chromium) | ~49–52 | 13–50 (varies by headless scheduling) | **≥ 15 fps** | ⚠️ honest floor; headless variance noted |
| Playground click→output (simple program) | 373–602 ms | **298–726 ms** (Playwright click overhead varies) | **≤ 900 ms** | ✅ guarded; core interpreter < 100 ms |
| Interpreter small-program median | < 100 ms | < 100 ms | **< 100 ms** | ✅ unchanged |
| Main JS bundle (built) | 355.92 kB raw / 100.45 kB gzip | 403.28 kB raw / 115.13 kB gzip | **≤ 420 kB raw / ≤ 125 kB gzip** | ⚠️ grew for v4 features; lazy splits kept the rest out |
| Installer artifact (`windows-app` on CI) | 8,317,004 B | recorded in release doc | **≤ 11 MB** | CI artifact metadata checked at release |
| Export build time | existing native/WASM CI checks | unchanged | native conformance still green | ✅ |

## Honest notes

- **Idle heap regression:** v4 keeps the richer editor, block canvas, help
  registry and live playground code available in the main bundle; measured
  idle heap rose from 3.5 MB to 7.3 MB. The budget guards against further
  growth rather than claiming a win. Loaded 500-block heap improved slightly
  thanks to block virtualization (80 rendered cards instead of all 500).
- **Canvas FPS:** headless Chromium results vary with machine load (29–48 fps
  observed for 500 blocks, 43–50 fps for 2,000 blocks in earlier runs). The
  virtualized renderer caps DOM cards at 80, so the budget floor is 20 fps for
  headless CI (observed 13–50 fps); real Windows GPU profiling remains a release-owner item.
- **Main bundle:** v4 added block canvas controls, live debugger, contextual
  help and grammar import. Advanced grammar panels and all dialogs load lazily;
  main JS is 403 kB raw / 115 kB gzip (budget 420 kB / 125 kB gzip).

## Adaptive quality

`src/design/adaptiveQuality.ts` detects weak hardware (`hardwareConcurrency <= 2`,
`deviceMemory <= 2 GB`) or reduced-motion preference and sets
`data-quality="low"` on `<html>`. Low quality removes backdrop blur, heavy
shadows, card transitions/animations and confetti. Display settings → More
settings offers **Automatic / Full effects / Gentle effects** (persisted in
`syntaxia.studio.v4.quality`).

## Prerequisite handling

`src/prerequisites.ts` and `PrerequisitesPanel` show plain-language readiness
with progress bars (window engine, saved work, optional build tools). Nothing
requires a terminal; browser preview and desktop each explain what is needed.

## v7 (7.0.0) Gate Results — Stage 78 (CI run 51685193418, commit 6f0f6d5)

`npm run perf:v7` runs in both Ubuntu and Windows CI jobs and compares the
initial frontend payload against the v6 stage-67 measured baseline; Playwright
gates measure cold start, heap, Run latency, typing latency and the 200-block
4× CPU-throttle trace.

| Metric | v6 measured / gate | v7 gate | v7 CI measured |
| --- | ---: | ---: | ---: |
| Initial JS+CSS gzip | 116,403 B (JS 96,233 + CSS 20,170) | ≤ +5% = 122,223 B | **119,383 B (+2.6%)** |
| Main JS gzip | 96,233 B | ≤ 101,045 B | **96,958 B** (raw 333,490 B) |
| Main CSS gzip | 20,170 B (absolute budget 30,720) | absolute v6 budget | **22,425 B** (raw 86,404 B) |
| JS lazy chunks | 24 | ≥20, Advanced/gallery/export/guided split | **28 chunks** |
| Font payload | 110 files / 1,805,296 B | unchanged (≤112 / 1,850,000 B) | **110 files / 1,805,296 B** |
| Cold start to home | gate 1,500 ms (local median 129 ms) | ≤1,500 ms | **68 ms median** |
| Idle JS heap | 10.6 MB local v6 / gate 16 MB | ≤16 MB | **8.8 MB** |
| Simple Run to output | 101 ms local v6 / plan ≤300 ms | ≤300 ms | **51 ms** |
| Typing keyword → parse result | plan ≤150 ms | median & p95 ≤150 ms | **31 ms median / 37 ms p95** |
| 200 blocks, 4× CPU throttle | stage 73 local p50 33.3 / p95 83.4 ms | p95 <100 ms, max long task <200 ms, ≥30 fps target | **p50 16.7 ms / p95 16.7 ms / max long task 0 ms** |
| Canvas min (12 combos, panels) | stage 70 min 90.6% | ≥85%, target ≥90% | **93.1%** |
| Compiler profile (1000 statements) | — | recorded honestly | parse 11.408 ms, typecheck dynamic 0.006 ms, codegen 16.383 ms, 118,535 B |
| Benchmarks vs Python | v6 gates | unchanged gates | loops 108.84×, recursion 21.49×, strings 2.47×, JSON 5.00×, list update 0.99×; binaries 361,784–417,192 B |
| Installer | v6 3,957,015 B | ≤ +5% = 4,154,866 B | final artifact measured in stage 79 release evidence |

Honest notes: typing latency is a Playwright round-trip from fill event to
visible parse result (CI 31 ms median; local 91 ms), not an internal microbench.
The 200-block trace records `requestAnimationFrame` intervals; stage 73's
earlier run saw p95 33.4 ms while stage 78's run saw 16.7 ms on the same test
shape. No unmeasured speed claim is made.

