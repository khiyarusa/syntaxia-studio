# Stage 55 — Advanced vault + command palette

Goal: Hide power, never delete it.

Read first: `docs/100-v5-fix-plan.md` (rules are non-negotiable) and `docs/101-auto-continue-v5.md`.

## Tasks

- [ ] Single Advanced entry opens one floating panel grouping: exports (native/WASM/VS Code), packages, gallery, type/compiler options, code view, settings. Plain group titles, technical terms allowed only inside.
- [ ] Ctrl+K palette finds every feature by plain fa/en words; fuzzy local search; recent actions first.
- [ ] Reachability checklist from stage 50 inventory: automated test asserts each v4 feature reachable via Advanced or palette.
- [ ] Settings slimmed: only beginner-relevant toggles outside Advanced (language, theme, sound).

## Acceptance (all required)

- Reachability checklist 100% green.
- Default UI jargon scan passes; Advanced contains the technical surface.
- Screenshots. CI green.
- Commit + push to `main`, CI green (Windows + Ubuntu), PROGRESS.md updated with evidence (commit SHA, test counts, screenshot paths). Agent claim alone is never evidence.
- Think briefly, small steps. Stuck >30 min on one bug: note it in PROGRESS.md, move on, return later.
