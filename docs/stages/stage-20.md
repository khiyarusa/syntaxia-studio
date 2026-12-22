# Stage 20: Deep Audit & Simplification Inventory

## Goal
Audit everything v1 shipped; find every place a zero-knowledge user gets stuck, confused, or scared; produce the simplification backlog that drives stages 21-29.

## Context
Part of Syntaxia v2 (docs/50-v2-expansion-plan.md): much simpler, more
professional, more complete — usable by someone with zero programming
knowledge. Very clean, tidy, precise. Beginner-first, plain language
(EN + FA), expert power hidden behind Advanced, never removed.

## Tasks
- [ ] Run full test suite + CI; record baseline metrics (startup time, bundle size, test count).
- [ ] Walk every screen as a first-time user with zero programming knowledge; log every jargon word, dead end, unclear button, and multi-step flow in docs/audit-v2.md with screenshots.
- [ ] Inventory all blocks: which are confusing, duplicated, rarely usable, or missing plain-language names/descriptions.
- [ ] Check every error message in the codebase; catalog technical wording.
- [ ] Measure clicks-to-first-working-language for a beginner; target defined for stage 23.
- [ ] Fix any crash/data-loss bugs found immediately; file the rest as stage-tagged tasks.

## Edge cases & bugs to avoid
- Do not refactor architecture in this stage; audit + critical fixes only.
- Screenshots must not contain personal data.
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
