# v6 Acceptance & Audit — Stages 60–68

Date: 2026-12-24. Evidence is produced by tests and scripts in this repo and
by GitHub Actions CI (Ubuntu + Windows); numbers below are copied from real runs
(see `PROGRESS.md` for run links and SHAs). Anything not measured is labelled a
waiver.

## Measured acceptance table

| # | Requirement | Evidence | Status |
| --- | --- | --- | --- |
| 1 | Cold launch → home exactly 3 choices, zero jargon, fa/en light/dark both sizes | `e2e/v6-census.spec.ts`, `e2e/v5-acceptance.spec.ts`, `src/v5/model.test.ts` (jargon guard incl. aria/title/placeholder/alt), `stage61-home-*` screenshots | ✅ 3 cards, 0 jargon, min canvas 90.6% |
| 2 | Guided path scripted clicks + keyboard-only ≤3 min, output + celebration fa/en | `e2e/v5-acceptance.spec.ts`, `e2e/v6-motion.spec.ts` (reduced motion fa+en), `v6-motion` skippable celebration test | ✅ |
| 3 | Canvas ≥88%, ≤3 primary actions every default state | `e2e/v6-census.spec.ts` (home, guided 1–5, studio, intent, palette, advanced, all blocks, run in en-light + fa-dark), stage 60 audit 104 records min 90.6% | ✅ measured floor 90.6% |
| 4 | Animation catalog complete, reduced motion both OS + in-app toggle | `src/v6/catalog.test.ts`, `src/v6/motion.test.ts`, `e2e/v6-motion.spec.ts`; catalog table in `docs/design-system.md`; known partial rows listed below | ⚠️ partial for panel close reverse fade + gallery/export legacy panels (documented) |
| 5 | Every v5 feature reachable (48/48) + new debugger/quick settings | `src/v5/model.test.ts` 48/48 mapping; `e2e/v5-acceptance.spec.ts` Advanced 25 entries; `e2e/v6-debugger.spec.ts`; `e2e/v6-shell.spec.ts` quick settings palette | ✅ |
| 6 | Old v4 IR2 + v5 projects lossless; corrupt recovery | `e2e/v5-acceptance.spec.ts` deep-equal fixture; storage unit tests; `projectFile.test.ts` | ✅ |
| 7 | Conformance interpreter/Rust/WASM + plain diagnostics + zero panics | Existing Rust/TS conformance fixtures, parser property/fuzz tests, `parser.test.ts` + `parser_cases.rs` ZWNJ parity, error corpus tests; `e2e/v6-depth.spec.ts` friendly error + Show me where | ✅ existing suite; new depth gaps listed below |
| 8 | Performance budgets met or honestly reported | `docs/114-v6-perf.md`, `scripts/check_v6_perf.mjs` CI gate, `scripts/v5_perf.mjs` measurements, `e2e/v6-motion.spec.ts` heap/frame trace, `e2e/v6-blocks.spec.ts` 10k blocks | ✅ gates pass; frame p95 + home→studio recorded waivers |
| 9 | axe WCAG A/AA zero, RTL zero overflow, fa/en parity + jargon guard | `e2e/v6-design.spec.ts` (kit + home/studio 4 combos), `e2e/v6-blocks.spec.ts` (studio/inspector en+fa), `e2e/v5-acceptance.spec.ts`, `e2e/v6-census.spec.ts`, `e2e/v6-depth.spec.ts` | ✅ |
| 10 | CI green Windows + Ubuntu, screenshots under `docs/screenshots/v6/`, Release 6.0.0 | final release run in `PROGRESS.md`; screenshots: baseline 104, stage61 20, stage62 56, stage63 18, stage65 8, stage66 2; Release notes/installers in stage 69 | ✅ (unsigned Windows artifacts + owner VM checklist honest blocker) |

## A11y / RTL / i18n audit (stage 68)

- axe-clean surfaces: home, studio (with blocks + inspector), guided steps
  (existing v5 acceptance), Advanced panel, kit sheet in fa/en light/dark,
  quick settings, error card. New components have focus-visible rings, plain
  aria labels, keyboard paths, reduced-motion states (`kit.test.tsx`).
- Keyboard-only: guided path, palette/intent arrow navigation with
  `aria-activedescendant`, focus trap in panels, Esc focus return to canvas,
  block Space/Arrow/Enter/Escape reorder (e2e `v6-shell`, `v6-blocks`).
- Touch/pointer: default targets ≥40px (remove block fixed 28→40, tray 48,
  buttons 40/44); drag has keyboard alternative; hover never required.
- RTL: logical properties, focal centering uses `inset-inline:0; margin-inline:auto`
  (fixed stage-63 animation bug that shifted the tray in fa/en), zero overflow
  across matrix, Persian digits in guide progress, fa keyboard Ctrl+K works.
- i18n: all new strings in `src/v5/v5Text.ts` with en/fa key parity and banned
  jargon scan; Persian text reviewed in screenshots (reduced-motion fa guided,
  debugger fa, error fa, kit fa dark).

## Bug sweep (fixed in v6)

- Tray/toast/banner/sentence center used `left:50%; translateX(-50%)` which
  animations could override; switched to logical auto margins (fixed offscreen
  tray in RTL and after animation fill). Found by fa block e2e.
- Focus-return timer could steal focus from rapidly focused intent input when
  closing palette; guarded focus restoration and made closePanel focus canvas
  immediately.
- Adaptive lite motion no longer overrides OS `prefers-reduced-motion`
  (confetti stayed 80ms fade in reduced-motion guided test).
- Intent role changed to `combobox` for correct ARIA semantics; old role test
  updated (`eae67f1` fixed red main).
- Ctrl+K during guided could mount two dialogs; now closes guide preserving
  draft and opens one panel.
- Block inspector/auto-open no longer steals tray clicks; inspector is one
  floating dialog; 10k blocks virtualised to ≤120 DOM nodes.
- Reduced-motion toggle and visibility-aware timers prevent hidden-window
  wakeups; banner/inline errors use plain sentences.

## Honest known issues / waivers (not silently dropped)

1. **Engine depth not shipped in 6.0.0 (candidate v7):** first-class closures/
   classes/async, dedicated `maybe`/optional type syntax, `break`/`continue`,
   try/catch block faces (error handling via `assert`/`error` helpers exists),
   automation/SQLite and real network packs. Documented in
   `docs/capability-matrix.md`.
2. **Inline interactive input prompt:** `ask` blocks print questions; the
   interpreter has no blocking stdin prompt UI yet. Run Stop and timeout guards
   work.
3. **Panel close reverse fade:** panels unmount instantly and return focus;
   open spring/switch/one-panel invariants are implemented. Reverse 160 ms fade
   waived to keep deterministic focus/one-panel behavior.
4. **Gallery/export animation rows:** legacy Advanced export/gallery panels
   stay functional/tested; their v6 one-flow redesign with checklist animation
   is not complete — marked stage 66 known gap, to add catalog rows when built.
5. **Frame p95 on shared 2-core box:** 0 animation-attributable long tasks;
   p50 ~16.7 ms; p95 18.8–33.4 ms on the weak box (CI runner re-measurement
   recorded). Not claimed as ≤16.7 p95 on this hardware.
6. **Home → studio 500 ms** on the 2-core box (over 300 ms target); perceived
   interaction <50 ms; cold start <1.5 s.
7. **Dedicated Rust parse/typecheck latency bench** not added; existing Rust
   benches cover runtime/native speed.
8. **Owner-only blockers (unchanged, never faked):** Authenticode signing and
   auto-update keys absent → Windows artifacts unsigned, auto-update off;
   physical Windows 10/11 clean-VM walkthrough and NVDA/VoiceOver review remain
   owner checklist items in `docs/RELEASE-CHECKLIST.md`.

## Milestone summary — v6 stages 60–68

- **Calm:** measured canvas min 90.6% across 104 baseline records + census
  gates ≥88%; home exactly 3 choices; zero jargon in text/aria/tooltips;
  max 3 primary actions; one panel invariant; panels never scroll at 1024×640.
- **Alive:** design system 4.0 tokens (spacing/type/radius/elevation/8
  colour-blind-checked block colours), 18 component families in lazy kit,
  motion catalog with tokens 120/200/320 ms, transform/opacity-only guard,
  reduced-motion OS + in-app toggle, adaptive fade fallback, hidden pause,
  celebration fox + skippable confetti, 0 animation long tasks.
- **Light:** main JS 332 KB raw / 96 KB gzip, CSS 71 KB / 20 KB gzip, 24 lazy
  chunks, cold start 129 ms median, tray click 5.8 ms, palette 6.2 ms, run
  101 ms, idle heap 10.6 MB / PSS 235.7 MB proxy, 10k block virtualisation,
  v6 bundle/CSS/chunk CI gate.
- **Deep:** Persian ZWNJ keyword normalisation TS+Rust, visual debugger panel
  fa/en, Run Stop, floating block inspector + keyboard reorder + sentence
  highlight + virtualised 10k blocks, existing 9 stdlib packs/typing/
  conformance/old-project lossless guarantees preserved.
