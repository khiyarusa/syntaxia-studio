# Stage 58 — Beginner acceptance + bug sweep + a11y/RTL

Goal: Prove a beginner succeeds unaided.

Read first: `docs/100-v5-fix-plan.md` (rules are non-negotiable) and `docs/101-auto-continue-v5.md`.

## Tasks

- [ ] Run full acceptance script from 100-v5-fix-plan section 5 (fa+en, both sizes); commit screenshots docs/screenshots/v5/.
- [ ] Bug sweep: fix every crash/data-loss/confusion bug found; log remainder honestly in PROGRESS.md.
- [ ] A11y: keyboard-only full guided path, focus visible, aria labels plain fa/en, screen-reader smoke notes.
- [ ] RTL audit: fa layout, numbers, mixed fa/en strings, block direction.
- [ ] Old v4 project opens/runs/saves losslessly (fixture test).

## Acceptance (all required)

- Acceptance checklist all green with evidence links.
- Zero known crash/data-loss bugs. CI green.
- Commit + push to `main`, CI green (Windows + Ubuntu), PROGRESS.md updated with evidence (commit SHA, test counts, screenshot paths). Agent claim alone is never evidence.
- Think briefly, small steps. Stuck >30 min on one bug: note it in PROGRESS.md, move on, return later.
