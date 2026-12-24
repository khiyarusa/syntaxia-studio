# Stage 73 — Block canvas depth

Plan: §3, §5.2, §6.1 (drag honesty), §10, §11, §12.
Skills: stage-runner, cute-ux-guardian, performance-optimizer,
accessibility-checker, test-engineer, bug-hunter.
Tools: Playwright (drag/keyboard/perf tracing), fast-check,
existing block model tests.

## Goal

A canvas that feels pro-grade and stays child-simple: pan, zoom,
snap, keyboard control, a floating tray that never eats the
canvas, and 200-block performance on weak systems.

## Contracts

- Block model ops (add/move/connect/disconnect/delete/undo/redo)
  `requires:` valid IR fragment; `ensures:` IR stays valid or op
  is rejected with plain-words reason; undo restores exact prior
  IR (hash equality in tests).
- Viewport (pan/zoom) `requires:` pointer/wheel/keyboard input;
  `ensures:` zoom clamped 25–400%, content never lost off-screen
  without fit-to-content recovery, transform-only rendering.
- Tray `requires:` block catalogue; `ensures:` search/filter in
  fa+en, drag-out and click-to-place both work, tray overlays
  canvas (geometry invariant from stage 72 holds).

## Tasks

- [ ] Pan: drag empty canvas, space+drag, wheel/trackpad, keyboard
      arrows with modifier; cursor feedback; no text selection
      accidents during drag.
- [ ] Zoom: buttons, Ctrl+wheel, keyboard (+/−/0 fit), pinch where
      supported; zoom % in whisper pill; blocks stay crisp
      (transform scale, no layout thrash).
- [ ] Fit-to-content + "find my blocks" recovery; minimap as
      floating dismissible overlay only when content overflows
      viewport; minimap click/drag navigates; never fixed panel.
- [ ] Block drag: pick up, socket hints glow, clay snap, reject
      with gentle shake + plain reason, multi-select (shift/drag
      box) in Advanced, duplicate, delete with undo toast.
- [ ] Keyboard block control: focus block, pick up (Enter/Space),
      move (arrows, snap to sockets), drop, cancel (Esc) —
      full parity with mouse, screen-reader announcements fa/en.
- [ ] Floating tray: categories in plain words, search fa/en
      (keyword + description), recent/favourites, click-to-place
      at canvas centre for trackpad/keyboard users, collapses
      after placement in beginner mode (configurable).
- [ ] Sentence preview: selected block stack reads as one plain
      sentence fa/en ("when the game starts, say hello") — words
      reviewed under §9, bidi-safe with user keywords.
- [ ] Large-project behaviour: 200/500-block fixtures, virtualise
      or cull off-screen rendering if profiling says so, quality
      tiers (§11) for shadows/blur on weak profiles.
- [ ] Autosave/journal integration: every canvas op journalled,
      crash-recovery restores canvas + viewport; old projects
      open with blocks exactly where they were (migration check).

## Tests

- [ ] Property tests: random op sequences → IR valid or clean
      rejection; undo/redo round-trip hash equality; viewport
      invariants under random pan/zoom (clamp, fit recovers all).
- [ ] E2E: mouse drag snap/reject, keyboard-only build-a-stack,
      tray search fa/en, minimap navigation, fit recovery.
- [ ] Perf: 200-block pan/zoom/drag under 4× CPU throttle,
      fps + long-task numbers vs §11 gate; 500-block honesty
      report (may degrade gracefully, must not freeze/crash).
- [ ] Screenshot matrix incl. tray open, minimap, sentence
      preview, fa/en RTL/LTR; §8.4 geometry green; axe clean.

## Evidence for PROGRESS

Perf numbers (fps, long tasks, throttle profile), property/E2E
counts from CI, screenshots, canvas % unchanged proof.
Pushed + CI green + evidence = done.
