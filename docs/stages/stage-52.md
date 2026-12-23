# Stage 52 — Home = 3 choices + guided first success

Goal: First 3 minutes decide everything.

Read first: `docs/100-v5-fix-plan.md` (rules are non-negotiable) and `docs/101-auto-continue-v5.md`.

## Tasks

- [ ] Empty/home state: exactly 3 big cards (new language / example / open project), one calm sentence, nothing else competing.
- [ ] Guided path: 5 steps, one instruction at a time, highlight+arrow, Next/Back/Skip, resume after restart, ends with Run output + quiet celebration.
- [ ] Examples on first launch: exactly 3, plain fa/en names, each runs in one click.
- [ ] No jargon anywhere in home/guided strings (scan test passes).
- [ ] First-launch language pick is one tap fa/en with flags+names, remembered.

## Acceptance (all required)

- Scripted e2e: cold launch -> guided complete -> visible output, <=3 min.
- DOM test: home has exactly 3 primary actions.
- Screenshots fa/en. CI green.
- Commit + push to `main`, CI green (Windows + Ubuntu), PROGRESS.md updated with evidence (commit SHA, test counts, screenshot paths). Agent claim alone is never evidence.
- Think briefly, small steps. Stuck >30 min on one bug: note it in PROGRESS.md, move on, return later.
