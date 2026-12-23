# Interpreter Playground

Tree-walking interpreter for instant playground runs, step debugger, variable inspector, time-travel for teaching, sandboxed file/network access with permission prompts.

## Rules
- Keep it simple for beginners and powerful for experts; never trade one for the other.
- Test everything; update docs and examples in the same stage.
- Persian and English are both first-class.

## Deep requirements
- Beginner path and expert path on the same screen; expert details behind
  friendly expanders, never hidden functionality.
- Every action autosaves; undo/redo everywhere; crash recovery restores the
  exact canvas, selection and playground state.
- All user-facing text in English and Persian, RTL-verified, with correct fonts.
- Errors are friendly, specific and actionable: what happened, why, one-click fix.
- Performance budgets are enforced in CI; regressions block the stage.
- Telemetry is opt-in only, anonymous, and documented in plain language.
- Examples are runnable and tested; documentation is generated from the same
  source of truth as the product behavior.

## Edge cases to handle explicitly
- Invalid or conflicting user choices (duplicate keywords, impossible types,
  cyclic definitions) with guided repair, never a dead end.
- Huge projects: thousands of blocks, deep nesting, long files; virtualization
  and incremental work keep the UI at 60fps.
- Offline use, interrupted builds, failed updates, corrupted project files:
  recover gracefully, explain in plain language, lose nothing.
- Unicode and Persian identifiers, mixed RTL/LTR code, emoji in strings,
  right-to-left comments.
- Security: untrusted languages/packages run sandboxed with permission prompts.

## Acceptance evidence
- Automated tests plus a recorded manual walkthrough on Windows 10 and 11.
- Screenshots of key screens in English and Persian attached to PROGRESS.md.
- Benchmark numbers where performance is claimed; no unverified claims.

## v4 Stage 44 — Live playground & human debugger

- **Live run:** “Run as I type” switch (remembered in
  `syntaxia.studio.v4.liveRun`) debounces 600 ms after typing or block/drag
  changes and runs the program automatically; the same type-gate, output and
  friendly error cards apply. The Run button remains the beginner default.
- **Breakpoints & stepping:** toggle pause chips per source line before running;
  Run stops at the first matching trace step (variables/output show the state
  at that moment). Trace controls add **Step over** (skips deeper calls) and
  **Step out** (returns to the caller depth) alongside Previous/Next/Latest and
  the time-travel slider.
- **Variable watch:** filter box narrows the plain-name value list; values that
  differ from the previous step highlight and show their previous value
  (“was 1”).
- **Plain call stack:** both interpreters now record `callStack` function names
  per trace step (Rust and TypeScript mirrors); the UI explains it in plain
  words (“Inside add ← outer”, or “At the top of your program”) instead of raw
  stack traces. Rust/TS interpreter fixtures and step trace tests stay green.
- **Human errors:** catalog coverage test asserts every documented error code
  has non-empty EN/FA title, cause, fix and five-year-old explanation; errors
  still map to exact line/column with Show me where and Fix it for me.
- **Latency:** debounce and trace replay are bounded by the 5,000-step guard and
  the browser interpreter median stays under the 100 ms budget.
