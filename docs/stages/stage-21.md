# Stage 21: Zero-Knowledge Onboarding & Plain Language

## Goal
A person who has never programmed understands the app in the first 60 seconds. No jargon anywhere in the default experience.

## Context
Part of Syntaxia v2 (docs/50-v2-expansion-plan.md): much simpler, more
professional, more complete — usable by someone with zero programming
knowledge. Very clean, tidy, precise. Beginner-first, plain language
(EN + FA), expert power hidden behind Advanced, never removed.

## Tasks
- [ ] First-run wizard: 3 friendly screens max, big buttons, skip always visible, never asks technical questions.
- [ ] Rename/relabel all default UI text to plain human language (EN + FA); technical terms only behind an 'Advanced' toggle.
- [ ] Every screen answers: what is this, what do I press next. Add gentle empty-states with one clear action.
- [ ] Tooltips in plain words on hover/long-press for every control and block.
- [ ] Progressive disclosure: beginner mode default; expert features hidden until enabled in settings.
- [ ] Usability test script in docs: 5 tasks a beginner must complete unaided.

## Edge cases & bugs to avoid
- Never remove expert capability; hide, don't delete.
- Wizard must be skippable and never reappear after dismissal.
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
