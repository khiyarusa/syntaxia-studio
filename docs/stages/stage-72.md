# Stage 72 — Canvas-first shell: slim bars, floating panels, tips

Plan: §3 (geometry), §5 (beginner path), §8.4, §12.
Skills: stage-runner, cute-ux-guardian, accessibility-checker,
i18n-rtl-checker, architecture-guardian, bug-hunter.
Tools: Playwright geometry + screenshots, census script, axe.

## Goal

The VS Code-like workspace: canvas ≥85% always, slim top bar,
slim side rail, everything else floating/collapsible, contextual
tips teaching quietly. This is the stage Amin will see first;
it must feel spacious the second it opens.

## Contracts

- Shell layout `requires:` any window ≥1024×640, either language;
  `ensures:` canvas ratio ≥0.85 (target ≥0.90 panels closed),
  top bar ≤44px, rail ≤56px, measured by the geometry test.
- Panel manager `requires:` open/close/resize/collapse intents;
  `ensures:` canvas box unchanged by panel state; ≤1 panel open
  in beginner mode; Esc closes topmost; focus returns to invoker.
- Tips engine `requires:` trigger events + persisted seen-set;
  `ensures:` ≤1 tip visible, seen tips never refire per project,
  tip never covers its anchor target, dismiss persists.

## Tasks

- [ ] Top bar (§3.1): project name inline-edit (`dir="auto"`),
      save state in plain words, Run primary, quiet overflow.
      Nothing else by default. Drag region/window controls correct
      in Tauri; custom chrome only if a11y tests pass.
- [ ] Side rail (§3.1): ≤5 icons (Blocks, Words, Try it, Share,
      More), tooltips + aria labels fa/en, gold pill indicator,
      RTL behaviour per stage-70 decision. Small-window bottom-bar
      fallback (§3.4).
- [ ] Canvas region: `[data-canvas]`, background treatment,
      status whisper pill (zoom/blocks, auto-fade), empty state
      with exactly one invitation + tip hook.
- [ ] Floating panels: tray, keywords, playground, export,
      settings, gallery shells on stage-71 panel component;
      overlay (never resize canvas), one at a time (beginner),
      collapse to rail, resize with min floors (§8.3), remember
      size/position per project in UI state (not IR).
- [ ] Command palette (Ctrl+K) as the quiet door to depth;
      "More" panel lists Advanced entries in plain words.
      Advanced toggle: pinnable panels, tips off by default.
- [ ] Contextual tips (§3.3): catalogue data file fa/en, triggers
      (first empty canvas, first block, first keyword, first
      error, first run, first export), anchoring with edge flip,
      queue-not-stack, drag yields, reset in settings.
- [ ] Home/first-run: exactly 3 choices (§5.1), guided first
      success ≤3min, skippable/resumable, keyboard-only path.
- [ ] Save-state honesty: words match real autosave state
      (saving/saved/failed-with-next-step), aria-live polite.
- [ ] All strings fa+en same commit, human words (§9), catalogue
      parity test green.

## Tests

- [ ] Geometry gate in CI: canvas ratio + bar sizes at 3 window
      sizes × fa/en × light/dark × panels closed/each open.
      Floor 0.85 blocking; report real numbers.
- [ ] Census: max-3 primary actions per default screen, CI gate.
- [ ] Panel E2E: open/close/Esc/focus-return/collapse/resize-floor;
      canvas box invariant asserted before/after.
- [ ] Tips E2E + property tests: random trigger sequences →
      ≤1 visible, no refire, dismiss persists across reload.
- [ ] Screenshot matrix (§8.4) for home/workspace/panels/tips,
      geometry assertions green, axe zero critical/serious.
- [ ] Keyboard-only walkthrough script: home → make language →
      place block → run, no mouse.

## Evidence for PROGRESS

Canvas % table (real numbers), census diff vs stage 70,
screenshot paths fa/en, geometry/census/property counts from CI,
rail decision implemented. Pushed + CI green + evidence = done.
