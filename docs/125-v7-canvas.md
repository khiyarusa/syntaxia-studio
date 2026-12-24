# v7 block canvas depth (stage 73)

- **Viewport:** `src/v7/viewport.ts` — zoom clamped 25–400%, pan clamped
  ±4000px, fit reset recovers 100% and zero pan. Render is transform-only on
  `.v7-canvas-stage` inside the scrollable board.
- **Controls:** floating zoom cluster (− / % / +) top-centre; fit is the %
  button; status whisper shows real zoom % and block count and fades after
  2.5s. Keyboard: `+`/`=` zoom in, `-` zoom out, `0` fit, `Alt+Arrows` pan
  28px, `Ctrl`+wheel zoom, drag empty board or Space+drag to pan.
- **Minimap:** floating dismissible overlay only when content overflows
  (8+ blocks, zoomed, or panned); 40-line overview, click/drag pans, keyboard
  Enter/Space fits, close button hides it; never a fixed panel; canvas box
  unchanged.
- **Model & tray:** existing drag/snap/reject, keyboard pick-up/move/drop/
  cancel, duplicate, remove-undo, sentence preview, fa/en tray search and
  120+ block virtualisation retained; 500-block project opens in 424ms local.
- **Perf (local, 200 blocks, 4× CPU throttle, headless Chromium):** rAF trace
  during 30 transform steps — p50 **33.3 ms**, p95 **83.4 ms**, 1 long task
  **68 ms** (max). Honest verdict: 30fps median met, p95 gate not met on the
  shared 2-core box under 4× throttle; quality tiers (stage 74) drop shadows
  on weak profiles. Stage 78 re-measures on CI and records the final gate.
- **Tests:** `e2e/v7-canvas.spec.ts` (zoom/clamp/fit/pan/wheel/keyboard/axe,
  200-block minimap + trace, 500-block + fa tray search), `src/v7/viewport.test.ts`
  (fast-check 120 runs seed 73).
