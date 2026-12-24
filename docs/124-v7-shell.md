# v7 canvas-first shell (stage 72)

- **Top bar (44px):** brand, inline-editable project name (`dir="auto"`,
  `#v5-project-name-input`), Run primary action, save-state whisper, compact
  undo/redo, quiet `⋯` overflow (accessible name still “Advanced” with a
  “More tools” tooltip), language toggle. Focus mode keeps only canvas + Run.
- **Side rail (56px, logical inline-end):** five icons — Blocks, Words,
  Try it, Share, More — with tooltips, `aria-label`, visible sr-only text,
  `aria-pressed`, gold active pill. Mirrors to the left in RTL (DECISIONS
  D-0058). At window widths < 900px it collapses to a 52px bottom bar.
- **Canvas:** `[data-canvas]` stays the whole workspace area below the top
  bar; panels and rail overlay it and never resize it. Measured min canvas
  **93.1%** across 3 sizes × fa/en × light/dark, closed and with every panel
  open (plan floor 85%, target 90%).
- **Floating panels:** one at a time; native resize with a 22rem (`352px`)
  min-width floor, 12rem min-height, 92vw cap; per-project size memory in
  localStorage (UI state, never IR) via `src/v7/panelState.ts`; Esc closes,
  focus returns to the canvas; clicking the active rail icon collapses.
- **Status whisper:** bottom-left pill shows block count + zoom %, fades after
  2.5s idle, decorative (`aria-hidden`), reappears on change. (Zoom value is
  wired to the real viewport in stage 73.)
- **Contextual tips:** `src/v7/tips.ts` (6 triggers, fa/en, each ≤90 chars),
  at most one visible, queues instead of stacking, hides while dragging,
  two-step dismissal (first hides, second marks seen permanently), persisted
  per project in localStorage, reset possible by clearing the key.
- **Tests:** `e2e/v7-shell.spec.ts` (geometry gate 12 combos, tip persistence,
  panel lifecycle, keyboard-only walkthrough), `src/v7/tips.test.ts`
  (fast-check 120 runs seed 72), `src/v7/panelState.test.ts` (fast-check 150
  runs seed 72).
