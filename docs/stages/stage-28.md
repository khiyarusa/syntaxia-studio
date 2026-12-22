# Stage 28: Accessibility & Persian/English i18n Deep

## Goal
Anyone can use it: screen readers, keyboard, large text, full Persian RTL and English.

## Context
Part of Syntaxia v2 (docs/50-v2-expansion-plan.md): much simpler, more
professional, more complete — usable by someone with zero programming
knowledge. Very clean, tidy, precise. Beginner-first, plain language
(EN + FA), expert power hidden behind Advanced, never removed.

## Tasks
- [ ] Screen-reader labels + live regions for canvas actions, errors, run output.
- [ ] Full keyboard navigation with visible focus; shortcuts documented in-app.
- [ ] Text scaling to 200% without breakage; high-contrast mode.
- [ ] Complete FA translation review by meaning (not word-for-word); Persian keywords in blocks fully supported.
- [ ] Number/date formatting per locale; mixed-direction text (FA+code) renders correctly.

## Edge cases & bugs to avoid
- Test with a real screen reader checklist; record results.
- No untranslated strings in either language (CI check).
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
