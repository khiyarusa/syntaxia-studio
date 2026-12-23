# Stage 54 — Live sentence preview + friendly Run/errors

Goal: Say what it does, in human words.

Read first: `docs/100-v5-fix-plan.md` (rules are non-negotiable) and `docs/101-auto-continue-v5.md`.

## Tasks

- [ ] Live plain sentence under canvas describing program behavior, updated on every block change, fa+en, debounced.
- [ ] Run: one big button, output panel big/readable, copy button, clear button; long output virtualized/capped with plain note.
- [ ] Errors: one friendly sentence + 'show me where' highlights guilty block; details/raw trace only behind Advanced toggle.
- [ ] Runtime limits (infinite loop etc.) stop safely with plain explanation, never freeze UI (Rust-side timeout/cancel).
- [ ] Code preview demoted to Advanced/palette; sentence preview is default.

## Acceptance (all required)

- Error corpus tests: every known error renders plain fa+en, zero jargon.
- Infinite-loop program stops <2s with friendly message, UI responsive.
- Screenshots. CI green.
- Commit + push to `main`, CI green (Windows + Ubuntu), PROGRESS.md updated with evidence (commit SHA, test counts, screenshot paths). Agent claim alone is never evidence.
- Think briefly, small steps. Stuck >30 min on one bug: note it in PROGRESS.md, move on, return later.
