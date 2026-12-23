# Stage 51 — One-screen shell

Goal: Canvas is the app; everything else floats.

Read first: `docs/100-v5-fix-plan.md` (rules are non-negotiable) and `docs/101-auto-continue-v5.md`.

## Tasks

- [ ] Replace tab/sidebar/page navigation with a single canvas screen. Panels float over canvas, one at a time, Esc/click-outside closes, focus returns to canvas.
- [ ] Canvas >=80% viewport at 1280x800 and 1024x640 in all default states (measured by test).
- [ ] Top bar slimmed to: project name, Run, Save, Undo, Redo, fa/en, Advanced. Everything else moved into panels/palette (wired in 55; interim entries allowed inside Advanced panel only).
- [ ] Keyboard: Esc closes panel, F focus mode, Ctrl+K palette placeholder wired to existing actions.
- [ ] RTL: panels anchor correctly in fa; no mirrored-icon bugs.

## Acceptance (all required)

- DOM test: one main screen, max one panel open, canvas coverage >=80%.
- All v4 features still reachable (interim Advanced panel OK).
- Screenshots fa/en committed. CI green.
- Commit + push to `main`, CI green (Windows + Ubuntu), PROGRESS.md updated with evidence (commit SHA, test counts, screenshot paths). Agent claim alone is never evidence.
- Think briefly, small steps. Stuck >30 min on one bug: note it in PROGRESS.md, move on, return later.
