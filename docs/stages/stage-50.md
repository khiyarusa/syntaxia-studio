# Stage 50 — Truth audit + clutter census

Goal: Measure the mess before touching it.

Read first: `docs/100-v5-fix-plan.md` (rules are non-negotiable) and `docs/101-auto-continue-v5.md`.

## Tasks

- [ ] Screenshot every default screen state (fa/en, light/dark, 1280x800, 1024x640) into docs/screenshots/v5-before/.
- [ ] Count per state: primary actions, visible buttons, panels, jargon words (banned list in 100-v5-fix-plan rule 4), canvas % of viewport. Write docs/102-clutter-census.md with the table.
- [ ] Inventory every v4 feature and its current entry point(s); mark duplicates. This inventory becomes the stage-55 reachability checklist.
- [ ] List dead/duplicate UI code candidates for deletion. No behavior change this stage except docs/tests.
- [ ] Add automated guards that will enforce v5 rules later: banned-jargon string scan test, max-3-primary-actions DOM test helper, canvas-coverage measurement helper (may be marked expected-fail until stage 51/52).

## Acceptance (all required)

- Census doc committed with real counts and screenshots; no invented numbers.
- Feature inventory covers 100% of v4 surface (cross-check README + docs/).
- CI green. PROGRESS.md entry with evidence.
- Commit + push to `main`, CI green (Windows + Ubuntu), PROGRESS.md updated with evidence (commit SHA, test counts, screenshot paths). Agent claim alone is never evidence.
- Think briefly, small steps. Stuck >30 min on one bug: note it in PROGRESS.md, move on, return later.
