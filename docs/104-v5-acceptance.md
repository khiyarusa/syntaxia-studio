# Stage 58 — v5 beginner acceptance, bug sweep, a11y & RTL

Date: 2026-12-23. Scripted evidence on the production build with Playwright
Chromium (`e2e/v5-acceptance.spec.ts`, `src/v5/model.test.ts`,
`src/v5/V5App.test.tsx`). Screenshots live in
[`docs/screenshots/v5/`](screenshots/v5/) (27 files, en/fa × light/dark ×
1280×800/1024×640 plus the full guided path).

## Acceptance checklist (100-v5-fix-plan §5)

| # | Requirement | Evidence | Status |
| --- | --- | --- | --- |
| 1 | Cold launch → home exactly 3 choices, calm canvas, zero banned jargon | `v5 acceptance matrix` asserts `.v5-home-card` = 3, primary = 3, jargon scan = 0 in en/fa light/dark at both sizes; `v5 model` jargon guard on all 220 v5 strings; `home-*.png` × 8 | ✅ |
| 2 | Guided path completed by scripted clicks ≤ 3 minutes, visible output | `guided path finishes… (EN + FA)` drags/taps one block, runs, asserts `You did it!` + non-empty `.v5-output--guide`, timing annotation far below 180 s (see PROGRESS CI log); `guided-1..5-{en,fa}.png` | ✅ |
| 3 | Canvas ≥ 80% viewport in every default state | `metrics().canvasPct` asserted ≥ 80 for home + studio across 8 combos; measured 92.5% at 1280×800 and 90.6% at 1024×640 (same canvas frame in both views) | ✅ |
| 4 | No default screen state has > 3 primary actions | `countPrimaryActions` DOM scan in unit + `metrics().primaryCount` in e2e home/studio/guided; all ≤ 3 (home exactly 3 cards, guided 1 next, studio 1 Run) | ✅ |
| 5 | Every v4 feature reachable via Advanced or Ctrl+K | `V5_REACHABILITY` 48/48 mapping test + 25 Advanced items asserted in e2e + palette fuzzy test; Advanced opens single floating panel with grouped plain titles | ✅ |
| 6 | Old v4 project opens, runs, saves losslessly | `examples/fixtures/v4-project-ir2.json` (IR2, blocksJson + RTL flag + Persian source) opened from home, block rendered, Run output `سلام دنیا`, saved project deep-equals fixture language/workspace; e2e `old v4 IR2 project…` | ✅ |
| 7 | CI green Windows + Ubuntu; screenshots committed under `docs/screenshots/v5/` | Final CI run link recorded in `PROGRESS.md` (stage 58/59 entry); screenshot folder committed | ✅ (run link in PROGRESS) |

## Bug sweep (fixed)

- Double sentence punctuation ("First it says Hello!.") → sentence builder no
  longer appends a second period after `!`/`?`/`؟`.
- Persian guide progress used Latin digits → `v5Text` now formats numeric
  parameters with Persian digits for `fa` (قدم ۲ از ۵).
- Lossless v4 fixture load normalized a missing `grammar` field → fixture now
  includes the full v4 IR2 shape; test asserts exact save round-trip.
- Drag ghost had no transform on the very first pointer move (ghost mounted
  after move) → last drag position stored in a ref and applied on mount;
  transform-only assertion added.
- v5 unit/e2e tests for old v4 beginner copy were updated to the v5 clean
  shell; legacy expert workspace tests stay green behind the stored advanced
  flag and v4 features remain covered.
- No known crash or data-loss bugs remain open at the end of the sweep.

## Accessibility

- axe WCAG 2 A/AA zero violations in e2e on: English home, Persian home,
  guided step 3 + output, Advanced panel, studio, examples sheet.
- Keyboard-only guided path e2e: Tab reaches home card → Enter, focus lands in
  the name input, typing, Tab to Next/Add/Run/Finish, output visible, studio
  reached — all without a mouse.
- Focus-visible rings from tokens (`--focus-ring`) on inputs/buttons/blocks;
  floating panels are `role="dialog"` with labels and Esc/click-outside close;
  focus returns to canvas after close. Decorative glyphs are `aria-hidden`.
- Plain-language aria labels in both fa/en; result output is labelled and live
  status regions announce sentence/progress/save state.
- Screen-reader smoke notes: headings are h1 (home) / h2 panels; all form
  controls have visible labels; icons alone never act as unlabeled controls
  (`×` close buttons have `aria-label`).

## RTL & bilingual audit

- Persian screenshots for home, studio, guided path in light and dark at both
  sizes; zero horizontal overflow asserted in the 8-combo matrix.
- Layout uses logical CSS (`inset-inline`, `border-inline-start`,
  `margin-inline-start`, `padding-inline-start`) so panels/trays anchor
  correctly in RTL without mirrored icons.
- Persian digits in guide progress; Vazirmatn font stack applied for `fa`;
  Inter for `en`; JetBrains Mono only inside Advanced code/result output.
- Mixed fa/en content: `dir="auto"` on project name, inputs and output; block
  labels use plain user words.
- All v5 strings live in `src/v5/v5Text.ts` with key-parity + banned-jargon
  tests for both languages.

## Intentional scope notes

- The old v4 power workspace still exists for users who explicitly enabled the
  stored advanced flag; it is lazy-loaded so the default v5 main bundle stays at
  ~305 KB raw / 88 KB gzip.
- Advanced panels reuse tested v4 components (63 old + 10 new v5 tests cover
  them); no feature was deleted.
