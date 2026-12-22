# Stage 29: Release 2.0

## Goal
Ship a polished, trustworthy 2.0 that a beginner can install and succeed with.

## Context
Part of Syntaxia v2 (docs/50-v2-expansion-plan.md): much simpler, more
professional, more complete — usable by someone with zero programming
knowledge. Very clean, tidy, precise. Beginner-first, plain language
(EN + FA), expert power hidden behind Advanced, never removed.

## Tasks
- [ ] Final QA pass: fresh-install test on clean Windows 10/11, first-run wizard, template-to-running-language timed test.
- [ ] Signed installer + auto-update verified; release notes in plain EN+FA.
- [ ] Docs site/README updated: beginner quickstart first, expert docs after.
- [ ] Publish GitHub Release 2.0 with installer, checksums, screenshots.
- [ ] PROGRESS.md final report: what shipped, known limits, metrics vs stage 20 baseline.

## Edge cases & bugs to avoid
- Do not publish if installer unsigned or update path untested; report blocker instead.
- Release artifacts built by CI, not the 2GB box.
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
