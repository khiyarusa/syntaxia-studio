# Stage 22: Scratch-True Block Feel

## Goal
Blocks feel like play-dough: snapping, forgiving, joyful, impossible to break.

## Context
Part of Syntaxia v2 (docs/50-v2-expansion-plan.md): much simpler, more
professional, more complete — usable by someone with zero programming
knowledge. Very clean, tidy, precise. Beginner-first, plain language
(EN + FA), expert power hidden behind Advanced, never removed.

## Tasks
- [ ] Magnetic snapping with clear highlight of valid drop targets; invalid drops bounce back gently with a plain-language hint.
- [ ] Undo/redo for every canvas action (Ctrl+Z/Y + visible buttons), history survives save/reload.
- [ ] Block search with plain-language synonyms (EN+FA), recent/favorite blocks.
- [ ] Duplicate, delete, comment blocks; multi-select drag; tidy-up auto-arrange button.
- [ ] Optional soft sounds + subtle animation; respects reduced-motion and mute settings.
- [ ] Keyboard-only block editing path for accessibility.

## Edge cases & bugs to avoid
- Drag performance: 60fps with 500 blocks; no layout thrash.
- Undo must never lose work across autosave.
- Autosave must never corrupt a project; keep a backup copy.
- App must stay responsive on modest Windows hardware.
- All new UI text in both English and Persian; RTL layout verified.

## Acceptance criteria
- Every task above done and demonstrable in the running app.
- A zero-knowledge user can complete the stage's main flow unaided.
- Tests added/updated; full suite passes; CI green.

## Quality gates
- Commit + push at stage end; update PROGRESS.md with what shipped,
  test evidence, and any known limits.
- Heavy builds on GitHub Actions only (2 GB box).
- Proceed to the next stage automatically when gates are green;
  stop only on real blockers/secrets/irreversible choices.
