# Stage 59 — Release 5.0.0

Goal: Ship the fix.

Read first: `docs/100-v5-fix-plan.md` (rules are non-negotiable) and `docs/101-auto-continue-v5.md`.

## Tasks

- [ ] Version bump 5.0.0 everywhere (package.json, Tauri, Cargo), CHANGELOG plain fa/en summary leading with the clean-UI fix.
- [ ] README/README.fa rewritten around one-screen/3-choices/3-minute success with v5 screenshots; remove stale clutter screenshots.
- [ ] Installers via CI (Windows/Ubuntu; macOS if pipeline supports), unsigned noted honestly if signing secrets absent (owner-only blocker recorded, not faked).
- [ ] GitHub Release v5.0.0 with plain fa/en notes + screenshots; tag pushed.
- [ ] Final PROGRESS.md evidence entry: commit, CI links, test counts, acceptance results.

## Acceptance (all required)

- Release page live, installers attached or blocker recorded truthfully.
- CI green on release commit.
- Commit + push to `main`, CI green (Windows + Ubuntu), PROGRESS.md updated with evidence (commit SHA, test counts, screenshot paths). Agent claim alone is never evidence.
- Think briefly, small steps. Stuck >30 min on one bug: note it in PROGRESS.md, move on, return later.
