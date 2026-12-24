# Stage 74 — Animation system: gold thread

Plan: §4.4 (signature), §6 (catalog + budgets), §11, §12.
Skills: stage-runner, cute-ux-guardian, performance-optimizer,
accessibility-checker, i18n-rtl-checker.
Tools: Playwright tracing/long-task observer, reduced-motion
emulation, frame-timing script.

## Goal

Lively everywhere, calm always: Syntaxia's gold-thread motion
signature across every interaction, at least Pythonia v6's
liveliness level, without copying its face, and without costing
weak systems their frame rate.

## Contracts

- Motion primitives `requires:` duration/easing tokens;
  `ensures:` transform/opacity only, interruptible without jump,
  reduced-motion collapses to ≤80ms fade.
- Quality tiers `requires:` frame-timing signal;
  `ensures:` weak profile drops blur/shadows/ambient motion
  automatically, manual override respected, state announced in
  settings in plain words.

## Tasks

- [ ] Motion tokens + primitives (fade, glide, settle-spring,
      gold-thread draw, pill slide) on stage-71 tokens; no
      component hand-rolls its own timing.
- [ ] Catalog implementation (§6.2 table, every row): buttons,
      block pick/snap/reject, panels, rail pill, tips, run
      start/success/error, save dot, theme/language switch,
      empty-state breathing, celebration (small, warm, ≤600ms).
- [ ] Interruptibility audit: reverse every animation mid-flight
      in tests; no jumps, no stuck states, no orphaned overlays.
- [ ] Reduced motion: OS setting + in-app toggle, both honoured
      everywhere incl. gold thread and empty states; screenshot
      proof; toggle persists.
- [ ] Idle honesty: no looping animation when idle/hidden/
      minimised; `document.hidden` pauses ambient motion;
      idle CPU budget (§11) verified.
- [ ] Quality tiers: frame-timing detection, tier definitions
      (full / light / minimal), settings override, tier shown in
      diagnostics (Advanced) for support honesty.
- [ ] Language/theme switch cross-fade without text jump-cut or
      vertical-column flash during RTL mirror (geometry asserted
      mid-transition in test).
- [ ] Sound: only if §4.5 conditions fully met (default off,
      mute-first, tiny ticks); otherwise record "shipped silent"
      decision and move on. Silence is a fine outcome.

## Tests

- [ ] Frame budget: scripted interaction tour (open panels, drag
      blocks, run, switch theme/language) under 4× CPU throttle;
      fps/long-task report vs §11; numbers in PROGRESS.
- [ ] Reduced-motion E2E: every catalog moment completes ≤80ms
      fade, screenshots fa/en.
- [ ] Lint: layout-property animation ban holds across codebase
      (allowlist reviewed, each entry justified).
- [ ] Property test: random open/close/dismiss sequences never
      leave >1 panel/tip visible after animations settle.

## Evidence for PROGRESS

Catalog checklist with screenshot/video-frame paths, frame
numbers throttled + unthrottled, reduced-motion proof, tier
behaviour note. Pushed + CI green + evidence = done.
