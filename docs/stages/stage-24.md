# Stage 24: Human Error Messages & Fix-It Buttons

## Goal
Every error explains in plain words what happened and offers a one-click fix when possible.

## Context
Part of Syntaxia v2 (docs/50-v2-expansion-plan.md): much simpler, more
professional, more complete — usable by someone with zero programming
knowledge. Very clean, tidy, precise. Beginner-first, plain language
(EN + FA), expert power hidden behind Advanced, never removed.

## Tasks
- [ ] Rewrite all parser/runtime/codegen errors: plain EN+FA, point at the exact block, suggest the fix.
- [ ] Fix-it buttons: auto-apply safe corrections (missing end block, wrong type, unknown word -> closest match).
- [ ] Live gentle warnings while building (not modal popups); errors never block saving.
- [ ] 'Explain like I'm five' expandable detail for curious users; technical detail collapsed below.
- [ ] Error catalog doc with every message, cause, and fix; tests assert no raw stack traces reach UI.

## Edge cases & bugs to avoid
- Fix-it must be undoable.
- Never blame the user in wording.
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
